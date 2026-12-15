import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

// T-04.6-11/T-04.6-13/D-15: a fronteira que garante que o site público NUNCA alcança sessão ou
// banco, e nunca nasce uma Server Action nele. Fase 04.6, plano 03 — este teste nasce ANTES da
// página existir (é o portão que define a fronteira), e continua valendo por diante: qualquer
// import novo em `app/page.tsx` ou em `components/site/` que alcance o banco reprova aqui, no
// commit, muito antes de um usuário perceber que o site parou de sobreviver ao Postgres cair.

const RAIZ = process.cwd();

// Especificadores de módulo proibidos no grafo de import do site. `@/db` cobre também
// `@/db/schema` (prefixo); os demais são pacotes externos, checados por igualdade ou por
// prefixo de subcaminho (ex.: `next-auth/providers/credentials`).
const ESPECIFICADORES_PROIBIDOS = [
  "@/db",
  "drizzle-orm",
  "pg",
  "next-auth",
  "next/headers",
  "@/lib/auth/",
] as const;

// Fase 5, plano 15 (AGE-18, SIT-02): a cerca foi REESCRITA, não afrouxada. O site passou a mostrar o
// calendário vivo, e para isso o grafo de `app/page.tsx` alcança o banco — mas SÓ através de um arquivo
// nomeado, a leitura pública da Agenda. Só esse arquivo pode importar `@/db` e `drizzle-orm` (sem que o
// percorredor entre neles); `next-auth`, `next/headers`, `@/lib/auth/` e `pg` direto continuam
// proibidos inclusive nele. Um teste abaixo afirma que esta lista tem EXATAMENTE este arquivo.
//
// Quick 261213-2vu (13/12/2026, D-10): a lista passou a ter DOIS arquivos, nomeados — o segundo é a leitura
// pública do PORTFÓLIO (`/previa/portfolio` e a rota pública da foto), com as mesmas três regras da Agenda:
// sem diretiva de Server Action, sem `next/headers`, sem sessão, e só campos públicos de álbum LIGADO no site.
// Até essa data o teste abaixo afirmava "UM arquivo só".
//
// Quick 261215-0og (15/12/2026, D-04): a lista passou a ter TRÊS arquivos, nomeados — o terceiro é a leitura
// pública das INDICAÇÕES (`/indicacoes` e a rota pública da foto), com as mesmas três regras: sem diretiva de
// Server Action, sem `next/headers`, sem sessão, e só campos públicos de indicação com "Mostrar no site" ligado.
// Até essa data o teste abaixo afirmava "DOIS arquivos".
// No mesmo dia, a QUARTA: `lib/indicacoes/publico/cliques.ts`, o contador de cliques (D-05) — a única ESCRITA
// alcançável sem sessão, separada da leitura para a cerca provar que a página nunca a alcança (só a rota do clique).
const EXCECOES_DE_BANCO = [
  "lib/agenda/publico/consultas.ts",
  "lib/portfolio/publico/consultas.ts",
  "lib/indicacoes/publico/consultas.ts",
  "lib/indicacoes/publico/cliques.ts",
] as const;
const LIBERADOS_NA_EXCECAO = ["@/db", "drizzle-orm"] as const;

function especificadorEhProibido(especificador: string): string | null {
  for (const proibido of ESPECIFICADORES_PROIBIDOS) {
    if (proibido.endsWith("/")) {
      if (especificador.startsWith(proibido)) return proibido;
      continue;
    }
    if (especificador === proibido || especificador.startsWith(`${proibido}/`)) {
      return proibido;
    }
  }
  return null;
}

// Extrai os especificadores de módulo de todo `import ... from "..."` (com ou sem `type`,
// nomeado, default ou namespace) e todo `export ... from "..."` (reexportação). Não segue
// `import()` dinâmico — nenhum arquivo do site usa isso.
const REGEX_IMPORT = /\b(?:import|export)\s+(?:type\s+)?[\s\S]*?\bfrom\s+["']([^"']+)["']/g;

function extrairEspecificadores(conteudo: string): string[] {
  const encontrados: string[] = [];
  let m: RegExpExecArray | null;
  REGEX_IMPORT.lastIndex = 0;
  while ((m = REGEX_IMPORT.exec(conteudo))) {
    encontrados.push(m[1]);
  }
  return encontrados;
}

// Resolve um especificador de import para um caminho absoluto de arquivo dentro do repositório,
// ou `null` se for um pacote externo (node_modules) — nunca seguido, por decisão do plano (o
// mesmo princípio de scripts/verificar-acoes.mjs).
function resolverCaminhoDoRepositorio(especificador: string, diretorioDoArquivo: string): string | null {
  let base: string;
  if (especificador.startsWith("@/")) {
    base = join(RAIZ, especificador.slice(2));
  } else if (especificador.startsWith("./") || especificador.startsWith("../")) {
    base = resolve(diretorioDoArquivo, especificador);
  } else {
    return null; // pacote externo — não é caminho do repositório.
  }

  const candidatos = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];

  for (const candidato of candidatos) {
    try {
      if (statSync(candidato).isFile()) return candidato;
    } catch {
      // Não existe com essa extensão — tenta o próximo candidato.
    }
  }
  return null;
}

type Violacao = {
  especificador: string;
  proibidoPor: string;
  cadeia: string[];
};

// Percorre o grafo de imports a partir de `arquivoEntrada`, só caminhos do próprio repositório
// (`@/` resolvido para a raiz), e devolve toda violação encontrada com a CADEIA INTEIRA de
// arquivos que levou até ela — não só o arquivo final. Protegido contra ciclo por `visitados`.
//
// Quick 261123-w5l (23/11/2026): `excecoes` é a lista de arquivos que podem ler o banco (padrão: a
// exceção nomeada da Agenda pública). Com a lista VAZIA, a cerca é a mais estreita — nenhum banco,
// nem pela Agenda —, que é a da raiz em construção.
function percorrerGrafoDeImports(
  arquivoEntrada: string,
  excecoes: readonly string[] = EXCECOES_DE_BANCO,
): Violacao[] {
  const violacoes: Violacao[] = [];
  const visitados = new Set<string>();

  function visitar(caminhoAbsoluto: string, cadeia: string[]) {
    if (visitados.has(caminhoAbsoluto)) return;
    visitados.add(caminhoAbsoluto);

    let conteudo: string;
    try {
      conteudo = readFileSync(caminhoAbsoluto, "utf-8");
    } catch {
      return;
    }

    const proximaCadeia = [...cadeia, caminhoRelativo(caminhoAbsoluto)];
    const diretorio = dirname(caminhoAbsoluto);

    const ehExcecao = excecoes.includes(caminhoRelativo(caminhoAbsoluto));

    for (const especificador of extrairEspecificadores(conteudo)) {
      const proibidoPor = especificadorEhProibido(especificador);
      if (proibidoPor && ehExcecao && (LIBERADOS_NA_EXCECAO as readonly string[]).includes(proibidoPor)) {
        continue; // a exceção nomeada: lê o banco, e o percorredor não entra no banco.
      }
      if (proibidoPor) {
        violacoes.push({
          especificador,
          proibidoPor,
          cadeia: [...proximaCadeia, especificador],
        });
        continue; // não segue para dentro do pacote proibido — já é a violação.
      }

      const caminhoResolvido = resolverCaminhoDoRepositorio(especificador, diretorio);
      if (caminhoResolvido) {
        visitar(caminhoResolvido, proximaCadeia);
      }
      // Pacote externo não proibido (react, next/image, next/font/google...): não seguido —
      // seguir para dentro de node_modules seria lento e não é o que este teste mede.
    }
  }

  visitar(resolve(RAIZ, arquivoEntrada), []);
  return violacoes;
}

function caminhoRelativo(caminhoAbsoluto: string): string {
  return caminhoAbsoluto.slice(RAIZ.length + 1).split("\\").join("/");
}

function mensagemDaViolacao(v: Violacao): string {
  return `importação proibida "${v.especificador}" (via ${v.proibidoPor}) alcançada pela cadeia: ${v.cadeia.join(" -> ")}`;
}

// --- Varredura de diretório, para os arquivos-alvo que o percorredor de imports não cobre
// sozinho: `components/site/` inteiro, mesmo o que `app/page.tsx` não importa (ainda). ---

const IGNORAR = new Set(["node_modules", ".next", ".git"]);

function listarArquivosTs(diretorio: string): string[] {
  let entradas: string[];
  try {
    entradas = readdirSync(diretorio);
  } catch {
    return [];
  }
  const resultado: string[] = [];
  for (const entrada of entradas) {
    if (IGNORAR.has(entrada)) continue;
    const caminhoAbsoluto = join(diretorio, entrada);
    const info = statSync(caminhoAbsoluto);
    if (info.isDirectory()) {
      resultado.push(...listarArquivosTs(caminhoAbsoluto));
      continue;
    }
    if (entrada.endsWith(".ts") || entrada.endsWith(".tsx")) {
      resultado.push(caminhoAbsoluto);
    }
  }
  return resultado;
}

// Quick 261123-w5l (23/11/2026): o site tem DUAS páginas — a raiz, que é a tela em construção, e
// `/previa`, o site completo guardado (o que até essa data era a raiz). As duas obedecem à cerca de
// sempre; a raiz obedece também a uma mais estreita (teste logo abaixo). Quando o site completo
// voltar para a raiz, `app/previa/page.tsx` sai desta lista e o teste da cerca estreita sai junto.
//
// Quick 261213-2vu (13/12/2026): as páginas do portfólio (`/previa/portfolio`) e o layout delas entram aqui —
// a mesma cerca, com o banco só pelas duas exceções nomeadas.
const PAGINAS_DO_SITE = [
  "app/page.tsx",
  "app/previa/page.tsx",
  "app/previa/portfolio/layout.tsx",
  "app/previa/portfolio/page.tsx",
  "app/previa/portfolio/oficinas/page.tsx",
  "app/previa/portfolio/oficinas/[id]/page.tsx",
  "app/previa/portfolio/aulas/page.tsx",
  "app/previa/portfolio/aulas/[id]/page.tsx",
  "app/previa/portfolio/pinturas/page.tsx",
  "app/previa/portfolio/pecas/page.tsx",
  // Quick 261215-0og (15/12/2026): a página pública das indicações — no ar de verdade, indexável; o banco só pela
  // terceira exceção nomeada (leitura de indicação visível).
  "app/indicacoes/page.tsx",
] as const;

describe("isolamento do site público (D-03, D-15, T-04.6-11, T-04.6-13)", () => {
  it.each(PAGINAS_DO_SITE)(
    "o grafo de import de %s nunca alcança sessão ou autenticação, e o banco só pela exceção nomeada",
    (pagina) => {
      const violacoes = percorrerGrafoDeImports(pagina);
      expect(violacoes, violacoes.map(mensagemDaViolacao).join("\n")).toEqual([]);
    },
  );

  // A raiz em construção é `force-static` sem dado nenhum: ela não lê a Agenda pública, então nem a
  // exceção nomeada vale para ela. Com a lista de exceções vazia, `lib/agenda/publico/consultas.ts`
  // conta como violação se o grafo da raiz chegar lá.
  it("o grafo de app/page.tsx (a raiz em construção) não alcança banco NENHUM, nem pela Agenda pública", () => {
    const violacoes = percorrerGrafoDeImports("app/page.tsx", []);
    expect(violacoes, violacoes.map(mensagemDaViolacao).join("\n")).toEqual([]);
  });

  it("sanidade da cerca estreita: com exceções vazias, o grafo de /previa acusa a leitura da Agenda", () => {
    const violacoes = percorrerGrafoDeImports("app/previa/page.tsx", []);
    expect(violacoes.some((v) => v.cadeia.includes("lib/agenda/publico/consultas.ts"))).toBe(true);
  });

  // Até 13/12/2026 (quick 261213-2vu): "a exceção do banco é UM arquivo só, nomeado: lib/agenda/publico/consultas.ts".
  // Até 15/12/2026 (quick 261215-0og): "as exceções do banco são DOIS arquivos, nomeados: a Agenda pública e o
  // Portfólio público".
  // E até o fim de 15/12/2026, na mesma quick: "são TRÊS arquivos" (sem o contador de cliques).
  it("as exceções do banco são QUATRO arquivos, nomeados: a Agenda, o Portfólio, as Indicações públicas e o contador de cliques", () => {
    expect([...EXCECOES_DE_BANCO]).toEqual([
      "lib/agenda/publico/consultas.ts",
      "lib/portfolio/publico/consultas.ts",
      "lib/indicacoes/publico/consultas.ts",
      "lib/indicacoes/publico/cliques.ts",
    ]);
    expect([...LIBERADOS_NA_EXCECAO]).toEqual(["@/db", "drizzle-orm"]);
    expect(ESPECIFICADORES_PROIBIDOS).toContain("@/db");
  });

  it.each(EXCECOES_DE_BANCO)("a exceção nomeada %s não tem diretiva de Server Action, nem next/headers, nem sessão", (arquivo) => {
    const conteudo = readFileSync(join(RAIZ, arquivo), "utf-8");
    expect(conteudo).not.toMatch(/["']use server["']/);
    expect(conteudo).not.toMatch(/from\s+["'](next\/headers|next-auth|@\/lib\/auth\/)/);
  });

  // Quick 261213-2vu (D-09): a rota PÚBLICA do byte de uma foto do portfólio obedece à mesma cerca — o grafo
  // dela não alcança sessão nem autenticação, e o banco só pelas exceções nomeadas.
  it("o grafo de app/api/portfolio/fotos/[id]/route.ts não alcança sessão, e o banco só pela exceção nomeada", () => {
    const violacoes = percorrerGrafoDeImports("app/api/portfolio/fotos/[id]/route.ts");
    expect(violacoes, violacoes.map(mensagemDaViolacao).join("\n")).toEqual([]);
  });

  // D-09: a leitura da foto pública filtra pelo "Mostrar no site" NA MESMA consulta do nome do arquivo.
  it("lerFotoPublica filtra por noSite na mesma consulta (foto de álbum desligado = não existe)", () => {
    const conteudo = readFileSync(join(RAIZ, "lib/portfolio/publico/consultas.ts"), "utf-8");
    const inicio = conteudo.indexOf("export async function lerFotoPublica");
    expect(inicio).toBeGreaterThan(-1);
    const corpo = conteudo.slice(inicio, conteudo.indexOf("\n}\n", inicio));
    expect(corpo).toContain("innerJoin(portfolioAlbuns");
    expect(corpo).toContain("eq(portfolioAlbuns.noSite, true)");
  });

  // Quick 261215-0og (D-06): a rota PÚBLICA da foto de uma indicação obedece à mesma cerca.
  it("o grafo de app/api/indicacoes/fotos/[id]/route.ts não alcança sessão, e o banco só pela exceção nomeada", () => {
    const violacoes = percorrerGrafoDeImports("app/api/indicacoes/fotos/[id]/route.ts");
    expect(violacoes, violacoes.map(mensagemDaViolacao).join("\n")).toEqual([]);
  });

  // D-06: a leitura da foto pública filtra pelo "Mostrar no site" NA MESMA consulta do nome do arquivo.
  it("lerFotoPublicaDaIndicacao filtra por mostrarNoSite na mesma consulta (foto de indicação escondida = não existe)", () => {
    const conteudo = readFileSync(join(RAIZ, "lib/indicacoes/publico/consultas.ts"), "utf-8");
    const inicio = conteudo.indexOf("export async function lerFotoPublicaDaIndicacao");
    expect(inicio).toBeGreaterThan(-1);
    const corpo = conteudo.slice(inicio, conteudo.indexOf("\n}\n", inicio));
    expect(corpo).toContain("eq(indicacoes.mostrarNoSite, true)");
    expect(corpo).toContain("eq(indicacoes.fotoCaminho, arquivo)");
  });

  // Quick 261215-0og (D-05): a rota do clique obedece à cerca, e a PÁGINA nunca alcança a escrita — sem a quarta
  // exceção, o grafo de /indicacoes continua sem violação.
  it("o grafo de app/api/indicacoes/clique/route.ts não alcança sessão, e o banco só pela exceção nomeada", () => {
    const violacoes = percorrerGrafoDeImports("app/api/indicacoes/clique/route.ts");
    expect(violacoes, violacoes.map(mensagemDaViolacao).join("\n")).toEqual([]);
  });

  it("a página /indicacoes nunca alcança a escrita: sem cliques.ts nas exceções, o grafo dela continua limpo", () => {
    const violacoes = percorrerGrafoDeImports(
      "app/indicacoes/page.tsx",
      EXCECOES_DE_BANCO.filter((arquivo) => arquivo !== "lib/indicacoes/publico/cliques.ts"),
    );
    expect(violacoes, violacoes.map(mensagemDaViolacao).join("\n")).toEqual([]);
  });

  it("somarClique filtra por mostrar_no_site e soma com on conflict na MESMA instrução", () => {
    const conteudo = readFileSync(join(RAIZ, "lib/indicacoes/publico/cliques.ts"), "utf-8");
    const inicio = conteudo.indexOf("export async function somarClique");
    expect(inicio).toBeGreaterThan(-1);
    const corpo = conteudo.slice(inicio, conteudo.indexOf("\n}\n", inicio));
    const instrucoes = corpo.match(/sql`[\s\S]*?`/g) ?? [];
    expect(instrucoes).toHaveLength(1);
    expect(instrucoes[0]).toContain("mostrar_no_site");
    expect(instrucoes[0]).toContain("on conflict");
    expect(instrucoes[0]).toContain("hoje_brasilia()");
  });

  it("sanidade da segunda exceção: só com a da Agenda, o grafo da página de oficina acusa o Portfólio público", () => {
    const violacoes = percorrerGrafoDeImports("app/previa/portfolio/oficinas/[id]/page.tsx", [
      "lib/agenda/publico/consultas.ts",
    ]);
    expect(violacoes.some((v) => v.cadeia.includes("lib/portfolio/publico/consultas.ts"))).toBe(true);
  });

  // Quick 261215-0og (D-04): sanidade da terceira exceção — só com a Agenda e o Portfólio, o grafo de /indicacoes
  // acusa a leitura pública das indicações (a cerca de fato passa por ela).
  it("sanidade da terceira exceção: sem ela, o grafo de app/indicacoes/page.tsx acusa as Indicações públicas", () => {
    const violacoes = percorrerGrafoDeImports("app/indicacoes/page.tsx", [
      "lib/agenda/publico/consultas.ts",
      "lib/portfolio/publico/consultas.ts",
    ]);
    expect(violacoes.some((v) => v.cadeia.includes("lib/indicacoes/publico/consultas.ts"))).toBe(true);
  });

  it("falha simulada: o percorredor nomeia a CADEIA INTEIRA, não só o arquivo final", () => {
    const violacoes = percorrerGrafoDeImports("tests/fixtures/site-isolamento/entrada-proibida.ts");
    expect(violacoes.length).toBeGreaterThan(0);

    const [violacao] = violacoes;
    const mensagem = mensagemDaViolacao(violacao);
    expect(mensagem).toContain("tests/fixtures/site-isolamento/entrada-proibida.ts");
    expect(mensagem).toContain("tests/fixtures/site-isolamento/meio-proibido.ts");
    expect(mensagem).toContain("@/db");

    // A CADEIA (não a string da mensagem, que cita o especificador duas vezes) é ORDENADA:
    // entrada, depois o salto intermediário, depois o especificador proibido — não só
    // "contém os três", mas nesta ordem.
    const indiceEntrada = violacao.cadeia.findIndex((elo) => elo.endsWith("entrada-proibida.ts"));
    const indiceMeio = violacao.cadeia.findIndex((elo) => elo.endsWith("meio-proibido.ts"));
    const indiceDb = violacao.cadeia.findIndex((elo) => elo === "@/db");
    expect(indiceEntrada).toBeGreaterThanOrEqual(0);
    expect(indiceEntrada).toBeLessThan(indiceMeio);
    expect(indiceMeio).toBeLessThan(indiceDb);
  });

  it.each(PAGINAS_DO_SITE)("%s não contém a diretiva de Server Action", (pagina) => {
    const conteudo = readFileSync(join(RAIZ, pagina), "utf-8");
    expect(conteudo).not.toMatch(/["']use server["']/);
  });

  it("nenhum arquivo de components/site/ contém a diretiva de Server Action", () => {
    const arquivos = listarArquivosTs(join(RAIZ, "components/site"));
    expect(arquivos.length).toBeGreaterThan(0);
    for (const arquivo of arquivos) {
      const conteudo = readFileSync(arquivo, "utf-8");
      expect(conteudo, `${caminhoRelativo(arquivo)} não deveria ter "use server"`).not.toMatch(
        /["']use server["']/,
      );
    }
  });

  it("nenhum arquivo do site usa dangerouslySetInnerHTML", () => {
    const arquivos = [
      ...PAGINAS_DO_SITE.map((pagina) => join(RAIZ, pagina)),
      ...listarArquivosTs(join(RAIZ, "components/site")),
    ];
    for (const arquivo of arquivos) {
      const conteudo = readFileSync(arquivo, "utf-8");
      expect(
        conteudo,
        `${caminhoRelativo(arquivo)} não deveria usar dangerouslySetInnerHTML`,
      ).not.toContain("dangerouslySetInnerHTML");
    }
  });

  // D-16 (Fase 04.6) reescrita na Fase 5, plano 15: até a Agenda existir, nenhum arquivo de
  // components/site/ importava lib/agenda. Agora o site lê a agenda pública — mas SÓ pela pasta
  // `lib/agenda/publico/` (o módulo puro do que o visitante vê e a leitura única); o resto da Agenda
  // (ações, consultas da gestão, textos) continua fora do alcance direto do site.
  it("components/site/ só importa de @/lib/agenda/publico/", () => {
    const arquivos = listarArquivosTs(join(RAIZ, "components/site"));
    for (const arquivo of arquivos) {
      for (const especificador of extrairEspecificadores(readFileSync(arquivo, "utf-8"))) {
        if (especificador.startsWith("@/lib/agenda")) {
          expect(
            especificador,
            `${caminhoRelativo(arquivo)} só pode importar de @/lib/agenda/publico/`,
          ).toMatch(/^@\/lib\/agenda\/publico\//);
        }
      }
    }
  });

  // Quick 261213-2vu (13/12/2026): mesmo molde para o Portfólio — o site lê só pela pasta
  // `lib/portfolio/publico/` (as rotas públicas e a leitura única); ações, consultas e textos da gestão ficam
  // fora do alcance direto do site.
  it("components/site/ só importa de @/lib/portfolio/publico/", () => {
    const arquivos = listarArquivosTs(join(RAIZ, "components/site"));
    for (const arquivo of arquivos) {
      for (const especificador of extrairEspecificadores(readFileSync(arquivo, "utf-8"))) {
        if (especificador.startsWith("@/lib/portfolio")) {
          expect(
            especificador,
            `${caminhoRelativo(arquivo)} só pode importar de @/lib/portfolio/publico/`,
          ).toMatch(/^@\/lib\/portfolio\/publico\//);
        }
      }
    }
  });

  // Quick 261215-0og (15/12/2026): mesmo molde para as Indicações — o site lê só pela pasta
  // `lib/indicacoes/publico/` (as rotas públicas, a regra que o site usa e as leituras públicas); ações, consultas e
  // textos da gestão ficam fora do alcance direto do site.
  it("components/site/ só importa de @/lib/indicacoes/publico/", () => {
    const arquivos = listarArquivosTs(join(RAIZ, "components/site"));
    for (const arquivo of arquivos) {
      for (const especificador of extrairEspecificadores(readFileSync(arquivo, "utf-8"))) {
        if (especificador.startsWith("@/lib/indicacoes")) {
          expect(
            especificador,
            `${caminhoRelativo(arquivo)} só pode importar de @/lib/indicacoes/publico/`,
          ).toMatch(/^@\/lib\/indicacoes\/publico\//);
        }
      }
    }
  });

  // Quick 261215-0og (briefing §2): só tokens do site em `components/site/` — nenhuma cor hex fora de comentário
  // (o `app/globals.css` é o único lugar dos hex do site). Hoje nenhum arquivo tem; este teste segura daqui em diante.
  it("nenhum arquivo de components/site/ tem cor hex fora de comentário", () => {
    const COR_HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/;
    const arquivos = listarArquivosTs(join(RAIZ, "components/site"));
    expect(arquivos.length).toBeGreaterThan(0);
    for (const arquivo of arquivos) {
      const linhasSemComentario = readFileSync(arquivo, "utf-8")
        .split("\n")
        .filter((linha) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(linha))
        .join("\n");
      expect(linhasSemComentario, `${caminhoRelativo(arquivo)} não deveria ter cor hex`).not.toMatch(COR_HEX);
    }
  });

  // Quick 261213-2vu (D-08): nenhum caminho para o portfólio a partir da raiz em construção — nem link, nem
  // import. Comentário pode citar (o README e o topo de app/page.tsx explicam a volta).
  it.each(["app/page.tsx", "components/site/tela-em-construcao.tsx"])(
    "%s não menciona portfolio fora de comentário",
    (arquivo) => {
      const linhasSemComentario = readFileSync(join(RAIZ, arquivo), "utf-8")
        .split("\n")
        .filter((linha) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(linha))
        .join("\n")
        .toLowerCase();
      expect(linhasSemComentario, `${arquivo} não deveria mencionar o portfólio`).not.toMatch(/portf[oó]lio/);
    },
  );

  it("nenhum arquivo do site contém a string /gestao", () => {
    const arquivos = [
      ...PAGINAS_DO_SITE.map((pagina) => join(RAIZ, pagina)),
      ...listarArquivosTs(join(RAIZ, "components/site")),
    ];
    for (const arquivo of arquivos) {
      const linhasSemComentario = readFileSync(arquivo, "utf-8")
        .split("\n")
        .filter((linha) => !/^\s*(\/\/|\*|\/\*)/.test(linha))
        .join("\n");
      expect(
        linhasSemComentario,
        `${caminhoRelativo(arquivo)} não deveria mencionar /gestao`,
      ).not.toContain("/gestao");
    }
  });
});
