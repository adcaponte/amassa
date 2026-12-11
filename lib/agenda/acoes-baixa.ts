"use server";

// Ações da Agenda — "Aconteceu: dar baixa" (quick 261211-jgz, entrega 3 de 4; decisões do Theo no chat de
// 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md`, D-01..D-06). Depois que a data de um evento lançado
// pela ficha (ou de um evento contratado) chega: quantas pessoas vieram, o material que sai do Estoque e os outros
// custos como contas a pagar no Financeiro — NUMA transação e uma vez só.

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { categorias, despesasDoEvento, eventos } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { codigoDoErroPostgres } from "@/lib/erro/postgres";
import { obterConfiguracaoFinanceira } from "@/lib/financeiro/consultas";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { gravarDespesa } from "@/lib/financeiro/gravacao";
import { conferirParcelas } from "@/lib/financeiro/parcelas";
import { rotaDeGestao } from "@/lib/rotas/gestao";

import { CHAVE_CUSTOS_DE_EVENTOS, descricaoDaContaDoEvento, motivoSemBaixa } from "./baixa-do-evento";
import { chaveDoEnvio, umaVezPorEnvio } from "./envios";
import { esquemaDarBaixa, errosDaFichaPorCampo } from "./esquemas-fichas";
import { baixarMaterialDoEvento, RecusaDaAgenda, travarEvento } from "./gravacao";
import {
  FRASE_BAIXA_ANTES_DA_DATA,
  FRASE_BAIXA_EVENTO_CANCELADO,
  FRASE_BAIXA_EVENTO_SUMIU,
  FRASE_BAIXA_JA_FEITA,
  FRASE_BAIXA_NAO_ACEITA,
  FRASE_CATEGORIA_CUSTOS_DE_EVENTOS_AUSENTE,
  FRASE_FALHA_AO_DAR_BAIXA,
} from "./textos-fichas";

import { primeiraMensagemDeErro, type ResultadoDoLancamento } from "./acoes-comum";
import { revalidarTelasDaAgenda } from "./acoes-servidor";

export type BaixaFeita = {
  movimentos: number;
  contas: { numero: number; valorCentavos: number }[];
};

// O teto da descrição de uma linha de documento (check `documento_linhas_descricao_comprimento`).
const LIMITE_DA_DESCRICAO_DA_LINHA = 160;

// A frase de cada motivo de recusa decidido sob a trava (`motivoSemBaixa`, módulo puro).
const FRASE_DO_MOTIVO = {
  nao_aceita: FRASE_BAIXA_NAO_ACEITA,
  cancelado: FRASE_BAIXA_EVENTO_CANCELADO,
  ja_baixado: FRASE_BAIXA_JA_FEITA,
  data_nao_chegou: FRASE_BAIXA_ANTES_DA_DATA,
} as const;

// O nome da restrição do Postgres (embrulhada pelo Drizzle em `cause`, como o SQLSTATE).
function restricaoDoErro(erro: unknown): string | undefined {
  if (typeof erro !== "object" || erro === null) {
    return undefined;
  }
  const alvo = "cause" in erro && typeof erro.cause === "object" && erro.cause !== null ? erro.cause : erro;
  return "constraint" in alvo && typeof alvo.constraint === "string" ? alvo.constraint : undefined;
}

// "Aconteceu: dar baixa" (D-03..D-05; DP-01, DP-06, DP-12). `exigirUsuario()` é a PRIMEIRA instrução (T-jgz-01). Do
// navegador chegam o evento, as pessoas, os itens com quantidade e os custos com valor (Zod, T-jgz-02); destino,
// área, categoria, datas, vencimento e forma são decididos AQUI. FORA da transação: hoje, a configuração financeira e
// a categoria pela chave `custos_evento` (desativada pelo dono, usa assim mesmo — é do sistema). NA transação: EVENTO
// travado → recusas (sumiu, tipo, cancelado, já baixado, data depois de hoje) → `update … where baixa_em is null`
// (nenhuma linha = já teve baixa, T-jgz-03) → ITENS travados e uma saída por material → uma conta a pagar por custo
// (`gravarDespesa` modo outra, parcela única vencendo hoje, Pix, em aberto) ligada em `despesas_do_evento`.
// Sem desfazer (DP-07): a folha diz isso antes de confirmar.
export async function darBaixaNoEvento(entradaBruta: unknown): Promise<ResultadoDoLancamento<BaixaFeita>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaDarBaixa.safeParse(entradaBruta);
  if (!resultado.success) {
    return {
      ok: false,
      erro: primeiraMensagemDeErro(resultado),
      campos: errosDaFichaPorCampo(resultado.error.issues),
    };
  }
  const dados = resultado.data;
  // A resposta perdida no celular devolve o MESMO resultado; outra aba (outra chave) cai na recusa "já teve baixa".
  return umaVezPorEnvio(chaveDoEnvio(usuario.id, "darBaixaNoEvento", entradaBruta, dados), async (): Promise<
    ResultadoDoLancamento<BaixaFeita>
  > => {
    let feita: BaixaFeita;
    try {
      const hoje = hojeEmBrasilia(new Date());
      const configuracao = await obterConfiguracaoFinanceira();
      let categoriaId: string | null = null;
      if (dados.custos.length > 0) {
        const [categoria] = await db
          .select({ id: categorias.id })
          .from(categorias)
          .where(eq(categorias.chaveDoSistema, CHAVE_CUSTOS_DE_EVENTOS))
          .limit(1);
        if (!categoria) {
          return { ok: false, erro: FRASE_CATEGORIA_CUSTOS_DE_EVENTOS_AUSENTE };
        }
        categoriaId = categoria.id;
      }

      feita = await db.transaction(async (tx) => {
        const evento = await travarEvento(tx, dados.eventoId);
        if (!evento) {
          throw new RecusaDaAgenda(FRASE_BAIXA_EVENTO_SUMIU);
        }
        const motivo = motivoSemBaixa(
          {
            tipo: evento.tipo,
            data: evento.data,
            fichaEventoId: evento.fichaEventoId,
            cancelado: evento.cancelado,
            baixaFeita: evento.baixaEm !== null,
          },
          hoje,
        );
        if (motivo !== null) {
          throw new RecusaDaAgenda(FRASE_DO_MOTIVO[motivo]);
        }
        const baixados = await tx
          .update(eventos)
          .set({ baixaEm: new Date(), baixaPor: usuario.id, pessoasVieram: dados.pessoas, atualizadoEm: new Date() })
          .where(and(eq(eventos.id, evento.id), isNull(eventos.baixaEm)))
          .returning({ id: eventos.id });
        if (baixados.length === 0) {
          throw new RecusaDaAgenda(FRASE_BAIXA_JA_FEITA);
        }

        const titulo = evento.titulo ?? "Evento";
        const movimentos = await baixarMaterialDoEvento(
          tx,
          { id: evento.id, data: evento.data, titulo },
          dados.materiais,
          usuario.id,
        );

        const contas: BaixaFeita["contas"] = [];
        for (const custo of dados.custos) {
          // DP-06: uma parcela, vencendo HOJE (vencimento no passado nasceria "vencida"), Pix, em aberto — o "Paguei"
          // do Caixa registra forma e dia reais. A data do documento é a do evento (o Mês mostra no mês do evento).
          const parcelas = [{ vencimento: hoje, valorCentavos: custo.valorCentavos, forma: "pix" as const, pago: false }];
          const conferencia = conferirParcelas({
            totalCentavos: custo.valorCentavos,
            parcelas,
            hoje,
            dataSaldoInicial: configuracao.dataSaldoInicial,
          });
          if (!conferencia.ok) {
            throw new RecusaDaAgenda(conferencia.erro);
          }
          const conta = await gravarDespesa(
            tx,
            {
              modo: "outra",
              data: evento.data,
              pessoaNome: null,
              fornecedorId: null,
              linhas: [
                {
                  itemId: null,
                  descricao: descricaoDaContaDoEvento(custo.descricao, titulo, evento.data, LIMITE_DA_DESCRICAO_DA_LINHA),
                  categoriaId: categoriaId!,
                  quantidadeEstoque: null,
                  valorCentavos: custo.valorCentavos,
                },
              ],
              parcelas,
            },
            { registradoPor: usuario.id },
          );
          await tx.insert(despesasDoEvento).values({ documentoId: conta.id, eventoId: evento.id });
          contas.push({ numero: conta.numero, valorCentavos: custo.valorCentavos });
        }
        return { movimentos, contas };
      });
    } catch (erro) {
      if (erro instanceof RecusaDaAgenda) {
        return { ok: false, erro: erro.frase };
      }
      const codigo = codigoDoErroPostgres(erro);
      const restricao = restricaoDoErro(erro);
      if (codigo === "23514" && restricao === "eventos_baixa_nao_cancelada") {
        return { ok: false, erro: FRASE_BAIXA_EVENTO_CANCELADO };
      }
      if (codigo === "23514" && restricao?.startsWith("eventos_baixa_")) {
        return { ok: false, erro: FRASE_BAIXA_JA_FEITA };
      }
      console.error(`Falha ao dar baixa no evento (SQLSTATE: ${codigo ?? "desconhecido"}):`, erro);
      return { ok: false, erro: FRASE_FALHA_AO_DAR_BAIXA };
    }

    // Agenda (folha e Números), Financeiro (as contas), Estoque (as saídas) e o Início (pendências).
    revalidarTelasDaAgenda({ publico: false });
    revalidatePath(rotaDeGestao("/financeiro"));
    revalidatePath(rotaDeGestao("/estoque"));
    revalidatePath(rotaDeGestao("/"));
    return { ok: true, dados: feita };
  });
}
