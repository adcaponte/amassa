// As regras da aba ESMALTES do Estoque (quick 261221-mri; `Claude outputs/esmaltes/BRIEFING.md` §2 e §3). Módulo
// puro: não importa React, Next nem o banco e não lê o relógio — testado em `tests/unit/estoque-esmaltes.test.ts`.
// Quantidades em milésimos inteiros, sempre na unidade do cadastro: nada aqui converte g em kg.
//
// "GASTOU EM 90 DIAS" (D-08): a soma, em valor absoluto, das linhas do livro dos últimos 90 dias (hoje incluído,
// dias de Brasília) que são saída de verdade — a MESMA regra do "Para onde foi" (`contaComoConsumo`).
//   Conta:     saída manual com destino (uso do ateliê, aula, cafeteria, encomenda, uso livre, perda ou quebra — o
//              material saiu e precisa ser reposto) e saída de venda.
//   Não conta: ajuste (contagem e correção de saldo), linha que é estorno, saída que foi estornada (venda
//              cancelada) e o cancelamento de uma compra.
import { casaComBusca } from "@/lib/busca/casa-com-busca";
import { compararItens } from "@/lib/combinacoes/regras";

import { contaComoConsumo, type SaidaParaOndeFoi } from "./historico";
import { situacaoDoSaldo } from "./saldo";

export const DIAS_DO_GASTO = 90;

// Os tipos, na ordem da tela (D-12). A letra é a primeira do código; "Outros" são os códigos de outra letra.
export type TipoDeEsmalte = "reagente" | "acetinado" | "brilhante" | "transparente" | "corante" | "outros" | "sem_codigo";

export type DescricaoDoTipo = { valor: TipoDeEsmalte; rotulo: string; letra: string | null };

export const TIPOS_DE_ESMALTE: readonly DescricaoDoTipo[] = [
  { valor: "reagente", rotulo: "Reagentes", letra: "R" },
  { valor: "acetinado", rotulo: "Acetinados", letra: "A" },
  { valor: "brilhante", rotulo: "Brilhantes", letra: "B" },
  { valor: "transparente", rotulo: "Transparente", letra: "T" },
  // Pedido do Theo no chat, 21/12/2026: C de Corante tem grupo e chip próprios.
  { valor: "corante", rotulo: "Corantes", letra: "C" },
  { valor: "outros", rotulo: "Outros", letra: null },
  { valor: "sem_codigo", rotulo: "Sem código", letra: null },
];

export type SituacaoDoEsmalte = "sem_estoque" | "acabando" | "ok";

// O que as regras precisam de cada material — a forma, não o `SaldoDoItem` da consulta (aquele módulo alcança o
// banco).
export type EsmalteParaLista = {
  id: string;
  nome: string;
  codigo: string | null;
  saldoMilesimos: number;
  estoqueMinimoMilesimos: number;
};

type SaldoEMinimo = Pick<EsmalteParaLista, "saldoMilesimos" | "estoqueMinimoMilesimos">;

export function tipoDoEsmalte(codigo: string | null): TipoDeEsmalte {
  const letra = codigo?.trim().charAt(0).toUpperCase() ?? "";
  if (letra === "") return "sem_codigo";
  return TIPOS_DE_ESMALTE.find((tipo) => tipo.letra === letra)?.valor ?? "outros";
}

// Saldo zero ou negativo → sem estoque. Senão, a regra de hoje do Estoque: acabando = mínimo maior que zero e saldo
// menor OU IGUAL a ele (o briefing; o protótipo usa "menor que"). Sem mínimo, nunca "acabando".
export function situacaoDoEsmalte({ saldoMilesimos, estoqueMinimoMilesimos }: SaldoEMinimo): SituacaoDoEsmalte {
  if (saldoMilesimos <= 0) return "sem_estoque";
  return situacaoDoSaldo({ saldo: saldoMilesimos, minimo: estoqueMinimoMilesimos }) === "acabando"
    ? "acabando"
    : "ok";
}

// A barrinha: cheia no dobro do mínimo. `null` = sem mínimo, sem barra (não há o dobro de nada).
export function percentualDaBarra({ saldoMilesimos, estoqueMinimoMilesimos }: SaldoEMinimo): number | null {
  if (estoqueMinimoMilesimos <= 0) return null;
  const percentual = (saldoMilesimos * 100) / (2 * estoqueMinimoMilesimos);
  return Math.min(100, Math.max(0, percentual));
}

// Uma linha do livro para o gasto: a do "Para onde foi" mais o item e a quantidade.
export type SaidaDoEsmalte = SaidaParaOndeFoi & { itemId: string; quantidadeMilesimos: number };

// O gasto de cada item. Quem não gastou nada não entra no mapa.
export function gastoPorItem(saidas: readonly SaidaDoEsmalte[]): Map<string, number> {
  const gasto = new Map<string, number>();
  for (const saida of saidas) {
    if (!contaComoConsumo(saida)) continue;
    gasto.set(saida.itemId, (gasto.get(saida.itemId) ?? 0) + Math.abs(saida.quantidadeMilesimos));
  }
  return gasto;
}

// "Dá para mais ou menos N dias" (D-09): o saldo pelo gasto médio por dia. Só com gasto E saldo — sem um deles não
// há estimativa. Sempre sobre 90 dias, mesmo num material cadastrado há menos tempo.
export function diasQueRestam(saldoMilesimos: number, gastouMilesimos: number): number | null {
  if (saldoMilesimos <= 0 || gastouMilesimos <= 0) return null;
  return Math.round((saldoMilesimos * DIAS_DO_GASTO) / gastouMilesimos);
}

export function textoDosDias(dias: number): string {
  if (dias < 1) return "menos de 1 dia";
  return dias === 1 ? "1 dia" : `${new Intl.NumberFormat("pt-BR").format(dias)} dias`;
}

// Os filtros da aba (D-13): situação, tipo e busca se somam. `null` = sem aquele filtro.
export type FiltroDosEsmaltes = {
  situacao: Exclude<SituacaoDoEsmalte, "ok"> | null;
  tipo: TipoDeEsmalte | null;
  busca: string;
};

export const SEM_FILTRO: FiltroDosEsmaltes = { situacao: null, tipo: null, busca: "" };

// A busca é a comum do sistema: por palavras, sem acento e sem caixa, no nome e no código.
export function filtrarEsmaltes<T extends EsmalteParaLista>(lista: readonly T[], filtro: FiltroDosEsmaltes): T[] {
  return lista.filter(
    (esmalte) =>
      (filtro.situacao === null || situacaoDoEsmalte(esmalte) === filtro.situacao) &&
      (filtro.tipo === null || tipoDoEsmalte(esmalte.codigo) === filtro.tipo) &&
      casaComBusca(`${esmalte.codigo ?? ""} ${esmalte.nome}`, filtro.busca),
  );
}

// Os três números do topo — sempre sobre a lista inteira, sem os filtros. Quem está sem estoque não conta também
// em "Acabando".
export function contarEsmaltes(lista: readonly EsmalteParaLista[]): {
  todos: number;
  acabando: number;
  semEstoque: number;
} {
  const situacoes = lista.map(situacaoDoEsmalte);
  return {
    todos: lista.length,
    acabando: situacoes.filter((situacao) => situacao === "acabando").length,
    semEstoque: situacoes.filter((situacao) => situacao === "sem_estoque").length,
  };
}

// Os tipos que existem na lista, na ordem da tela — os chips.
export function tiposPresentes(lista: readonly EsmalteParaLista[]): DescricaoDoTipo[] {
  const presentes = new Set(lista.map((esmalte) => tipoDoEsmalte(esmalte.codigo)));
  return TIPOS_DE_ESMALTE.filter((tipo) => presentes.has(tipo.valor));
}

export type GrupoDeEsmaltes<T> = { tipo: TipoDeEsmalte; rotulo: string; itens: T[] };

// Os grupos, na ordem dos tipos; dentro de cada um, pelo código e depois pelo nome — a mesma ordem do Plano de
// esmaltação (`compararItens`). Grupo vazio não aparece.
export function agruparEsmaltes<T extends EsmalteParaLista>(lista: readonly T[]): GrupoDeEsmaltes<T>[] {
  return tiposPresentes(lista).map(({ valor, rotulo }) => ({
    tipo: valor,
    rotulo,
    itens: lista.filter((esmalte) => tipoDoEsmalte(esmalte.codigo) === valor).sort(compararItens),
  }));
}
