// Descobre as migrações PENDENTES do banco e diz se alguma APAGA dado (quick 261209-hwm).
//
// Regra do Theo, 09/12/2026, no chat ("Boa. pode ser"): o pipeline aplica sozinho, logo antes de implantar o
// app e depois de um backup do banco, as migrações pendentes que só acrescentam ou renomeiam (CREATE, ADD
// COLUMN, RENAME, índices, constraints, grants, gatilhos, UPDATE de preenchimento). Se alguma pendente apaga
// dado (DROP TABLE/COLUMN, TRUNCATE, DELETE, troca de tipo de coluna...), o pipeline PARA antes do backup, da
// migração e do implantar, e só segue quando o Code dispara o `workflow_dispatch` com `aplicar_destrutiva=sim`
// e o nome exato do arquivo — depois do "sim" do Theo no chat. Na dúvida, destrutiva. Roteiro 27
// (docs/operacao/27-migracao-no-pipeline.md).
//
// Dois modos:
//   * servidor (sem argumento): roda DENTRO da imagem `ferramentas` do commit (cwd /app), com o DATABASE_URL
//     do compose. Lê `drizzle.__drizzle_migrations` SÓ LENDO (`default_transaction_read_only = on`; nunca
//     cria nada) e o `_journal.json` da própria imagem; imprime uma linha por pendente e, por último, a linha
//     `RESULTADO_JSON={...}` que o job `implantar` lê. Sai 0 com nenhuma, automática ou destrutiva; 1 se não
//     conectar ou não ler (sem nunca imprimir a URL de conexão).
//   * `--portao` (no runner do GitHub, sem `npm ci` — por isso o `pg` só é carregado no modo servidor): lê
//     do ambiente RESULTADO_JSON, EVENTO, APLICAR_DESTRUTIVA e MIGRACAO_DESTRUTIVA e decide se o pipeline
//     segue (exit 0) ou para (exit 1).
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const PASTA_DAS_MIGRACOES = "db/migrations";
const PREFIXO = "RESULTADO_JSON=";
const COMANDO_DE_APROVACAO =
  "gh workflow run entrega.yml --ref main -f aplicar_destrutiva=sim -f migracao_destrutiva=";

// ---------------------------------------------------------------------------------------------------------
// Leitura do SQL
// ---------------------------------------------------------------------------------------------------------

const ehLetraDeIdentificador = (c) => c !== undefined && /[A-Za-z0-9_$]/.test(c);

// Tira comentários, troca literais por '' e identificadores entre aspas por "x" (o que está entre aspas nunca
// conta), e separa cada corpo `$tag$ … $tag$`: por fora ele vira um literal opaco, e o texto dele é devolvido
// em `corpos` para ser lido como SQL também (é onde mora o corpo de `do` e de função). Aspas, comentário ou
// `$tag$` sem fechar → `ilegivel: true` (e quem chama trata como destrutiva).
export function limparSql(sql) {
  const texto = [];
  const corpos = [];
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    const prox = sql[i + 1];
    if (c === "-" && prox === "-") {
      const fim = sql.indexOf("\n", i);
      if (fim === -1) break;
      texto.push("\n");
      i = fim + 1;
      continue;
    }
    if (c === "/" && prox === "*") {
      let profundidade = 1;
      let j = i + 2;
      while (j < n && profundidade > 0) {
        if (sql[j] === "/" && sql[j + 1] === "*") {
          profundidade += 1;
          j += 2;
        } else if (sql[j] === "*" && sql[j + 1] === "/") {
          profundidade -= 1;
          j += 2;
        } else {
          j += 1;
        }
      }
      if (profundidade > 0) return { texto: texto.join(""), corpos, ilegivel: true };
      texto.push(" ");
      i = j;
      continue;
    }
    if ((c === "E" || c === "e") && prox === "'" && !ehLetraDeIdentificador(sql[i - 1])) {
      // E'…' aceita \' e \\ dentro.
      let j = i + 2;
      let fechou = false;
      while (j < n) {
        if (sql[j] === "\\") {
          j += 2;
          continue;
        }
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") {
            j += 2;
            continue;
          }
          fechou = true;
          break;
        }
        j += 1;
      }
      if (!fechou) return { texto: texto.join(""), corpos, ilegivel: true };
      texto.push("''");
      i = j + 1;
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      let fechou = false;
      while (j < n) {
        if (sql[j] === c) {
          if (sql[j + 1] === c) {
            j += 2;
            continue;
          }
          fechou = true;
          break;
        }
        j += 1;
      }
      if (!fechou) return { texto: texto.join(""), corpos, ilegivel: true };
      texto.push(c === "'" ? "''" : '"x"');
      i = j + 1;
      continue;
    }
    if (c === "$" && !ehLetraDeIdentificador(sql[i - 1])) {
      const tag = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (tag) {
        const abre = tag[0];
        const inicio = i + abre.length;
        const fim = sql.indexOf(abre, inicio);
        if (fim === -1) return { texto: texto.join(""), corpos, ilegivel: true };
        corpos.push(sql.slice(inicio, fim));
        texto.push("''");
        i = fim + abre.length;
        continue;
      }
    }
    texto.push(c);
    i += 1;
  }
  return { texto: texto.join(""), corpos, ilegivel: false };
}

// DROP destes alvos não leva dado (o objeto se recria a partir do código ou do schema): gatilho, índice,
// constraint, função, procedimento, política, visão, default e NOT NULL. Qualquer outro alvo — inclusive um
// nome de coluna sem a palavra COLUMN, ou IF EXISTS direto — é destrutivo.
const ALVOS_SEM_PERDA = new Set([
  "trigger",
  "index",
  "constraint",
  "function",
  "procedure",
  "policy",
  "view",
  "default",
  "not",
]);

const O_QUE_O_DROP_APAGA = {
  table: "apaga a tabela e tudo o que está nela",
  column: "apaga a coluna e o que está nela",
  type: "apaga o tipo (e o que depender dele)",
  schema: "apaga o schema e tudo dentro dele",
  sequence: "apaga a sequência (e a contagem dela)",
  materialized: "apaga a visão materializada e o que ela guarda",
};

const citar = (comando) => {
  const uma = comando.replace(/\s+/g, " ").trim();
  return uma.length > 80 ? `${uma.slice(0, 77)}...` : uma;
};

function motivosDoComando(comando) {
  const motivos = [];
  const cmd = comando.toLowerCase();
  const trecho = citar(comando);
  const ehAlterTable = /^\s*alter\s+table\b/.test(cmd);

  if (/\btruncate\b/.test(cmd))
    motivos.push(`TRUNCATE — esvazia a tabela inteira (${trecho})`);
  if (/\bdelete\s+from\b/.test(cmd))
    motivos.push(`DELETE FROM — apaga linhas (${trecho})`);

  let temDropDaLista = false;
  for (const achado of cmd.matchAll(/\bdrop\s+("x"|[a-z_][a-z0-9_$]*)/g)) {
    const alvo = achado[1];
    if (ALVOS_SEM_PERDA.has(alvo)) {
      temDropDaLista = true;
      continue;
    }
    if (O_QUE_O_DROP_APAGA[alvo]) {
      motivos.push(
        `DROP ${alvo.toUpperCase()} — ${O_QUE_O_DROP_APAGA[alvo]} (${trecho})`,
      );
    } else if (ehAlterTable) {
      motivos.push(`DROP de coluna — apaga a coluna e o que está nela (${trecho})`);
    } else {
      motivos.push(
        `DROP ${alvo.toUpperCase()} — fora da lista do que se apaga sem perder dado; na dúvida, destrutiva (${trecho})`,
      );
    }
  }
  // CASCADE do DROP (não o `ON DELETE cascade` de uma chave estrangeira).
  if (temDropDaLista && /(?<!\bon\s+(?:delete|update)\s+)\bcascade\b/.test(cmd)) {
    motivos.push(`DROP … CASCADE — leva junto o que depender dele (${trecho})`);
  }
  if (
    ehAlterTable &&
    /\balter\s+(?:column\s+)?(?:"x"|[a-z_][a-z0-9_$]*)\s+(?:set\s+data\s+)?type\b/.test(
      cmd,
    )
  ) {
    motivos.push(`troca de tipo de coluna — pode perder ou alterar dado (${trecho})`);
  }
  if (/(?<!\bon\s+)\bupdate\b[^;]*?\bset\b[^;]*?(?<![:<>!])=\s*null\b/.test(cmd)) {
    motivos.push(
      `UPDATE que zera valor (= NULL) — apaga o que estava na coluna (${trecho})`,
    );
  }
  if (/\bexecute\b(?!\s+(?:function|procedure|on)\b)/.test(cmd)) {
    motivos.push(
      `EXECUTE de SQL dinâmico — não dá para ler o que ele faz; na dúvida, destrutiva (${trecho})`,
    );
  }
  return motivos;
}

const MOTIVO_ILEGIVEL =
  "o arquivo não pôde ser lido com segurança (aspas, comentário ou $tag$ sem fechar) — ilegível; na dúvida, destrutiva";

// `{ destrutiva, motivos }` de um texto SQL. Lê comando por comando (o texto limpo partido em `;`), e cada
// corpo `$tag$` também, como SQL. Nada fora das regras de `motivosDoComando` é destrutivo.
export function classificarSql(sql) {
  const limpo = limparSql(sql);
  const motivos = [];
  if (limpo.ilegivel) motivos.push(MOTIVO_ILEGIVEL);
  for (const comando of limpo.texto.split(";")) {
    if (comando.trim() === "") continue;
    motivos.push(...motivosDoComando(comando));
  }
  for (const corpo of limpo.corpos) {
    motivos.push(...classificarSql(corpo).motivos);
  }
  const unicos = [...new Set(motivos)];
  return { destrutiva: unicos.length > 0, motivos: unicos };
}

// ---------------------------------------------------------------------------------------------------------
// Pendentes, resumo e portão
// ---------------------------------------------------------------------------------------------------------

// A MESMA regra do migrador do Drizzle (`drizzle-orm/pg-core/dialect.js`, `migrate`): aplica toda entrada do
// journal com `Number(ultima.created_at) < entrada.when`; sem linha na tabela (ou sem a tabela), todas.
// `ultimaCreatedAt` chega do `pg` como texto (a coluna é bigint).
export function migracoesPendentes(jornal, ultimaCreatedAt) {
  if (ultimaCreatedAt === null || ultimaCreatedAt === undefined) return [...jornal];
  const ultima = Number(ultimaCreatedAt);
  return jornal.filter((entrada) => ultima < entrada.when);
}

// `[{ arquivo, destrutiva, motivos }]` → `{ situacao, pendentes, destrutivas, motivos, bancoAFrente }`.
// `motivos` só traz as destrutivas, por arquivo.
export function resumirClassificacao(classificadas, { bancoAFrente = false } = {}) {
  const destrutivas = classificadas.filter((c) => c.destrutiva);
  const situacao =
    classificadas.length === 0
      ? "nenhuma"
      : destrutivas.length > 0
        ? "destrutiva"
        : "automatica";
  return {
    situacao,
    pendentes: classificadas.map((c) => c.arquivo),
    destrutivas: destrutivas.map((c) => c.arquivo),
    motivos: Object.fromEntries(destrutivas.map((c) => [c.arquivo, c.motivos])),
    bancoAFrente,
  };
}

export function linhaDeResultado(resultado) {
  return `${PREFIXO}${JSON.stringify(resultado)}`;
}

// A ÚLTIMA linha `RESULTADO_JSON=` de uma saída com outras linhas em volta (avisos do docker, do compose...).
export function lerLinhaDeResultado(saida) {
  const linhas = String(saida)
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.startsWith(PREFIXO));
  if (linhas.length === 0) {
    throw new Error(
      `A saída do detector não tem a linha ${PREFIXO} — não dá para saber se há migração pendente; o pipeline não segue sem saber.`,
    );
  }
  return JSON.parse(linhas.at(-1).slice(PREFIXO.length));
}

const normalizarArquivo = (nome) => nome.trim().replace(/\.sql$/i, "");
const conjunto = (lista) =>
  [...new Set(lista.map(normalizarArquivo).filter((nome) => nome !== ""))].sort();

// `{ seguir, mensagem }`. Destrutiva pendente só segue num `workflow_dispatch` com `aplicar = "sim"` e o
// conjunto EXATO dos arquivos destrutivos pendentes (ordem, espaços, vírgula sobrando e `.sql` indiferentes).
export function decidirPortao({ resultado, evento, aplicar, aprovadas }) {
  const aprovou = aplicar === "sim";
  const listaAprovada = conjunto(String(aprovadas ?? "").split(","));

  if (resultado.situacao !== "destrutiva") {
    const linhas = [
      resultado.situacao === "nenhuma"
        ? "Nenhuma migração pendente — segue para implantar."
        : `Migrações pendentes que só acrescentam ou renomeiam: ${resultado.pendentes.join(", ")} — seguem (backup antes).`,
    ];
    if (aprovou || listaAprovada.length > 0) {
      linhas.push(
        "Nota: veio uma aprovação de migração destrutiva, mas nenhuma migração que apaga dado está pendente — a aprovação não foi usada.",
      );
    }
    return { seguir: true, mensagem: linhas.join("\n") };
  }

  const destrutivas = resultado.destrutivas;
  const esperadas = conjunto(destrutivas);
  const motivos = destrutivas.flatMap((arquivo) =>
    (resultado.motivos?.[arquivo] ?? []).map((motivo) => `  - ${arquivo}: ${motivo}`),
  );
  const comando = `${COMANDO_DE_APROVACAO}${destrutivas.join(",")}`;

  if (evento === "workflow_dispatch" && aprovou) {
    const iguais =
      esperadas.length === listaAprovada.length &&
      esperadas.every((nome, k) => nome === listaAprovada[k]);
    if (iguais) {
      return {
        seguir: true,
        mensagem: `Migração que apaga dado APROVADA (${destrutivas.join(", ")}) — segue: backup, migração, implantar.`,
      };
    }
    return {
      seguir: false,
      mensagem: [
        "O pipeline PAROU: a aprovação não bate com as migrações que apagam dado pendentes.",
        `Aprovado no disparo: ${listaAprovada.length > 0 ? listaAprovada.join(", ") : "(nenhum arquivo)"}.`,
        `Pendente que apaga: ${esperadas.join(", ")}.`,
        "Nada foi migrado nem implantado; produção continua como estava.",
        `Depois do "sim" do Theo no chat nomeando estes arquivos: ${comando}`,
        "Roteiro 27 (docs/operacao/27-migracao-no-pipeline.md).",
      ].join("\n"),
    };
  }

  return {
    seguir: false,
    mensagem: [
      `O pipeline PAROU: há migração pendente que APAGA dado — ${destrutivas.join(", ")}.`,
      "Motivos:",
      ...motivos,
      "Nada foi migrado nem implantado; o banco e o app no ar continuam como estavam.",
      "A imagem :latest do GHCR já é a deste commit: ninguém rode `docker compose pull app` à mão no servidor até a migração ser aplicada.",
      `Para aplicar, só depois do "sim" do Theo no chat nomeando o(s) arquivo(s): ${comando}`,
      'Roteiro 27 (docs/operacao/27-migracao-no-pipeline.md), "Aprovar uma migração que apaga".',
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------------------------------------
// Modos de linha de comando
// ---------------------------------------------------------------------------------------------------------

function portao() {
  let resultado;
  try {
    resultado = JSON.parse(process.env.RESULTADO_JSON ?? "");
    if (!["nenhuma", "automatica", "destrutiva"].includes(resultado?.situacao))
      throw new Error("situação inválida");
  } catch {
    console.log(
      "::error::O portão não recebeu o resultado do detector de migrações (RESULTADO_JSON ausente ou inválido) — o pipeline não segue sem saber o que está pendente.",
    );
    return 1;
  }
  const { seguir, mensagem } = decidirPortao({
    resultado,
    evento: process.env.EVENTO ?? "",
    aplicar: process.env.APLICAR_DESTRUTIVA ?? "",
    aprovadas: process.env.MIGRACAO_DESTRUTIVA ?? "",
  });
  for (const linha of mensagem.split("\n")) {
    console.log(seguir ? linha : `::error::${linha}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const titulo = seguir ? "### Migrações: segue" : "### Migrações: o pipeline PAROU";
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `${titulo}\n\n\`\`\`\n${mensagem}\n\`\`\`\n`,
    );
  }
  return seguir ? 0 : 1;
}

async function servidor() {
  const jornal = JSON.parse(
    readFileSync(join(PASTA_DAS_MIGRACOES, "meta", "_journal.json"), "utf8"),
  ).entries;
  const { default: pg } = await import("pg");
  const conexao = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    await conexao.connect();
  } catch {
    console.error(
      "Não deu para conectar no banco para ler as migrações aplicadas (confira o DATABASE_URL do serviço).",
    );
    return 1;
  }
  let ultimaCreatedAt = null;
  try {
    await conexao.query("set default_transaction_read_only = on");
    const { rows: tabela } = await conexao.query(
      "select to_regclass('drizzle.__drizzle_migrations') is not null as existe",
    );
    if (tabela[0]?.existe) {
      const { rows } = await conexao.query(
        "select max(created_at) as ultima from drizzle.__drizzle_migrations",
      );
      ultimaCreatedAt = rows[0]?.ultima ?? null;
    }
  } catch (erro) {
    console.error(
      "Não deu para ler drizzle.__drizzle_migrations:",
      erro instanceof Error
        ? erro.message.replace(/postgres(ql)?:\/\/\S+/gi, "<url>")
        : "erro desconhecido",
    );
    return 1;
  } finally {
    await conexao.end().catch(() => {});
  }

  if (ultimaCreatedAt === null) {
    console.log(
      "Banco sem migração registrada (sem drizzle.__drizzle_migrations) — todas as migrações estão pendentes.",
    );
  } else {
    const tag = jornal.find((entrada) => entrada.when === Number(ultimaCreatedAt))?.tag;
    console.log(
      `Última migração aplicada no banco: ${tag ?? `created_at ${ultimaCreatedAt} (não está no journal desta imagem)`}.`,
    );
  }
  const bancoAFrente =
    ultimaCreatedAt !== null &&
    jornal.length > 0 &&
    Number(ultimaCreatedAt) > jornal.at(-1).when;
  if (bancoAFrente) {
    console.log(
      "AVISO: o banco tem migração mais nova que a última desta imagem — está implantando uma versão anterior sobre um banco mais novo. Nada a migrar; o pipeline segue.",
    );
  }

  const classificadas = migracoesPendentes(jornal, ultimaCreatedAt).map((entrada) => {
    const arquivo = `${entrada.tag}.sql`;
    let sql;
    try {
      sql = readFileSync(join(PASTA_DAS_MIGRACOES, arquivo), "utf8");
    } catch {
      return {
        arquivo,
        destrutiva: true,
        motivos: [
          "o arquivo da migração não foi encontrado na imagem — na dúvida, destrutiva",
        ],
      };
    }
    return { arquivo, ...classificarSql(sql) };
  });
  if (classificadas.length === 0) console.log("Nenhuma migração pendente.");
  for (const c of classificadas) {
    console.log(
      c.destrutiva
        ? `${c.arquivo} — APAGA: ${c.motivos.join("; ")}`
        : `${c.arquivo} — só acrescenta ou renomeia`,
    );
  }
  console.log(linhaDeResultado(resumirClassificacao(classificadas, { bancoAFrente })));
  return 0;
}

// Só roda quando é o script chamado — importado pelo teste unitário, não conecta em nada.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const modo = process.argv.includes("--portao") ? Promise.resolve(portao()) : servidor();
  modo.then(
    (codigo) => process.exit(codigo),
    (erro) => {
      console.error(
        "Falha ao descobrir as migrações pendentes:",
        erro instanceof Error ? erro.message : "erro desconhecido",
      );
      process.exit(1);
    },
  );
}
