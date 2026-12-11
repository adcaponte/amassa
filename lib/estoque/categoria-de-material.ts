// Módulo puro do Estoque — a CATEGORIA DE MATERIAL e o CÓDIGO do material. Nenhum import: nada aqui
// alcança React, Next, drizzle-orm, pg ou `@/db`.
//
// História: a quick 261211-0fm (esmaltação — entrega 1) criou um "Tipo" à parte (argila, esmalte,
// reagente, insumo). O Theo (chat, 11/12/2026) trocou o tipo por CATEGORIAS de compra — "Argila",
// "Esmalte" e "Insumo", área Peças, no mesmo seletor de categoria (migração 0036, quick 261211-cj7);
// reagente é esmalte. As três são achadas pela `chave_do_sistema` da categoria de compra do item, nunca
// pelo nome (o dono pode renomear). A lista abaixo é REDECLARADA à mão, espelhando o `check
// categorias_chave_do_sistema_valida` da 0036; `tests/unit/estoque-categoria-de-material.test.ts` a
// confere contra o `db/schema.ts`. Desde a 0039 (quick 261211-jgz) o check tem também `custos_evento`
// ("Custos de eventos", custo · espaço — as contas da baixa de um evento): NÃO é categoria de material e
// não entra aqui; a chave mora em `lib/agenda/baixa-do-evento.ts` (`CHAVE_CUSTOS_DE_EVENTOS`).
//
// Códigos (Theo, chat, 10–11/12/2026, `.planning/ideias/esmaltacao-e-catalogo.md`): argilas MA, LO, BE;
// esmaltes com a letra do acabamento (B brilhante, A acetinado, T transparente) e reagentes com R — B07,
// A25, T00, R40. O código da combinação argila + esmalte (MAB07) nasce destes dois.

export type CategoriaDeMaterial = "argila" | "esmalte" | "insumo_pecas";

export const CATEGORIAS_DE_MATERIAL: readonly CategoriaDeMaterial[] = ["argila", "esmalte", "insumo_pecas"];

// No plural, para o título da seção do topo do seletor ("Argilas", "Esmaltes").
export const ROTULO_DA_CATEGORIA_NO_PLURAL: Readonly<Record<CategoriaDeMaterial, string>> = {
  argila: "Argilas",
  esmalte: "Esmaltes",
  insumo_pecas: "Insumos",
};

// A chave da categoria de compra (texto qualquer do banco — também pode ser `diferenca` ou nula) como
// categoria de material, ou `null` quando não é uma das três.
export function categoriaDeMaterialDaChave(chave: string | null | undefined): CategoriaDeMaterial | null {
  return typeof chave === "string" && (CATEGORIAS_DE_MATERIAL as readonly string[]).includes(chave)
    ? (chave as CategoriaDeMaterial)
    : null;
}

// O código tem de 1 a 6 letras sem acento ou dígitos — o MESMO `check itens_catalogo_codigo_formato`
// da 0033 (`^[A-Z0-9]{1,6}$`), depois de `normalizarCodigo`.
export const LIMITE_DO_CODIGO = 6;
const FORMA_DO_CODIGO = /^[A-Z0-9]{1,6}$/;

// Como o código é gravado: sem espaço (nas pontas e no meio — "b 07" é B07) e em maiúsculas.
export function normalizarCodigo(texto: string): string {
  return texto.normalize("NFC").replace(/\s+/g, "").toUpperCase();
}

// Verdadeiro se o código JÁ NORMALIZADO cabe na forma do banco.
export function codigoValido(codigo: string): boolean {
  return FORMA_DO_CODIGO.test(codigo);
}

// Qual material do previsto da ordem a baixa cobre (o enum `material_da_ordem`) — redeclarado.
type MaterialDaOrdem = "argila" | "esmalte";

// As categorias que o seletor "Qual material?" mostra PRIMEIRO numa baixa da ordem: argila → Argila;
// esmalte → Esmalte. "Outro material" (`null`) não prioriza nada.
// Listas fixas (a mesma referência a cada chamada — quem a usa num `useMemo` não recalcula à toa).
const SO_ARGILA: readonly CategoriaDeMaterial[] = ["argila"];
const SO_ESMALTE: readonly CategoriaDeMaterial[] = ["esmalte"];
const NENHUMA: readonly CategoriaDeMaterial[] = [];

export function categoriasPreferidasDoMaterial(material: MaterialDaOrdem | null): readonly CategoriaDeMaterial[] {
  if (material === "argila") {
    return SO_ARGILA;
  }
  if (material === "esmalte") {
    return SO_ESMALTE;
  }
  return NENHUMA;
}

// Separa a lista entre os itens das categorias preferidas (na ordem das categorias, e dentro de cada uma
// na ordem de entrada) e o resto, na ordem de entrada. Sem categoria preferida, ou sem nenhum item delas,
// `preferidos` é vazio e `resto` é a lista inteira.
export function separarPorCategoriaPreferida<
  T extends { readonly categoriaDeMaterial: CategoriaDeMaterial | null },
>(itens: readonly T[], categorias: readonly CategoriaDeMaterial[]): { preferidos: T[]; resto: T[] } {
  if (categorias.length === 0) {
    return { preferidos: [], resto: [...itens] };
  }
  const preferidos = categorias.flatMap((categoria) =>
    itens.filter((item) => item.categoriaDeMaterial === categoria),
  );
  const resto = itens.filter(
    (item) => item.categoriaDeMaterial === null || !categorias.includes(item.categoriaDeMaterial),
  );
  return { preferidos, resto };
}

// "B07 · Verde lago" — o código antes do nome quando existe (a busca e os rótulos de acessibilidade).
export function nomeComCodigo(item: { readonly nome: string; readonly codigo: string | null }): string {
  return item.codigo ? `${item.codigo} · ${item.nome}` : item.nome;
}
