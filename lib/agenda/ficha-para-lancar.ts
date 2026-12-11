// Leitura da ficha na hora de LANÇAR um evento por ela (quick 261211-guo, entrega 2 de 4). Sem diretiva — não é
// Server Action: chamada só pelas ações `lancarAvulsa` e `lancarContratado`, depois de `exigirUsuario()` na
// primeira linha delas, e FORA da transação do lançamento (são três leituras que não travam nada).
//
// A cópia do dia (D-03) é calculada com a MESMA fonte da aba Fichas: a ficha (`obterFichaEvento`), os saldos do
// Estoque (`listarSaldosDaRequisicao`, o custo médio de agora) e a taxa do cartão (`obterTaxaDoCartao`).
import type { EstadoDoItem } from "@/lib/estoque/custo";
import { listarSaldosDaRequisicao } from "@/lib/estoque/consultas";
import { obterTaxaDoCartao } from "@/lib/cadastros/consultas";

import { obterFichaEvento, type FichaEvento } from "./consultas-fichas";
import { copiaDaFicha, type CopiaDaFicha, type FichaParaEscolha } from "./evento-pela-ficha";

export type FichaParaLancar = {
  ficha: FichaEvento;
  estados: Map<string, EstadoDoItem>;
  taxaCartaoPontosBase: number;
};

// A ficha ATIVA que serve para o lançamento (`serve` = `fichaServeParaAula` ou `fichaServeParaContratado`), com
// os estados do Estoque e a taxa; `null` quando ela não existe, foi arquivada ou não serve — a ação recusa no
// campo da ficha. Erro de leitura sobe (a ação traduz).
export async function lerFichaParaLancar(
  fichaId: string,
  serve: (ficha: FichaParaEscolha) => boolean,
): Promise<FichaParaLancar | null> {
  const [ficha, saldos, taxaCartaoPontosBase] = await Promise.all([
    obterFichaEvento(fichaId),
    listarSaldosDaRequisicao(),
    obterTaxaDoCartao(),
  ]);
  if (ficha === null || ficha.arquivadaEm !== null || !serve(ficha)) {
    return null;
  }
  const estados = new Map<string, EstadoDoItem>(
    saldos.map((saldo) => [
      saldo.id,
      {
        saldoMilesimos: saldo.saldoMilesimos,
        valorCentavos: saldo.valorCentavos,
        ultimaEntradaComPreco: saldo.ultimaEntradaComPreco,
      },
    ]),
  );
  return { ficha, estados, taxaCartaoPontosBase };
}

export function copiaParaOEvento(
  lida: FichaParaLancar,
  hoje: string,
  pessoas: number,
  receitaDoEventoCentavos: number,
): CopiaDaFicha {
  return copiaDaFicha({
    ficha: lida.ficha,
    estados: lida.estados,
    taxaCartaoPontosBase: lida.taxaCartaoPontosBase,
    hoje,
    pessoas,
    receitaDoEventoCentavos,
  });
}
