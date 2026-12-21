// A regra das INDICAÇÕES (quick 261215-0og), num módulo puro: sem React, sem banco, sem `next/*`, sem relógio.
// A gestão (`lib/indicacoes/acoes.ts`, a folha) e o site (`components/site/indicacoes/`, por
// `./publico/regras.ts`) leem daqui — a loja pelo domínio, o `rel` do link, os grupos da página, os tipos do
// filtro e do formulário, a ordem da lista, a inicial da etiqueta e os números do topo da gestão.
//
// Os rótulos "Todos" e "Mais usados" NÃO moram aqui (este módulo não importa `conteudo/`): o filtro "Todos" é a
// CHAVE `FILTRO_TODOS` (`null`) e o grupo "Mais usados" é o grupo com `tipo: null`. Quem desenha troca a chave
// pelo rótulo de `CONTEUDO_SITE.indicacoes`. `null` não colide com tipo nenhum: tipo é texto de 1 a 30 caracteres.

// Uma indicação como o SITE a vê — só campos públicos (nunca datas, ordem crua ou cliques).
export type IndicacaoPublica = {
  id: string;
  titulo: string;
  nota: string | null;
  url: string;
  tipo: string;
  cupom: string | null;
  // O uuid do arquivo da foto (sem ".jpg") ou `null` — a URL pública sai de `urlDaFotoPublica(fotoId)`.
  fotoId: string | null;
  afiliado: boolean;
  fixada: boolean;
};

// Os limites dos campos — os mesmos dos checks da 0041 (o banco é a última linha de defesa).
export const TITULO_MAXIMO = 70;
// 140 até 21/12/2026; o Theo pediu mais espaço no chat (o check é o da 0043).
export const NOTA_MAXIMO = 300;
export const TIPO_MAXIMO = 30;
export const CUPOM_MAXIMO = 24;
export const URL_MAXIMO = 2048;

// D-05: teto de cliques por indicação por dia — limita script de abuso e estouro de inteiro. O número é
// indicativo; nada de dinheiro depende dele. O mesmo teto do check `indicacao_cliques_total_faixa`.
export const CLIQUES_POR_DIA_NO_MAXIMO = 10000;

// D-01: os tipos de partida do formulário, nesta ordem (briefing §5).
export const TIPOS_DE_PARTIDA = ["Aquarela", "Cerâmica", "Café", "Ferramentas", "Fornecedores"] as const;

// D-10: as lojas conhecidas — EXATAMENTE os oito domínios do §5 do briefing (o protótipo tinha mais dois; o
// briefing vence em regra de dado). Casa o domínio e os subdomínios dele (`produto.mercadolivre.com.br`).
export const LOJAS_CONHECIDAS: readonly { dominio: string; nome: string }[] = [
  { dominio: "mercadolivre.com.br", nome: "Mercado Livre" },
  { dominio: "meli.la", nome: "Mercado Livre" },
  { dominio: "shopee.com.br", nome: "Shopee" },
  { dominio: "shope.ee", nome: "Shopee" },
  { dominio: "amazon.com.br", nome: "Amazon" },
  { dominio: "amzn.to", nome: "Amazon" },
  { dominio: "magazineluiza.com.br", nome: "Magalu" },
  { dominio: "magalu.com", nome: "Magalu" },
];

export type Loja = { nome: string; conhecida: boolean };

// O host do link, em minúsculas e sem `www.` — ou `null` se o texto não é um endereço.
function hostDoLink(url: string): string | null {
  let host: string;
  try {
    host = new URL(url.trim()).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host) return null;
  return host.replace(/^www\./, "");
}

// A loja pelo endereço: uma das quatro conhecidas (afiliado), ou o próprio domínio sem `www.`. Texto que não é
// endereço → `null`. "mercadolivre.com.br.golpe.example" NÃO é o Mercado Livre (casa só o fim do host, por ponto).
export function reconhecerLoja(url: string): Loja | null {
  const host = hostDoLink(url);
  if (host === null) return null;
  for (const { dominio, nome } of LOJAS_CONHECIDAS) {
    if (host === dominio || host.endsWith(`.${dominio}`)) return { nome, conhecida: true };
  }
  return { nome: host, conhecida: false };
}

// A dica embaixo do campo "Link" do formulário (protótipo, `detecta`).
export function dicaDaLoja(url: string): string {
  if (url.trim() === "") return "A loja é reconhecida pelo endereço.";
  const loja = reconhecerLoja(url);
  if (loja === null) return "";
  return loja.conhecida
    ? `Loja: ${loja.nome}. Marcamos como afiliado; desligue se não for.`
    : `Site: ${loja.nome}`;
}

// O `rel` do link da etiqueta (briefing §2): afiliado avisa o Google (`sponsored`) e não passa reputação.
export function relDoLink(afiliado: boolean): string {
  return afiliado ? "sponsored nofollow noopener" : "noopener";
}

// A chave do filtro "Todos" (o rótulo mora em `CONTEUDO_SITE.indicacoes.todos`).
export const FILTRO_TODOS = null;
export type FiltroDaPagina = string | null;

// Um grupo da página: `tipo: null` é "Mais usados" (as fixadas); senão, o grupo do tipo.
export type GrupoDaPagina = { tipo: string | null; indicacoes: IndicacaoPublica[] };

// Os tipos na ordem dos grupos: a da PRIMEIRA aparição de cada tipo na lista (que já vem na ordem da gestão, D-01).
function tiposNaOrdem(lista: readonly IndicacaoPublica[]): string[] {
  const tipos: string[] = [];
  for (const indicacao of lista) {
    if (!tipos.includes(indicacao.tipo)) tipos.push(indicacao.tipo);
  }
  return tipos;
}

// Os grupos da página para um filtro (briefing §2, D-01, D-11). A lista chega na ordem da gestão.
//   * "Todos" (`null`): "Mais usados" primeiro, com as fixadas (se houver); depois um grupo por tipo, só com as
//     NÃO fixadas — tipo cujas indicações são todas fixadas não tem grupo.
//   * Um tipo: um grupo só, com TODAS as daquele tipo (fixadas incluídas), na ordem. Tipo sem indicação → [].
export function gruposDaPagina(lista: readonly IndicacaoPublica[], filtro: FiltroDaPagina): GrupoDaPagina[] {
  if (filtro !== FILTRO_TODOS) {
    const doTipo = lista.filter((indicacao) => indicacao.tipo === filtro);
    return doTipo.length > 0 ? [{ tipo: filtro, indicacoes: doTipo }] : [];
  }
  const grupos: GrupoDaPagina[] = [];
  const fixadas = lista.filter((indicacao) => indicacao.fixada);
  if (fixadas.length > 0) grupos.push({ tipo: null, indicacoes: fixadas });
  for (const tipo of tiposNaOrdem(lista)) {
    const doTipo = lista.filter((indicacao) => indicacao.tipo === tipo && !indicacao.fixada);
    if (doTipo.length > 0) grupos.push({ tipo, indicacoes: doTipo });
  }
  return grupos;
}

// Os chips do filtro: "Todos" (`null`) e os tipos que têm indicação no ar, na ordem dos grupos. Lista vazia → [].
export function tiposDoFiltro(lista: readonly IndicacaoPublica[]): FiltroDaPagina[] {
  if (lista.length === 0) return [];
  return [FILTRO_TODOS, ...tiposNaOrdem(lista)];
}

// "Mesmo tipo" sem diferença de maiúscula nem de acento ("ceramica" = "Cerâmica").
function mesmoTipo(a: string, b: string): boolean {
  return a.localeCompare(b, "pt-BR", { sensitivity: "base" }) === 0;
}

// A lista do campo "Tipo" do formulário (D-01): os de partida, nesta ordem, e depois os já usados que não estão
// entre eles (sem repetir, comparando sem maiúscula/acento), em ordem alfabética.
export function tiposParaEscolher(usados: readonly string[]): string[] {
  const lista: string[] = [...TIPOS_DE_PARTIDA];
  const extras: string[] = [];
  for (const tipo of usados) {
    if (![...lista, ...extras].some((existente) => mesmoTipo(existente, tipo))) extras.push(tipo);
  }
  extras.sort((a, b) => a.localeCompare(b, "pt-BR"));
  return [...lista, ...extras];
}

// O tipo digitado (D-01): espaços repetidos viram um, sem espaço nas pontas; igual a um existente sem diferença
// de maiúscula/acento → a grafia existente (nunca dois grupos "Cerâmica" e "ceramica").
export function normalizarTipo(texto: string, existentes: readonly string[]): string {
  const limpo = texto.normalize("NFC").replace(/\s+/g, " ").trim();
  return existentes.find((existente) => mesmoTipo(existente, limpo)) ?? limpo;
}

// Subir/descer na lista da gestão (D-11): troca com a vizinha. Na ponta ou id ausente, a mesma ordem. Sempre uma
// cópia nova — a entrada não muda.
export function moverNaLista(ids: readonly string[], id: string, direcao: "subir" | "descer"): string[] {
  const copia = [...ids];
  const indice = copia.indexOf(id);
  if (indice === -1) return copia;
  const alvo = direcao === "subir" ? indice - 1 : indice + 1;
  if (alvo < 0 || alvo >= copia.length) return copia;
  [copia[indice], copia[alvo]] = [copia[alvo], copia[indice]];
  return copia;
}

// A inicial da etiqueta sem foto (o protótipo: `titulo.trim()[0] || "·"`), em maiúscula.
export function inicialDoNome(nome: string): string {
  const primeira = [...nome.trim()][0];
  return primeira ? primeira.toLocaleUpperCase("pt-BR") : "·";
}

// O uuid do arquivo da foto (o nome sem ".jpg") — o que vai na URL pública. `null` → `null`.
export function fotoIdDoCaminho(fotoCaminho: string | null): string | null {
  if (fotoCaminho === null) return null;
  return fotoCaminho.replace(/\.jpg$/, "");
}

// Os três números do topo da gestão (protótipo): no site, escondidas e cliques dos últimos 30 dias.
export function numerosDoTopo(linhas: readonly { mostrarNoSite: boolean; cliques30: number }[]): {
  noSite: number;
  escondidas: number;
  cliques30: number;
} {
  let noSite = 0;
  let cliques30 = 0;
  for (const linha of linhas) {
    if (linha.mostrarNoSite) noSite++;
    cliques30 += linha.cliques30;
  }
  return { noSite, escondidas: linhas.length - noSite, cliques30 };
}
