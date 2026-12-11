// Módulo puro do Estoque — o TIPO e o CÓDIGO do material (quick 261211-0fm, esmaltação — entrega 1,
// migração 0033). Nenhum import: nada aqui alcança React, Next, drizzle-orm, pg ou `@/db`. A união
// abaixo é REDECLARADA à mão, espelhando o enum `tipo_material` de `db/schema.ts`;
// `tests/unit/estoque-tipo-material.test.ts` compara as duas listas.
//
// Decisões do Theo (chat, 10–11/12/2026, `.planning/ideias/esmaltacao-e-catalogo.md`): argilas MA, LO,
// BE; esmaltes com a letra do acabamento (B brilhante, A acetinado, T transparente) e reagentes com R —
// B07, A25, T00, R40. O código da combinação argila + esmalte (MAB07) das próximas entregas nasce
// destes dois.

export type TipoMaterial = "argila" | "esmalte" | "reagente" | "insumo";

export const TIPOS_DE_MATERIAL: readonly TipoMaterial[] = ["argila", "esmalte", "reagente", "insumo"];

export const ROTULO_DO_TIPO: Readonly<Record<TipoMaterial, string>> = {
  argila: "Argila",
  esmalte: "Esmalte",
  reagente: "Reagente",
  insumo: "Insumo",
};

// No plural, para o título da seção do topo do seletor ("Esmaltes e reagentes").
export const ROTULO_DO_TIPO_NO_PLURAL: Readonly<Record<TipoMaterial, string>> = {
  argila: "Argilas",
  esmalte: "Esmaltes",
  reagente: "Reagentes",
  insumo: "Insumos",
};

// Verdadeiro para um texto que é um dos quatro tipos — a borda (formulário) usa antes de confiar.
export function ehTipoMaterial(valor: unknown): valor is TipoMaterial {
  return typeof valor === "string" && (TIPOS_DE_MATERIAL as readonly string[]).includes(valor);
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

// Os tipos que o seletor "Qual material?" mostra PRIMEIRO numa baixa da ordem: argila → as argilas;
// esmalte → os esmaltes e os reagentes (o reagente vai por cima do esmalte). "Outro material" (`null`)
// não prioriza nada.
export function tiposPreferidosDoMaterial(material: MaterialDaOrdem | null): readonly TipoMaterial[] {
  if (material === "argila") {
    return ["argila"];
  }
  if (material === "esmalte") {
    return ["esmalte", "reagente"];
  }
  return [];
}

// Separa a lista entre os itens dos tipos preferidos (na ordem dos tipos, e dentro de cada tipo na
// ordem de entrada) e o resto, na ordem de entrada. Sem tipo preferido, ou sem nenhum item desses
// tipos, `preferidos` é vazio e `resto` é a lista inteira — o comportamento de antes da 0033.
export function separarPorTipoPreferido<T extends { readonly tipoMaterial: TipoMaterial | null }>(
  itens: readonly T[],
  tipos: readonly TipoMaterial[],
): { preferidos: T[]; resto: T[] } {
  if (tipos.length === 0) {
    return { preferidos: [], resto: [...itens] };
  }
  const preferidos = tipos.flatMap((tipo) => itens.filter((item) => item.tipoMaterial === tipo));
  const resto = itens.filter((item) => item.tipoMaterial === null || !tipos.includes(item.tipoMaterial));
  return { preferidos, resto };
}

// "B07 · Verde lago" — o código antes do nome quando existe (a busca e os rótulos de acessibilidade).
export function nomeComCodigo(item: { readonly nome: string; readonly codigo: string | null }): string {
  return item.codigo ? `${item.codigo} · ${item.nome}` : item.nome;
}
