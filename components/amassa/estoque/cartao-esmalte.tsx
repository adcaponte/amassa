"use client";

import type { ReactNode } from "react";

import { ROTULO_UNIDADE, type Unidade } from "@/lib/cadastros/catalogo";
import type { EsmalteDaAba } from "@/lib/estoque/consultas-esmaltes";
import { percentualDaBarra, situacaoDoEsmalte, type SituacaoDoEsmalte } from "@/lib/estoque/esmaltes";
import {
  META_SEM_MINIMO,
  NADA_GASTO,
  ROTULO_GASTOU,
  ROTULO_MINIMO,
  ROTULO_TEM,
  SEM_CODIGO,
  textoLinhaDoEsmalte,
} from "@/lib/estoque/textos";
import { cn } from "@/lib/utils";

import { formatarMilesimos } from "./cartao-saldo";
import { FotoDoEsmalte } from "./foto-do-esmalte";
import { SeloDoEsmalte } from "./selo-do-esmalte";

// "340 g", "1,8 kg" — na unidade do cadastro, sem conversão.
export function quantidadeNaUnidade(milesimos: number, unidade: Unidade): string {
  return `${formatarMilesimos(milesimos)} ${ROTULO_UNIDADE[unidade]}`;
}

// Os números de um esmalte como a tela os mostra — os mesmos no cartão, na linha e no detalhe.
export function numerosDoEsmalte(esmalte: EsmalteDaAba) {
  const { unidade } = esmalte;
  return {
    tem: quantidadeNaUnidade(esmalte.saldoMilesimos, unidade),
    minimo:
      esmalte.estoqueMinimoMilesimos > 0
        ? quantidadeNaUnidade(esmalte.estoqueMinimoMilesimos, unidade)
        : null,
    gastou: esmalte.gastouMilesimos > 0 ? quantidadeNaUnidade(esmalte.gastouMilesimos, unidade) : NADA_GASTO,
  };
}

const COR_DA_BARRA: Record<SituacaoDoEsmalte, string> = {
  ok: "bg-sucesso",
  acabando: "bg-atencao",
  sem_estoque: "bg-erro",
};

export type EsmalteProps = { esmalte: EsmalteDaAba; aoAbrir: () => void };

// Um esmalte em AMOSTRAS (o protótipo): o círculo grande com o selo por cima, o nome com o código, a barra em
// relação ao mínimo e as três linhas. Tocar na foto ou no nome abre o detalhe; sem foto, tocar no círculo escolhe a
// foto (`FotoDoEsmalte`).
export function CartaoEsmalte({ esmalte, aoAbrir }: EsmalteProps) {
  const situacao = situacaoDoEsmalte(esmalte);
  const percentual = percentualDaBarra(esmalte);
  const numeros = numerosDoEsmalte(esmalte);
  return (
    <li
      data-testid="esmalte-cartao"
      data-item-id={esmalte.id}
      className="bg-superficie border-borda flex min-w-0 flex-col gap-2 rounded-lg border p-2.5 min-[561px]:p-3"
    >
      <div className="relative">
        <FotoDoEsmalte
          itemId={esmalte.id}
          nome={esmalte.nome}
          fotoId={esmalte.fotoId}
          aoAbrir={aoAbrir}
          className="w-full"
        />
        <SeloDoEsmalte
          situacao={situacao}
          className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2"
        />
      </div>
      <NomeDoEsmalte esmalte={esmalte} aoAbrir={aoAbrir} />
      {percentual === null ? null : (
        <div
          aria-hidden="true"
          data-testid="esmalte-barra"
          className="bg-superficie-2 h-1.5 overflow-hidden rounded-full"
        >
          <div className={cn("h-full", COR_DA_BARRA[situacao])} style={{ width: `${percentual}%` }} />
        </div>
      )}
      <dl className="flex flex-col gap-1">
        <LinhaDeNumero rotulo={ROTULO_TEM} dataTestId="esmalte-tem">
          {numeros.tem}
        </LinhaDeNumero>
        <LinhaDeNumero rotulo={ROTULO_MINIMO} dataTestId="esmalte-minimo">
          {numeros.minimo ?? META_SEM_MINIMO}
        </LinhaDeNumero>
        <LinhaDeNumero rotulo={ROTULO_GASTOU} dataTestId="esmalte-gastou">
          {numeros.gastou}
        </LinhaDeNumero>
      </dl>
    </li>
  );
}

// Um esmalte em LISTA: miniatura, nome, código, a linha dos números e o selo — que aparece também no celular
// (o briefing pede; o protótipo o escondia).
export function LinhaEsmalte({ esmalte, aoAbrir }: EsmalteProps) {
  const numeros = numerosDoEsmalte(esmalte);
  return (
    <li
      data-testid="esmalte-cartao"
      data-item-id={esmalte.id}
      className="bg-superficie border-borda grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3 rounded-lg border px-2.5 py-2 min-[561px]:grid-cols-[56px_minmax(0,1fr)_auto]"
    >
      <FotoDoEsmalte
        itemId={esmalte.id}
        nome={esmalte.nome}
        fotoId={esmalte.fotoId}
        aoAbrir={aoAbrir}
        compacta
        className="w-14"
      />
      <div className="min-w-0">
        <NomeDoEsmalte esmalte={esmalte} aoAbrir={aoAbrir} />
        <p data-testid="esmalte-linha" className="text-apoio text-tinta-fraca [overflow-wrap:anywhere]">
          {textoLinhaDoEsmalte(numeros)}
        </p>
      </div>
      <div className="col-start-2 mt-1 min-[561px]:col-start-3 min-[561px]:mt-0">
        <SeloDoEsmalte situacao={situacaoDoEsmalte(esmalte)} />
      </div>
    </li>
  );
}

function NomeDoEsmalte({ esmalte, aoAbrir }: EsmalteProps) {
  return (
    <button
      type="button"
      onClick={aoAbrir}
      data-testid="esmalte-nome"
      className="text-corpo text-tinta focus-visible:ring-ring block min-h-[44px] w-full rounded-sm text-left font-semibold [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:outline-none"
    >
      {esmalte.nome}{" "}
      <span data-testid="esmalte-codigo" className="text-apoio text-tinta-fraca font-medium">
        {esmalte.codigo ?? SEM_CODIGO}
      </span>
    </button>
  );
}

// "Tem ........ 340 g" — numa coluna estreita o número desce para a linha de baixo.
export function LinhaDeNumero({
  rotulo,
  dataTestId,
  children,
}: {
  rotulo: string;
  dataTestId?: string;
  children: ReactNode;
}) {
  return (
    <div className="text-apoio flex flex-wrap justify-between gap-x-2">
      <dt className="text-tinta-media">{rotulo}</dt>
      <dd data-testid={dataTestId} className="text-tinta font-semibold tabular-nums [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  );
}
