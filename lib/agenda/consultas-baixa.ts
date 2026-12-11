// Leituras da Agenda — o REALIZADO dos eventos baixados (quick 261211-jgz, D-07, D-09; DP-10, DP-11): a receita das
// vendas ligadas ao evento, a taxa do cartão delas, o que ainda está em "A receber", o material que saiu do Estoque e
// as contas a pagar que a baixa lançou. A conta (previsto × realizado, resultado do mês) é do módulo puro
// `lib/agenda/baixa-do-evento.ts` — a MESMA na folha do evento e na aba Números.
// Sem diretiva: leituras chamadas só por Server Components, depois de `exigirUsuario()` (ver o comentário de topo do
// índice `consultas.ts`). Uma consulta por fonte, todas por `inArray` — nunca uma por evento.

import { and, asc, eq, gte, inArray, isNotNull, isNull, lte } from "drizzle-orm";

import { db } from "@/db";
import {
  despesasDoEvento,
  documentoLinhas,
  documentos,
  eventos,
  inscricoes,
  itensCatalogo,
  movimentacoesEstoque,
  parcelas,
} from "@/db/schema";
import { taxaEmCentavos } from "@/lib/financeiro/taxa";

import {
  custosDoRealizado,
  parteDosDuraveisCentavos,
  tipoDoResultado,
  type EventoDoMes,
  type RealizadoDoEvento,
} from "./baixa-do-evento";

export type MaterialBaixadoDoEvento = {
  nome: string;
  quantidadeMilesimos: number;
  unidade: string;
  valorCentavos: number;
};

export type ContaDoEvento = {
  documentoId: string;
  numero: number;
  descricao: string;
  valorCentavos: number;
  cancelada: boolean;
  // Todas as parcelas com `pago_em`.
  paga: boolean;
};

export type ResultadoLidoDoEvento = {
  realizado: RealizadoDoEvento;
  materiais: MaterialBaixadoDoEvento[];
  contas: ContaDoEvento[];
};

function somarNoMapa(mapa: Map<string, number>, chave: string, valor: number): void {
  mapa.set(chave, (mapa.get(chave) ?? 0) + valor);
}

// O realizado de cada evento (DP-10). Eventos sem baixa entram com `pessoas` 0 (quem chama só pede os baixados).
export async function resultadosDosEventos(ids: readonly string[]): Promise<Map<string, ResultadoLidoDoEvento>> {
  const resultado = new Map<string, ResultadoLidoDoEvento>();
  const unicos = [...new Set(ids)];
  if (unicos.length === 0) {
    return resultado;
  }

  const [dosEventos, vendasDasInscricoes, aReceber, saidas, contas] = await Promise.all([
    db
      .select({
        id: eventos.id,
        pessoas: eventos.pessoasVieram,
        copia: eventos.copiaDaFicha,
        documentoId: eventos.documentoId,
      })
      .from(eventos)
      .where(inArray(eventos.id, unicos)),
    db
      .selectDistinct({ eventoId: inscricoes.eventoId, documentoId: inscricoes.documentoId })
      .from(inscricoes)
      .where(and(inArray(inscricoes.eventoId, unicos), isNotNull(inscricoes.documentoId))),
    // "Ainda em A receber": cobradas, sem venda, não dispensadas — nota à parte, fora da receita.
    db
      .select({ eventoId: inscricoes.eventoId, valorCentavos: inscricoes.valorCentavos })
      .from(inscricoes)
      .where(
        and(
          inArray(inscricoes.eventoId, unicos),
          eq(inscricoes.cobrar, true),
          isNull(inscricoes.documentoId),
          isNull(inscricoes.dispensadaEm),
        ),
      ),
    db
      .select({
        eventoId: movimentacoesEstoque.eventoId,
        nome: itensCatalogo.nome,
        unidade: itensCatalogo.unidade,
        quantidadeMilesimos: movimentacoesEstoque.quantidadeMilesimos,
        valorCentavos: movimentacoesEstoque.valorCentavos,
      })
      .from(movimentacoesEstoque)
      .innerJoin(itensCatalogo, eq(itensCatalogo.id, movimentacoesEstoque.itemId))
      .where(inArray(movimentacoesEstoque.eventoId, unicos))
      .orderBy(asc(movimentacoesEstoque.numero)),
    db
      .select({
        eventoId: despesasDoEvento.eventoId,
        documentoId: documentos.id,
        numero: documentos.numero,
        canceladoEm: documentos.canceladoEm,
        descricao: documentoLinhas.descricao,
      })
      .from(despesasDoEvento)
      .innerJoin(documentos, eq(documentos.id, despesasDoEvento.documentoId))
      .leftJoin(documentoLinhas, and(eq(documentoLinhas.documentoId, documentos.id), eq(documentoLinhas.ordem, 0)))
      .where(inArray(despesasDoEvento.eventoId, unicos))
      .orderBy(asc(documentos.numero)),
  ]);

  // As vendas de cada evento: as das inscrições ∪ a do contratado, cada uma UMA vez.
  const vendasPorEvento = new Map<string, Set<string>>();
  for (const evento of dosEventos) {
    vendasPorEvento.set(evento.id, new Set(evento.documentoId ? [evento.documentoId] : []));
  }
  for (const linha of vendasDasInscricoes) {
    if (linha.documentoId) {
      vendasPorEvento.get(linha.eventoId)?.add(linha.documentoId);
    }
  }
  const idsDasVendas = [...new Set([...vendasPorEvento.values()].flatMap((conjunto) => [...conjunto]))];
  const idsDasContas = contas.map((conta) => conta.documentoId);
  const [parcelasDasVendas, parcelasDasContas] = await Promise.all([
    idsDasVendas.length === 0
      ? Promise.resolve([])
      : db
          .select({
            documentoId: parcelas.documentoId,
            valorCentavos: parcelas.valorCentavos,
            taxaPontosBase: parcelas.taxaPontosBase,
          })
          .from(parcelas)
          .innerJoin(documentos, eq(documentos.id, parcelas.documentoId))
          .where(and(inArray(parcelas.documentoId, idsDasVendas), isNull(documentos.canceladoEm))),
    idsDasContas.length === 0
      ? Promise.resolve([])
      : db
          .select({ documentoId: parcelas.documentoId, valorCentavos: parcelas.valorCentavos, pagoEm: parcelas.pagoEm })
          .from(parcelas)
          .where(inArray(parcelas.documentoId, idsDasContas)),
  ]);

  const receitaPorVenda = new Map<string, number>();
  const taxaPorVenda = new Map<string, number>();
  for (const parcela of parcelasDasVendas) {
    somarNoMapa(receitaPorVenda, parcela.documentoId, parcela.valorCentavos);
    if (parcela.taxaPontosBase !== null) {
      somarNoMapa(taxaPorVenda, parcela.documentoId, taxaEmCentavos(parcela.valorCentavos, parcela.taxaPontosBase));
    }
  }
  const valorPorConta = new Map<string, number>();
  const contaPaga = new Map<string, boolean>();
  for (const parcela of parcelasDasContas) {
    somarNoMapa(valorPorConta, parcela.documentoId, parcela.valorCentavos);
    contaPaga.set(parcela.documentoId, (contaPaga.get(parcela.documentoId) ?? true) && parcela.pagoEm !== null);
  }
  const aReceberPorEvento = new Map<string, number>();
  for (const linha of aReceber) {
    somarNoMapa(aReceberPorEvento, linha.eventoId, linha.valorCentavos ?? 0);
  }

  for (const evento of dosEventos) {
    const pessoas = evento.pessoas ?? 0;
    const vendas = [...(vendasPorEvento.get(evento.id) ?? [])];
    const materiais = saidas
      .filter((saida) => saida.eventoId === evento.id)
      .map((saida) => ({
        nome: saida.nome,
        unidade: saida.unidade ?? "un",
        quantidadeMilesimos: Math.abs(saida.quantidadeMilesimos),
        valorCentavos: Math.abs(saida.valorCentavos),
      }));
    const contasDoEvento = contas
      .filter((conta) => conta.eventoId === evento.id)
      .map((conta) => ({
        documentoId: conta.documentoId,
        numero: conta.numero,
        descricao: conta.descricao ?? "",
        valorCentavos: valorPorConta.get(conta.documentoId) ?? 0,
        cancelada: conta.canceladoEm !== null,
        paga: contaPaga.get(conta.documentoId) ?? false,
      }));
    resultado.set(evento.id, {
      realizado: {
        pessoas,
        receitaCentavos: vendas.reduce((total, venda) => total + (receitaPorVenda.get(venda) ?? 0), 0),
        aReceberCentavos: aReceberPorEvento.get(evento.id) ?? 0,
        taxaCentavos: vendas.reduce((total, venda) => total + (taxaPorVenda.get(venda) ?? 0), 0),
        materialBaixadoCentavos: materiais.reduce((total, material) => total + material.valorCentavos, 0),
        parteDosDuraveisCentavos: parteDosDuraveisCentavos(evento.copia, pessoas),
        despesasCentavos: contasDoEvento
          .filter((conta) => !conta.cancelada)
          .reduce((total, conta) => total + conta.valorCentavos, 0),
        contasCanceladas: contasDoEvento.filter((conta) => conta.cancelada).length,
      },
      materiais,
      contas: contasDoEvento,
    });
  }
  return resultado;
}

// D-09, DP-11: os eventos do dia 1 do mês até hoje, com baixa e não cancelados, prontos para
// `resultadoPorTipoDoMes`. `mes` = "AAAA-MM".
export async function eventosComBaixaDoMes(mes: string, hoje: string): Promise<EventoDoMes[]> {
  const baixados = await db
    .select({ id: eventos.id, tipo: eventos.tipo, copia: eventos.copiaDaFicha })
    .from(eventos)
    .where(
      and(
        gte(eventos.data, `${mes}-01`),
        lte(eventos.data, hoje),
        isNotNull(eventos.baixaEm),
        isNull(eventos.canceladoEm),
      ),
    );
  const resultados = await resultadosDosEventos(baixados.map((evento) => evento.id));
  return baixados.flatMap((evento) => {
    const lido = resultados.get(evento.id);
    if (!lido) {
      return [];
    }
    return [
      {
        tipo: tipoDoResultado(evento.tipo, evento.copia),
        pessoas: lido.realizado.pessoas,
        receitaCentavos: lido.realizado.receitaCentavos,
        custosCentavos: custosDoRealizado(lido.realizado),
      },
    ];
  });
}
