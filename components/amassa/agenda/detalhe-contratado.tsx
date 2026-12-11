import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import type { DetalheDoContratado } from "@/lib/agenda/consultas-semana";
import {
  rotuloAbrirVenda,
  ROTULO_CLIENTE_DO_EVENTO,
  ROTULO_CONVIDADOS,
  ROTULO_LOCAL_DO_EVENTO,
  ROTULO_NO_ATELIE,
  ROTULO_NO_LOCAL_DO_CLIENTE,
  ROTULO_VALOR_TOTAL,
  fraseVendaCanceladaNoFinanceiro,
  textoConvidados,
  textoParcelaEmAberto,
  textoParcelaRecebida,
  textoParcelaVencida,
  TITULO_COBRANCA_DO_CONTRATADO,
} from "@/lib/agenda/textos-fichas";
import { formatarReais } from "@/lib/financeiro/formato";
import { formatarDiaMes } from "@/lib/producao/calendario";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";

type SituacaoDaParcela = "recebida" | "em_aberto" | "vencida";

// Vencida = em aberto com vencimento ANTES de hoje (o "hoje" vem da página, em Brasília).
function situacaoDaParcela(parcela: DetalheDoContratado["parcelas"][number], hoje: string): SituacaoDaParcela {
  if (parcela.pagoEm !== null) {
    return "recebida";
  }
  return parcela.vencimento < hoje ? "vencida" : "em_aberto";
}

const CLASSE_DA_SITUACAO: Record<SituacaoDaParcela, string> = {
  recebida: "bg-sucesso-fundo text-sucesso",
  em_aberto: "bg-superficie-2 text-tinta-media",
  vencida: "bg-erro-fundo text-erro",
};

function textoDaSituacao(parcela: DetalheDoContratado["parcelas"][number], situacao: SituacaoDaParcela): string {
  if (situacao === "recebida") {
    return textoParcelaRecebida(formatarDiaMes(parcela.pagoEm ?? parcela.vencimento));
  }
  return situacao === "vencida"
    ? textoParcelaVencida(formatarDiaMes(parcela.vencimento))
    : textoParcelaEmAberto(formatarDiaMes(parcela.vencimento));
}

// O que a folha do evento CONTRATADO mostra no lugar da lista de inscritos (quick 261211-guo, D-09): o cliente,
// os convidados, onde (+ endereço), o valor (a soma das parcelas da venda — o Financeiro é a fonte do dinheiro),
// as parcelas com a situação e o link para a venda no Caixa. A Agenda só LÊ a venda; nada aqui a altera.
export function DetalheContratado({ detalhe, hoje }: { detalhe: DetalheDoContratado; hoje: string }) {
  const valorCentavos = detalhe.parcelas.reduce((total, parcela) => total + parcela.valorCentavos, 0);
  return (
    <div data-testid="detalhe-contratado" className="flex flex-col gap-4">
      <dl className="text-apoio grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-tinta-media font-semibold">{ROTULO_CLIENTE_DO_EVENTO}</dt>
        <dd data-testid="contratado-cliente" className="text-tinta min-w-0 break-words">
          {detalhe.cliente.nome}
          {detalhe.cliente.telefone ? <span className="text-tinta-fraca"> · {detalhe.cliente.telefone}</span> : null}
        </dd>
        <dt className="text-tinta-media font-semibold">{ROTULO_CONVIDADOS}</dt>
        <dd data-testid="contratado-convidados" className="text-tinta">
          {textoConvidados(detalhe.convidados)}
        </dd>
        <dt className="text-tinta-media font-semibold">{ROTULO_LOCAL_DO_EVENTO}</dt>
        <dd data-testid="contratado-local" className="text-tinta min-w-0 break-words">
          {detalhe.local === "atelie" ? ROTULO_NO_ATELIE : ROTULO_NO_LOCAL_DO_CLIENTE}
          {detalhe.endereco ? <span className="text-tinta-media"> · {detalhe.endereco}</span> : null}
        </dd>
        <dt className="text-tinta-media font-semibold">{ROTULO_VALOR_TOTAL}</dt>
        <dd data-testid="contratado-valor" className="text-tinta font-semibold tabular-nums">
          {formatarReais(valorCentavos)}
        </dd>
      </dl>

      <section className="flex flex-col gap-2" aria-labelledby="contratado-cobranca">
        <h3
          id="contratado-cobranca"
          className="text-apoio text-tinta-media font-semibold tracking-[0.06em] uppercase"
        >
          {TITULO_COBRANCA_DO_CONTRATADO}
        </h3>
        {detalhe.venda?.cancelada ? (
          <p
            role="status"
            data-testid="contratado-venda-cancelada"
            className="bg-atencao-fundo text-atencao text-apoio flex items-start gap-2 rounded-md p-4 font-semibold"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {fraseVendaCanceladaNoFinanceiro(detalhe.venda.numero)}
          </p>
        ) : null}
        <ul className="flex flex-col" data-testid="contratado-parcelas">
          {detalhe.parcelas.map((parcela) => {
            const situacao = situacaoDaParcela(parcela, hoje);
            return (
              <li
                key={parcela.numero}
                data-testid="contratado-parcela"
                data-situacao={situacao}
                className="border-borda flex min-h-[44px] flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-2 last:border-b-0"
              >
                <span className="text-corpo text-tinta font-semibold tabular-nums">
                  {formatarReais(parcela.valorCentavos)}
                </span>
                <span className={cn("text-apoio rounded-sm px-2 font-semibold", CLASSE_DA_SITUACAO[situacao])}>
                  {textoDaSituacao(parcela, situacao)}
                </span>
              </li>
            );
          })}
        </ul>
        {detalhe.venda !== null ? (
          <Link
            href={rotaDeGestao(`/financeiro?aba=caixa&documentoId=${detalhe.venda.id}`)}
            data-testid="contratado-abrir-venda"
            className="text-apoio text-acento inline-flex min-h-[44px] items-center self-start rounded-md font-semibold underline underline-offset-4 focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none"
          >
            {rotuloAbrirVenda(detalhe.venda.numero)}
          </Link>
        ) : null}
      </section>
    </div>
  );
}
