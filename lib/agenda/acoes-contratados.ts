"use server";

// Ações da Agenda — o EVENTO CONTRATADO (quick 261211-guo, entrega 2 de 4; decisões do Theo no chat de
// 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md`, D-04..D-10). Aniversário, empresa: cliente,
// convidados, no ateliê ou no local do cliente, valor pela ficha para N pessoas (editável) e a VENDA do
// Financeiro com as parcelas em aberto até a véspera — nascidas na MESMA transação do evento.

import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { eventos } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { FRASE_CLIENTE_NAO_EXISTE } from "@/lib/clientes/textos";
import { codigoDoErroPostgres } from "@/lib/erro/postgres";
import { obterConfiguracaoFinanceira } from "@/lib/financeiro/consultas";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { gravarVenda } from "@/lib/financeiro/gravacao";
import { conferirParcelas } from "@/lib/financeiro/parcelas";
import { rotaDeGestao } from "@/lib/rotas/gestao";

import { itensDoSistemaParaVenda, obterItensDoSistema } from "./consultas";
import { esquemaLancarContratado } from "./esquemas";
import { fichaServeParaContratado, planejarCobrancaDoContratado } from "./evento-pela-ficha";
import { copiaParaOEvento, lerFichaParaLancar, type FichaParaLancar } from "./ficha-para-lancar";
import { RecusaDaAgenda, travarCliente } from "./gravacao";
import { chaveDoEnvio, umaVezPorEnvio } from "./envios";
import {
  descricaoDaVendaDoContratado,
  FRASE_FALHA_AO_LANCAR_CONTRATADO,
  FRASE_FICHA_INDISPONIVEL,
} from "./textos-fichas";

import { errosPorCampo, primeiraMensagemDeErro, type ResultadoDoLancamento } from "./acoes-comum";
import { revalidarTelasDaAgenda } from "./acoes-servidor";

export type ContratadoLancado = { id: string; data: string; documentoId: string; numero: number };

// O teto da descrição de uma linha de venda (check `documento_linhas_descricao_comprimento`).
const LIMITE_DA_DESCRICAO_DA_LINHA = 160;

// "Lançar evento" — o evento contratado (D-05..D-07; DP-06, DP-07). `exigirUsuario()` é a PRIMEIRA instrução
// (T-guo-01). Do navegador chegam o cliente, os convidados, onde, o horário, a ficha, o tema, o VALOR e em
// quantas vezes (Zod); as parcelas são recalculadas AQUI (`planejarCobrancaDoContratado` + `conferirParcelas`,
// T-guo-02) e a cópia do dia sai da ficha relida (T-guo-03). FORA da transação: a configuração financeira, os
// itens do sistema (a categoria "Aulas e oficinas" é a do item `inscricao_oficina`, achada pela chave) e a
// ficha. NA transação: CLIENTE travado → a venda NOVA (`gravarVenda`, uma linha LIVRE, parcelas em aberto, forma
// inicial Pix — o Caixa marca "Recebi") → o evento com `documento_id`. Nunca recusa por sobreposição nem por
// dia fechado (DP-08: a Agenda avisa, não bloqueia). Errou? Cancela o evento e lança de novo (DP-11).
export async function lancarContratado(entradaBruta: unknown): Promise<ResultadoDoLancamento<ContratadoLancado>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaLancarContratado.safeParse(entradaBruta);
  if (!resultado.success) {
    return {
      ok: false,
      erro: primeiraMensagemDeErro(resultado),
      campos: errosPorCampo(resultado.error.issues),
    };
  }
  const dados = resultado.data;
  // T-guo-06: a resposta perdida no celular não vira um segundo evento nem uma segunda venda.
  return umaVezPorEnvio(chaveDoEnvio(usuario.id, "lancarContratado", entradaBruta, dados), async (): Promise<
    ResultadoDoLancamento<ContratadoLancado>
  > => {
    const hoje = hojeEmBrasilia(new Date());
    const cobranca = planejarCobrancaDoContratado({
      totalCentavos: dados.valorCentavos,
      dataDoEvento: dados.data,
      hoje,
      vezes: dados.vezes,
    });
    if (!cobranca.ok) {
      return { ok: false, erro: cobranca.erro, campos: { vezes: cobranca.erro } };
    }

    let lancado: ContratadoLancado;
    try {
      let ficha: FichaParaLancar | null = null;
      if (dados.fichaId !== null) {
        ficha = await lerFichaParaLancar(dados.fichaId, fichaServeParaContratado);
        if (ficha === null) {
          return { ok: false, erro: FRASE_FICHA_INDISPONIVEL, campos: { fichaId: FRASE_FICHA_INDISPONIVEL } };
        }
      }
      const [configuracao, itens] = await Promise.all([obterConfiguracaoFinanceira(), obterItensDoSistema()]);
      const categoriaId = itensDoSistemaParaVenda(itens).inscricaoOficina.categoriaId;
      const parcelas = cobranca.parcelas.map((parcela) => ({
        vencimento: parcela.vencimento,
        valorCentavos: parcela.valorCentavos,
        forma: "pix" as const,
        pago: false,
      }));
      const copia = ficha === null ? null : copiaParaOEvento(ficha, hoje, dados.convidados, dados.valorCentavos);

      lancado = await db.transaction(async (tx) => {
        const cliente = await travarCliente(tx, dados.clienteId);
        if (!cliente) {
          throw new RecusaDaAgenda(FRASE_CLIENTE_NAO_EXISTE);
        }
        // A mesma conferência da Venda manual (soma, até 12) — com a frase dela.
        const conferencia = conferirParcelas({
          totalCentavos: dados.valorCentavos,
          parcelas,
          hoje,
          dataSaldoInicial: configuracao.dataSaldoInicial,
        });
        if (!conferencia.ok) {
          throw new RecusaDaAgenda(conferencia.erro);
        }
        const venda = await gravarVenda(
          tx,
          {
            data: hoje,
            pessoaNome: cliente.nome,
            clienteId: cliente.id,
            linhas: [
              {
                tipo: "livre",
                descricao: descricaoDaVendaDoContratado(dados.titulo, dados.data, dados.convidados).slice(
                  0,
                  LIMITE_DA_DESCRICAO_DA_LINHA,
                ),
                categoriaId,
                valorCentavos: dados.valorCentavos,
              },
            ],
            parcelas,
          },
          { registradoPor: usuario.id, taxaCartaoPontosBase: configuracao.taxaCartaoPontosBase },
        );
        const [evento] = await tx
          .insert(eventos)
          .values({
            tipo: "contratado",
            data: dados.data,
            inicio: dados.inicio,
            fim: dados.fim,
            titulo: dados.titulo,
            // DP-03: os convidados moram em `vagas`; o valor mora na venda.
            vagas: dados.convidados,
            precoCentavos: null,
            publico: false,
            clienteId: cliente.id,
            local: dados.local,
            endereco: dados.local === "cliente" ? dados.endereco : null,
            documentoId: venda.id,
            fichaEventoId: ficha?.ficha.id ?? null,
            copiaDaFicha: copia,
            tema: dados.tema,
            criadoPor: usuario.id,
          })
          .returning({ id: eventos.id, data: eventos.data });
        return { id: evento.id, data: evento.data, documentoId: venda.id, numero: venda.numero };
      });
    } catch (erro) {
      if (erro instanceof RecusaDaAgenda) {
        return { ok: false, erro: erro.frase };
      }
      console.error(
        `Falha ao lançar o evento contratado (SQLSTATE: ${codigoDoErroPostgres(erro) ?? "desconhecido"}):`,
        erro,
      );
      return { ok: false, erro: FRASE_FALHA_AO_LANCAR_CONTRATADO };
    }

    // O contratado nunca está no site (D-08): só as telas internas, o Financeiro e o Início.
    revalidarTelasDaAgenda({ publico: false });
    revalidatePath(rotaDeGestao("/financeiro"));
    revalidatePath(rotaDeGestao("/"));
    return { ok: true, dados: lancado };
  });
}
