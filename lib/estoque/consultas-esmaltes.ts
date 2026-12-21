// A leitura da aba Esmaltes (quick 261221-mri). Parte da MESMA lista de saldos da requisição (`cache`) e acrescenta
// o que é só desta aba: o gasto de 90 dias e a última entrada. A soma é da função pura (`gastoPorItem`), nunca do
// SQL — o que conta como gasto está testado lá.
import { and, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@/db";
import { movimentacoesEstoque } from "@/db/schema";

import { listarSaldosDaRequisicao, type SaldoDoItem } from "./consultas";
import { DIAS_DO_GASTO, gastoPorItem, type SaidaDoEsmalte } from "./esmaltes";
import { inicioDoPeriodo } from "./historico";

export type EsmalteDaAba = SaldoDoItem & {
  gastouMilesimos: number;
  // O instante (ISO) da última entrada que não é estorno nem foi estornada; nulo = nenhuma (D-10).
  ultimaEntradaEm: string | null;
};

// Quem entra (D-07): os materiais ATIVOS da categoria de compra Esmalte, na unidade do cadastro. `hoje` é
// "AAAA-MM-DD" de `hojeEmBrasilia`.
export async function listarEsmaltes({ hoje }: { hoje: string }): Promise<EsmalteDaAba[]> {
  const esmaltes = (await listarSaldosDaRequisicao()).filter(
    (saldo) => saldo.ativo && saldo.categoriaDeMaterial === "esmalte",
  );
  if (esmaltes.length === 0) return [];

  const ids = esmaltes.map((esmalte) => esmalte.id);
  const [saidas, ultimasEntradas] = await Promise.all([
    saidasDosItens(ids, inicioDoPeriodo(hoje, DIAS_DO_GASTO)),
    ultimaEntradaPorItem(ids),
  ]);
  const gasto = gastoPorItem(saidas);
  return esmaltes.map((esmalte) => ({
    ...esmalte,
    gastouMilesimos: gasto.get(esmalte.id) ?? 0,
    ultimaEntradaEm: ultimasEntradas.get(esmalte.id) ?? null,
  }));
}

// O molde é `saidasParaOndeFoi` (consultas.ts): o corte é a meia-noite de Brasília do dia `desde`, convertida no
// próprio Postgres, e a marca `estornada` vem da junção com o estorno.
async function saidasDosItens(ids: string[], desde: string): Promise<SaidaDoEsmalte[]> {
  const estorno = alias(movimentacoesEstoque, "estorno_da_saida");
  const linhas = await db
    .select({
      itemId: movimentacoesEstoque.itemId,
      origem: movimentacoesEstoque.origem,
      tipo: movimentacoesEstoque.tipo,
      destino: movimentacoesEstoque.destino,
      area: movimentacoesEstoque.area,
      valorCentavos: movimentacoesEstoque.valorCentavos,
      quantidadeMilesimos: movimentacoesEstoque.quantidadeMilesimos,
      estornoDeId: movimentacoesEstoque.estornoDeId,
      estornoId: estorno.id,
    })
    .from(movimentacoesEstoque)
    .leftJoin(estorno, eq(estorno.estornoDeId, movimentacoesEstoque.id))
    .where(
      and(
        inArray(movimentacoesEstoque.itemId, ids),
        eq(movimentacoesEstoque.tipo, "saida"),
        sql`${movimentacoesEstoque.criadoEm} >= (${desde}::date)::timestamp at time zone 'America/Sao_Paulo'`,
      ),
    );
  return linhas.map(({ estornoDeId, estornoId, ...linha }) => ({
    ...linha,
    ehEstorno: estornoDeId !== null,
    estornada: estornoId !== null,
  }));
}

async function ultimaEntradaPorItem(ids: string[]): Promise<Map<string, string>> {
  const estorno = alias(movimentacoesEstoque, "estorno_da_entrada");
  const linhas = await db
    .select({ itemId: movimentacoesEstoque.itemId, ultima: max(movimentacoesEstoque.criadoEm) })
    .from(movimentacoesEstoque)
    .leftJoin(estorno, eq(estorno.estornoDeId, movimentacoesEstoque.id))
    .where(
      and(
        inArray(movimentacoesEstoque.itemId, ids),
        eq(movimentacoesEstoque.tipo, "entrada"),
        isNull(movimentacoesEstoque.estornoDeId),
        isNull(estorno.id),
      ),
    )
    .groupBy(movimentacoesEstoque.itemId);
  return new Map(linhas.flatMap(({ itemId, ultima }) => (ultima ? [[itemId, ultima.toISOString()] as const] : [])));
}
