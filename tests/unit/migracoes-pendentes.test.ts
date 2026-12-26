import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  classificarSql,
  decidirPortao,
  limparSql,
  linhaDeResultado,
  lerLinhaDeResultado,
  migracoesPendentes,
  resumirClassificacao,
} from "../../scripts/migracoes-pendentes.mjs";

// Quick 261209-hwm (regra do Theo, 09/12/2026, no chat: "Boa. pode ser"): o pipeline aplica sozinho as
// migrações pendentes que só acrescentam ou renomeiam, com backup antes; a que APAGA dado para o pipeline e
// só segue com o "sim" do Theo no chat. Este arquivo prova o detector (o que é destrutivo), a regra de
// "pendente" (a mesma do migrador do Drizzle) e o portão (quando o pipeline para). Na dúvida, destrutiva.

const automatica = (sql: string) => {
  const r = classificarSql(sql);
  expect(r.motivos).toEqual([]);
  expect(r.destrutiva).toBe(false);
};
const destrutiva = (sql: string, trecho?: RegExp) => {
  const r = classificarSql(sql);
  expect(r.destrutiva).toBe(true);
  expect(r.motivos.length).toBeGreaterThan(0);
  if (trecho) expect(r.motivos.join(" | ")).toMatch(trecho);
};

describe("limparSql", () => {
  it("tira comentários de linha e de bloco (aninhado)", () => {
    const r = limparSql("select 1; -- drop table x\n/* a /* drop */ b */ select 2;");
    expect(r.ilegivel).toBe(false);
    expect(r.texto).not.toMatch(/drop/i);
    expect(r.texto).toMatch(/select 1;/);
    expect(r.texto).toMatch(/select 2;/);
  });

  it("troca literal e identificador entre aspas (com aspas dobradas e E'..' com \\')", () => {
    const r = limparSql(`insert into "dr""op" values ('it''s drop', E'a\\'drop');`);
    expect(r.ilegivel).toBe(false);
    expect(r.texto).toBe(`insert into "x" values ('', '');`);
  });

  it("corpo $tag$ vira literal opaco por fora e é devolvido à parte", () => {
    const r = limparSql("do $body$ begin delete from t; end $body$; select 1;");
    expect(r.ilegivel).toBe(false);
    expect(r.texto).toBe("do ''; select 1;");
    expect(r.corpos).toEqual([" begin delete from t; end "]);
  });

  it("$1 e identificador com $ não abrem corpo", () => {
    const r = limparSql("select a$b, $1 from t;");
    expect(r.ilegivel).toBe(false);
    expect(r.corpos).toEqual([]);
  });

  it("aspas, comentário ou $tag$ sem fechar → ilegível", () => {
    expect(limparSql("select 'abc").ilegivel).toBe(true);
    expect(limparSql('select "abc').ilegivel).toBe(true);
    expect(limparSql("select 1 /* sem fim").ilegivel).toBe(true);
    expect(limparSql("do $$ begin null; end").ilegivel).toBe(true);
  });
});

describe("classificarSql — automática", () => {
  it("só CREATE TABLE / INDEX / ADD COLUMN", () => {
    automatica(
      'CREATE TABLE "t" ("id" uuid PRIMARY KEY NOT NULL);\nCREATE INDEX "i" ON "t" ("id");',
    );
    automatica('ALTER TABLE "t" ADD COLUMN "c" text;');
  });

  it("chave estrangeira com ON DELETE cascade / set null", () => {
    automatica(
      'ALTER TABLE "a" ADD CONSTRAINT "a_b_fk" FOREIGN KEY ("b") REFERENCES "public"."b"("id") ON DELETE cascade ON UPDATE no action;',
    );
    automatica(
      'ALTER TABLE "a" ADD CONSTRAINT "a_c_fk" FOREIGN KEY ("c") REFERENCES "public"."c"("id") ON DELETE set null ON UPDATE no action;',
    );
  });

  it("grant / revoke", () => {
    automatica("grant select, insert, update, delete on t to amassa_app;");
    automatica("revoke delete on x from amassa_app;");
  });

  it("drop trigger if exists + create trigger", () => {
    automatica(
      "drop trigger if exists t on x;\ncreate trigger t before update on x for each row execute function f();",
    );
  });

  it("DROP CONSTRAINT, DROP DEFAULT, DROP NOT NULL, DROP INDEX IF EXISTS", () => {
    automatica('ALTER TABLE "t" DROP CONSTRAINT "x";');
    automatica('ALTER TABLE "t" ALTER COLUMN "c" DROP DEFAULT;');
    automatica('ALTER TABLE "t" ALTER COLUMN "c" DROP NOT NULL;');
    automatica('DROP INDEX IF EXISTS "i";');
  });

  it("ALTER TYPE ... ADD VALUE e RENAME", () => {
    automatica(`ALTER TYPE "public"."e" ADD VALUE 'x';`);
    automatica('ALTER TABLE "t" RENAME COLUMN "a" TO "b";');
    automatica('ALTER TABLE "t" RENAME CONSTRAINT "a" TO "b";');
  });

  it("UPDATE de preenchimento", () => {
    automatica("UPDATE t SET c = 'x' WHERE c IS NULL;");
  });

  it("função que só levanta exceção (o texto 'apagar' está entre aspas)", () => {
    automatica(
      "create function f() returns trigger as $$ begin raise exception 'não pode apagar'; end $$ language plpgsql;",
    );
  });

  it("vazio e só comentários", () => {
    automatica("");
    automatica("-- nada aqui\n/* nem aqui */\n--> statement-breakpoint\n");
  });

  it("comentário e aspas nunca contam", () => {
    automatica("-- RENAME, nunca drop + add\nselect 1;");
    automatica("/* DROP TABLE x */ select 1;");
    automatica("insert into t values ('drop table x');");
  });
});

describe("classificarSql — destrutiva", () => {
  it("DROP COLUMN, com e sem a palavra COLUMN", () => {
    destrutiva('ALTER TABLE "t" DROP COLUMN "c";', /DROP COLUMN/);
    destrutiva("ALTER TABLE t DROP c;", /coluna/);
    destrutiva("ALTER TABLE t DROP IF EXISTS c;", /coluna/);
  });

  it("DELETE FROM, também dentro de WITH", () => {
    destrutiva("DELETE FROM t WHERE id = 1;", /DELETE/);
    destrutiva("with x as (delete from t returning *) select * from x;", /DELETE/);
  });

  it("TRUNCATE", () => {
    destrutiva("TRUNCATE t;", /TRUNCATE/);
  });

  it("DROP TABLE / TYPE / SCHEMA / SEQUENCE / MATERIALIZED VIEW", () => {
    destrutiva('DROP TABLE "t";', /DROP TABLE/);
    destrutiva('DROP TYPE "public"."e";', /DROP TYPE/);
    destrutiva("DROP SCHEMA s;", /DROP SCHEMA/);
    destrutiva("DROP SEQUENCE s;", /DROP SEQUENCE/);
    destrutiva("DROP MATERIALIZED VIEW v;", /DROP MATERIALIZED/);
  });

  it("DROP da lista curta com CASCADE", () => {
    destrutiva('ALTER TABLE "t" DROP CONSTRAINT "x" CASCADE;', /CASCADE/);
  });

  it("troca de tipo de coluna", () => {
    destrutiva('ALTER TABLE "t" ALTER COLUMN "c" TYPE text USING "c"::text;', /tipo/);
    destrutiva('ALTER TABLE "t" ALTER COLUMN "c" SET DATA TYPE integer;', /tipo/);
  });

  it("UPDATE que zera valor", () => {
    destrutiva("UPDATE t SET c = NULL WHERE d = 1;", /NULL/);
  });

  it("corpo $$ é lido como SQL: DELETE e EXECUTE dinâmico", () => {
    destrutiva("do $$ begin delete from t; end $$;", /DELETE/);
    destrutiva("do $$ begin execute 'drop table ' || x; end $$;", /EXECUTE/);
  });

  it("o DROP de fora continua visível depois de um corpo $$", () => {
    destrutiva("insert into t values ($$it's$$); drop table x;", /DROP TABLE/);
  });

  it("aspas ou comentário sem fechar → ilegível", () => {
    destrutiva("select 'abc;", /ilegível|lido com segurança/);
    destrutiva("select 1; /* sem fim", /ilegível|lido com segurança/);
  });

  it("maiúsculas, minúsculas e quebras de linha indiferentes", () => {
    destrutiva("dRoP\n\n   tAbLe\n x;", /DROP TABLE/);
  });
});

describe("fotografia do histórico de db/migrations", () => {
  // A próxima migração destrutiva quebra este teste DE PROPÓSITO: é o aviso de que o pipeline vai parar nela
  // e esperar o "sim" do Theo no chat. Acrescente o arquivo à lista depois de ler o motivo.
  const pasta = "db/migrations";
  const arquivos = readdirSync(pasta)
    .filter((nome) => nome.endsWith(".sql"))
    .sort();

  it("destrutivas são exatamente 0003, 0021, 0024 e 0025", () => {
    const destrutivas = arquivos.filter(
      (nome) => classificarSql(readFileSync(join(pasta, nome), "utf8")).destrutiva,
    );
    expect(destrutivas).toEqual([
      "0003_papel-amassa-app-e-grants.sql",
      "0021_corrigir-fuso-da-semente-de-parametros.sql",
      "0024_producao.sql",
      "0025_remover-encomendas.sql",
    ]);
  });

  it("a 0032_logins.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0032_logins.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });

  // Quick 261211-0fm: CREATE TYPE, ALTER TYPE … ADD VALUE, ADD COLUMN e ADD CONSTRAINT — só acrescenta.
  it("a 0033_esmaltacao.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0033_esmaltacao.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });

  // Quick 261211-0zn: CREATE TABLE, ADD CONSTRAINT, CREATE INDEX, gatilho (drop if exists + create) e grant.
  it("a 0034_plano-das-pecas.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0034_plano-das-pecas.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });

  // Quick 261211-1tx: CREATE TABLE (duas), ADD CONSTRAINT (com `ON DELETE set null` na linha do plano e na
  // capa), CREATE INDEX, gatilhos (drop if exists + create) e grant. O "ON DELETE" da chave estrangeira é
  // regra de integridade, não um comando que apaga linha.
  it("a 0035_combinacoes.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0035_combinacoes.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261211-fa2: CREATE TYPE (três), CREATE TABLE (três), ADD CONSTRAINT (com `ON DELETE cascade` das
  // linhas para a ficha e `ON DELETE set null` em criado_por), CREATE INDEX, gatilho (drop if exists +
  // create) e grant. O "ON DELETE cascade" é regra de chave estrangeira, não um DROP … CASCADE.
  it("a 0037_fichas-de-evento.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0037_fichas-de-evento.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261211-guo: ADD VALUE (`contratado` no `tipo_evento`), CREATE TYPE (`local_evento`), ADD COLUMN
  // (sete, todas anuláveis), ADD CONSTRAINT (chaves estrangeiras sem `on delete`, o `unique` e os checks) e
  // CREATE INDEX — nenhum desses apaga linha, coluna ou tabela.
  it("a 0038_eventos-pela-ficha.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0038_eventos-pela-ficha.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261211-jgz: ADD COLUMN (quatro, todas anuláveis), CREATE TABLE (`despesas_do_evento`), CREATE INDEX,
  // ADD/DROP do check de chaves que só cresce, ADD CONSTRAINT (chaves sem `on delete` e os checks da baixa),
  // REVOKE e INSERT/UPDATE que preenche a categoria — nada apaga linha, coluna ou tabela.
  it("a 0039_baixa-de-eventos.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0039_baixa-de-eventos.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261213-2vu: CREATE TYPE (`tipo_album_portfolio`), CREATE TABLE (duas), ADD CONSTRAINT (chaves com
  // `ON DELETE set null` e sem `on delete`, os checks e as únicas), CREATE INDEX (um único parcial), gatilho
  // (drop if exists + create) e grant — nada apaga linha, coluna ou tabela.
  it("a 0040_portfolio.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0040_portfolio.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261215-0og: CREATE TABLE (duas — `indicacoes` e `indicacao_cliques`), ADD CONSTRAINT (a chave estrangeira
  // com `ON DELETE cascade` — não um DROP … CASCADE —, a chave composta, os checks e a única da foto), CREATE INDEX,
  // gatilho (drop if exists + create) e grant — nada apaga linha, coluna ou tabela.
  it("a 0041_indicacoes.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0041_indicacoes.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261221-mri: um ADD COLUMN anulável (`itens_catalogo.foto_arquivo`) e dois ADD CONSTRAINT (a única e o
  // formato) — nada apaga linha, coluna ou tabela.
  it("a 0043_indicacoes-nota-maior.sql é automática (troca o check por um mais largo)", () => {
    expect(classificarSql(readFileSync(join(pasta, "0043_indicacoes-nota-maior.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  it("a 0042_foto-do-material.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0042_foto-do-material.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261226-dbx: DROP e ADD do mesmo check, mais largo.
  it("a 0045_desfazer-baixa-da-ordem.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0045_desfazer-baixa-da-ordem.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });
  // Quick 261223-2bh: CREATE TYPE (dois), CREATE TABLE (`assuntos_postagem` e `postagens`), ADD CONSTRAINT (chaves, uma
  // com `ON DELETE set null`), CREATE INDEX, INSERT dos sete assuntos, gatilho (drop if exists + create) e grant.
  it("a 0044_postagens.sql é automática", () => {
    expect(classificarSql(readFileSync(join(pasta, "0044_postagens.sql"), "utf8"))).toEqual({
      destrutiva: false,
      motivos: [],
    });
  });

});

describe("migracoesPendentes (a regra do migrador do Drizzle)", () => {
  const jornal = [
    { tag: "0030_queimas-contagem", when: 1791107892257 },
    { tag: "0031_polimento", when: 1791252700108 },
    { tag: "0032_logins", when: 1796829012177 },
  ];

  it("sem tabela de controle: todas, na ordem do journal", () => {
    expect(migracoesPendentes(jornal, null).map((e: { tag: string }) => e.tag)).toEqual([
      "0030_queimas-contagem",
      "0031_polimento",
      "0032_logins",
    ]);
    expect(migracoesPendentes(jornal, undefined)).toHaveLength(3);
  });

  it("created_at como texto (o bigint do pg): só as de depois", () => {
    expect(migracoesPendentes(jornal, "1791252700108").map((e: { tag: string }) => e.tag)).toEqual([
      "0032_logins",
    ]);
  });

  it("igual à última ou maior que todas: nenhuma", () => {
    expect(migracoesPendentes(jornal, "1796829012177")).toEqual([]);
    expect(migracoesPendentes(jornal, "1896829012177")).toEqual([]);
  });
});

describe("resumirClassificacao e a linha de resultado", () => {
  it("nenhuma pendente", () => {
    expect(resumirClassificacao([])).toMatchObject({
      situacao: "nenhuma",
      pendentes: [],
      destrutivas: [],
    });
  });

  it("pendentes sem destrutiva", () => {
    expect(
      resumirClassificacao([
        { arquivo: "0032_logins.sql", destrutiva: false, motivos: [] },
      ]),
    ).toMatchObject({
      situacao: "automatica",
      pendentes: ["0032_logins.sql"],
      destrutivas: [],
    });
  });

  it("ao menos uma destrutiva", () => {
    const r = resumirClassificacao([
      { arquivo: "0033_a.sql", destrutiva: false, motivos: [] },
      { arquivo: "0034_b.sql", destrutiva: true, motivos: ["DROP TABLE — apaga"] },
    ]);
    expect(r).toMatchObject({
      situacao: "destrutiva",
      pendentes: ["0033_a.sql", "0034_b.sql"],
      destrutivas: ["0034_b.sql"],
      motivos: { "0034_b.sql": ["DROP TABLE — apaga"] },
    });
  });

  it("linhaDeResultado é uma linha só e lerLinhaDeResultado acha a última", () => {
    const resultado = resumirClassificacao([
      { arquivo: "0032_logins.sql", destrutiva: false, motivos: [] },
    ]);
    const linha = linhaDeResultado(resultado);
    expect(linha.startsWith("RESULTADO_JSON=")).toBe(true);
    expect(linha).not.toMatch(/\n/);
    const velha = linhaDeResultado(resumirClassificacao([]));
    const saida = `antes\n${velha}\nmeio\n${linha}\ndepois\n`;
    expect(lerLinhaDeResultado(saida)).toEqual(resultado);
  });

  it("lerLinhaDeResultado erra com frase humana quando não há linha", () => {
    expect(() => lerLinhaDeResultado("nada aqui\n")).toThrow(/RESULTADO_JSON/);
  });
});

describe("decidirPortao", () => {
  const nenhuma = resumirClassificacao([]);
  const auto = resumirClassificacao([
    { arquivo: "0032_logins.sql", destrutiva: false, motivos: [] },
  ]);
  const destr = resumirClassificacao([
    { arquivo: "0033_a.sql", destrutiva: false, motivos: [] },
    {
      arquivo: "0034_b.sql",
      destrutiva: true,
      motivos: ['DROP TABLE — apaga a tabela (DROP TABLE "x")'],
    },
    {
      arquivo: "0035_c.sql",
      destrutiva: true,
      motivos: ['DELETE FROM — apaga linhas (DELETE FROM "x")'],
    },
  ]);

  it("nenhuma e automática seguem", () => {
    expect(
      decidirPortao({ resultado: nenhuma, evento: "push", aplicar: "", aprovadas: "" })
        .seguir,
    ).toBe(true);
    expect(
      decidirPortao({ resultado: auto, evento: "push", aplicar: "", aprovadas: "" })
        .seguir,
    ).toBe(true);
  });

  it("aprovação sem destrutiva pendente segue, com nota", () => {
    const r = decidirPortao({
      resultado: auto,
      evento: "workflow_dispatch",
      aplicar: "sim",
      aprovadas: "0034_b.sql",
    });
    expect(r.seguir).toBe(true);
    expect(r.mensagem).toMatch(/nenhuma migração que apaga/i);
  });

  it("destrutiva num push para, com arquivos, motivos e o comando de aprovação", () => {
    const r = decidirPortao({
      resultado: destr,
      evento: "push",
      aplicar: "",
      aprovadas: "",
    });
    expect(r.seguir).toBe(false);
    expect(r.mensagem).toMatch(/0034_b\.sql/);
    expect(r.mensagem).toMatch(/0035_c\.sql/);
    expect(r.mensagem).toMatch(/DROP TABLE/);
    expect(r.mensagem).toMatch(/nada foi migrado nem implantado/i);
    expect(r.mensagem).toContain(
      "gh workflow run entrega.yml --ref main -f aplicar_destrutiva=sim -f migracao_destrutiva=0034_b.sql,0035_c.sql",
    );
    expect(r.mensagem).toMatch(/Roteiro 27/);
    expect(r.mensagem).toMatch(/docker compose pull app/);
  });

  it("dispatch com 'nao' para", () => {
    expect(
      decidirPortao({
        resultado: destr,
        evento: "workflow_dispatch",
        aplicar: "nao",
        aprovadas: "0034_b.sql,0035_c.sql",
      }).seguir,
    ).toBe(false);
  });

  it("dispatch com 'sim' e o conjunto exato segue (ordem, espaços e .sql indiferentes)", () => {
    for (const aprovadas of [
      "0034_b.sql,0035_c.sql",
      " 0035_c , 0034_b.sql ",
      "0034_b,0035_c,",
    ]) {
      expect(
        decidirPortao({
          resultado: destr,
          evento: "workflow_dispatch",
          aplicar: "sim",
          aprovadas,
        }).seguir,
      ).toBe(true);
    }
  });

  it("dispatch com 'sim' e conjunto diferente para, dizendo os dois", () => {
    for (const aprovadas of [
      "0034_b.sql",
      "0034_b.sql,0035_c.sql,0036_d.sql",
      "0034_x.sql,0035_c.sql",
      "",
    ]) {
      const r = decidirPortao({
        resultado: destr,
        evento: "workflow_dispatch",
        aplicar: "sim",
        aprovadas,
      });
      expect(r.seguir).toBe(false);
      expect(r.mensagem).toMatch(/aprovad/i);
      expect(r.mensagem).toMatch(/pendente/i);
    }
  });
});

describe("CLI --portao (processo filho, sem banco)", () => {
  const rodar = (env: Record<string, string>) =>
    spawnSync(process.execPath, ["scripts/migracoes-pendentes.mjs", "--portao"], {
      env: { PATH: process.env.PATH ?? "", NODE_ENV: "test", ...env },
      encoding: "utf8",
    });

  it("destrutiva num push: exit 1, ::error:: e o comando gh workflow run", () => {
    const resultado = resumirClassificacao([
      {
        arquivo: "0034_b.sql",
        destrutiva: true,
        motivos: ["DROP TABLE — apaga a tabela"],
      },
    ]);
    const r = rodar({ RESULTADO_JSON: JSON.stringify(resultado), EVENTO: "push" });
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/::error::/);
    expect(r.stdout).toMatch(/gh workflow run entrega\.yml/);
  });

  it("automática: exit 0", () => {
    const resultado = resumirClassificacao([
      { arquivo: "0032_logins.sql", destrutiva: false, motivos: [] },
    ]);
    const r = rodar({ RESULTADO_JSON: JSON.stringify(resultado), EVENTO: "push" });
    expect(r.status).toBe(0);
  });

  it("RESULTADO_JSON ausente ou inválido: para", () => {
    expect(rodar({ EVENTO: "push" }).status).toBe(1);
    expect(rodar({ RESULTADO_JSON: "{quebrado", EVENTO: "push" }).status).toBe(1);
  });
});
