import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

// Quick 261209-hwm (regra do Theo, 09/12/2026, no chat: "Boa. pode ser"): o job `implantar` descobre as
// migrações pendentes do banco de produção pela `ferramentas` do commit, PARA se alguma apaga dado (até o
// `workflow_dispatch` com `aplicar_destrutiva=sim` e o nome exato do arquivo), faz um backup de 30 dias,
// migra, reconfere, sobe o app e confere as rotas de saúde da estrutura — nessa ordem. Este arquivo é a
// guarda de regressão dessa fila. Roteiro 27 (docs/operacao/27-migracao-no-pipeline.md).

type Passo = {
  id?: string;
  name?: string;
  if?: string;
  run?: string;
  uses?: string;
  env?: Record<string, unknown>;
};
type Job = { needs?: string | string[]; steps?: Passo[] };
type Entrada = { type?: string; options?: string[]; default?: unknown; description?: string };
type Fluxo = {
  on: { workflow_dispatch?: { inputs?: Record<string, Entrada> } };
  jobs: Record<string, Job>;
};

const yaml = createRequire(import.meta.url)("js-yaml") as { load(texto: string): unknown };
const FLUXO = yaml.load(readFileSync(".github/workflows/entrega.yml", "utf8")) as Fluxo;
// O atalho de migração do npm, sem escrevê-lo inteiro aqui.
const ATALHO = "db:" + "migrate";
const CLI = "scripts/migracoes-pendentes.mjs";

function job(nome: string): Job {
  const encontrado = FLUXO.jobs[nome];
  if (!encontrado) throw new Error(`O workflow não tem o job ${nome}.`);
  return encontrado;
}

function needs(nome: string): string[] {
  const valor = job(nome).needs;
  return valor === undefined ? [] : Array.isArray(valor) ? valor : [valor];
}

function passos(nome: string): Passo[] {
  return job(nome).steps ?? [];
}

function indiceDoPasso(nome: string, criterio: (passo: Passo) => boolean): number {
  return passos(nome).findIndex(criterio);
}

const todosOsPassos = () => Object.values(FLUXO.jobs).flatMap((definicao) => definicao.steps ?? []);
const chamaCli = (passo: Passo) => Boolean(passo.run?.includes(CLI)) && !passo.run?.includes("--portao");

describe("entrega.yml — workflow_dispatch com as duas entradas", () => {
  it("aplicar_destrutiva (choice nao/sim, padrão nao) e migracao_destrutiva (texto, padrão vazio)", () => {
    const entradas = FLUXO.on.workflow_dispatch?.inputs ?? {};
    expect(entradas.aplicar_destrutiva).toMatchObject({ type: "choice", options: ["nao", "sim"], default: "nao" });
    expect(entradas.migracao_destrutiva).toMatchObject({ type: "string", default: "" });
  });

  it("nenhum run cita as entradas direto (só por env:)", () => {
    for (const passo of todosOsPassos()) {
      expect(passo.run ?? "", passo.name).not.toContain("${{ inputs.");
      expect(passo.run ?? "", passo.name).not.toContain("github.event.inputs");
    }
  });
});

describe("entrega.yml — o atalho de migração só no implantar", () => {
  it("aparece em exatamente um passo do workflow, e ele é do implantar", () => {
    const comAtalho = Object.entries(FLUXO.jobs).flatMap(([nome, definicao]) =>
      (definicao.steps ?? []).filter((passo) => passo.run?.includes(ATALHO)).map(() => nome),
    );
    expect(comAtalho).toEqual(["implantar"]);
  });
});

describe("entrega.yml — a fila do implantar", () => {
  const compose = () => indiceDoPasso("implantar", (p) => Boolean(p.run?.includes("/opt/amassa/compose.yml")));
  const pendentes = () => indiceDoPasso("implantar", chamaCli);
  const portao = () => indiceDoPasso("implantar", (p) => Boolean(p.run?.includes(`${CLI} --portao`)));
  const backup = () => indiceDoPasso("implantar", (p) => Boolean(p.run?.includes("antes-de-migrar")));
  const migrar = () => indiceDoPasso("implantar", (p) => Boolean(p.run?.includes(ATALHO)));
  const reconferir = () => passos("implantar").findIndex((p, k) => k > pendentes() && chamaCli(p));
  const subir = () => indiceDoPasso("implantar", (p) => Boolean(p.run?.includes("docker compose up -d app")));
  const saude = () => indiceDoPasso("implantar", (p) => Boolean(p.run?.includes("/api/health\"")));
  const estrutura = () => indiceDoPasso("implantar", (p) => Boolean(p.run?.includes("app/api/health/*/")));

  it("compose.yml < pendentes < portão < backup < migrar < reconferir < up -d app < /api/health < estrutura", () => {
    const ordem = [compose(), pendentes(), portao(), backup(), migrar(), reconferir(), subir(), saude(), estrutura()];
    for (const indice of ordem) expect(indice).toBeGreaterThanOrEqual(0);
    for (let k = 1; k < ordem.length; k += 1) expect(ordem[k]).toBeGreaterThan(ordem[k - 1]);
  });

  it("o backup é o backup.sh de 30 dias em antes-de-migrar, conferido com gzip -t", () => {
    const run = passos("implantar")[backup()]?.run ?? "";
    for (const trecho of ["BACKUP_RETENCAO_DIAS=30", "--agora", "backups/antes-de-migrar", "gzip -t"]) {
      expect(run).toContain(trecho);
    }
  });

  it("backup, migrar e reconferir só rodam quando há pendente", () => {
    for (const indice of [backup(), migrar(), reconferir()]) {
      expect(passos("implantar")[indice]?.if ?? "").toContain("steps.pendentes.outputs.situacao");
    }
  });

  it("pendentes, portão e estrutura respeitam MIGRAR_NO_PIPELINE", () => {
    for (const indice of [pendentes(), portao(), estrutura()]) {
      expect(passos("implantar")[indice]?.if ?? "").toContain("vars.MIGRAR_NO_PIPELINE != 'false'");
    }
  });

  it("pendentes tem id pendentes e o portão recebe as entradas por env", () => {
    expect(passos("implantar")[pendentes()]?.id).toBe("pendentes");
    const env = passos("implantar")[portao()]?.env ?? {};
    expect(env.RESULTADO_JSON).toBe("${{ steps.pendentes.outputs.resultado }}");
    expect(env.EVENTO).toBe("${{ github.event_name }}");
    expect(env.APLICAR_DESTRUTIVA).toBe("${{ inputs.aplicar_destrutiva }}");
    expect(env.MIGRACAO_DESTRUTIVA).toBe("${{ inputs.migracao_destrutiva }}");
  });

  it("pendentes e migrar rodam a ferramentas do commit pelo digest", () => {
    for (const indice of [pendentes(), migrar()]) {
      const passo = passos("implantar")[indice];
      expect(passo?.run ?? "").toContain("IMAGEM_FERRAMENTAS=");
      expect(passo?.env?.DIGEST_FERRAMENTAS).toBe("${{ needs.construir.outputs.digest_ferramentas }}");
    }
  });

  it("implantar espera construir e publicar", () => {
    expect(needs("implantar")).toEqual(expect.arrayContaining(["construir", "publicar"]));
  });
});

describe("entrega.yml — banco prova a CLI dentro da imagem", () => {
  it("roda o detector na ferramentas pelo digest, depois de aplicar o schema, e exige situação nenhuma", () => {
    const aplicar = indiceDoPasso("banco", (p) => Boolean(p.run?.includes("db/migrate.ts")));
    const detector = indiceDoPasso("banco", chamaCli);
    expect(aplicar).toBeGreaterThanOrEqual(0);
    expect(detector).toBeGreaterThan(aplicar);
    const run = passos("banco")[detector]?.run ?? "";
    expect(run).toContain("docker run");
    expect(run).toContain("@${{ needs.construir.outputs.digest_ferramentas }}");
    expect(run).toContain("node scripts/migracoes-pendentes.mjs");
    expect(run).toContain('"situacao":"nenhuma"');
  });
});
