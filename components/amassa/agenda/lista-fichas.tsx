import Link from "next/link";
import { AlertTriangle, ChevronRight, Plus } from "lucide-react";

import type { ModeloDePreco, TipoDeFichaEvento } from "@/lib/agenda/ficha-evento";
import {
  CORPO_FICHAS_VAZIO,
  FRASE_SEM_FICHA_ATIVA,
  ROTULO_NOVA_FICHA,
  ROTULO_TIPO_DE_FICHA,
  SUB_FICHAS,
  TITULO_FICHAS,
  TITULO_FICHAS_VAZIO,
  resumoDoPreco,
  textoArquivadas,
  textoMateriaisSemCusto,
  textoSobraLotada,
  textoVagas,
} from "@/lib/agenda/textos-fichas";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { EstadoVazio } from "@/components/amassa/estado-vazio";

export type FichaNaLista = {
  id: string;
  nome: string;
  tipo: TipoDeFichaEvento;
  vagas: number;
  preco: ModeloDePreco;
  sobraLotadaCentavos: number;
  margemLotadaPontosBase: number | null;
  materiaisSemCusto: number;
  arquivada: boolean;
};

const HREF_NOVA_FICHA = rotaDeGestao("/agenda/fichas/nova");

function hrefDaFicha(id: string): string {
  return rotaDeGestao(`/agenda/fichas/${id}`);
}

function BotaoNovaFicha() {
  return (
    <Link
      href={HREF_NOVA_FICHA}
      data-testid="nova-ficha"
      className="bg-acento text-corpo focus-visible:ring-ring inline-flex min-h-[52px] items-center justify-center gap-2 rounded-md px-5 font-semibold text-white focus-visible:ring-2 focus-visible:outline-none"
    >
      <Plus aria-hidden="true" className="size-5" />
      {ROTULO_NOVA_FICHA}
    </Link>
  );
}

// Um cartão: o link inteiro leva ao editor (≥ 44px). Sobra negativa na cor de erro da casa.
function CartaoDaFicha({ ficha }: { ficha: FichaNaLista }) {
  return (
    <li>
      <Link
        href={hrefDaFicha(ficha.id)}
        data-testid="cartao-ficha"
        data-ficha-id={ficha.id}
        className="bg-superficie border-borda hover:bg-superficie-2 focus-visible:ring-ring flex min-h-[44px] items-center gap-3 rounded-lg border p-4 focus-visible:ring-2 focus-visible:outline-none"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-corpo text-tinta font-semibold [overflow-wrap:anywhere]">{ficha.nome}</span>
          <span className="text-apoio text-tinta-media">
            {ROTULO_TIPO_DE_FICHA[ficha.tipo]} · {textoVagas(ficha.vagas)}
          </span>
          <span className="text-apoio text-tinta-media tabular-nums">{resumoDoPreco(ficha.preco)}</span>
          <span
            data-testid="cartao-ficha-sobra"
            className={cn(
              "text-apoio font-semibold tabular-nums",
              ficha.sobraLotadaCentavos < 0 ? "text-erro" : "text-tinta",
            )}
          >
            {textoSobraLotada(ficha.vagas, ficha.sobraLotadaCentavos, ficha.margemLotadaPontosBase)}
          </span>
          {ficha.materiaisSemCusto > 0 ? (
            <span data-testid="cartao-ficha-sem-custo" className="text-apoio text-tinta-media flex items-start gap-1">
              <AlertTriangle aria-hidden="true" className="text-atencao mt-0.5 size-4 shrink-0" />
              {textoMateriaisSemCusto(ficha.materiaisSemCusto)}
            </span>
          ) : null}
        </div>
        <ChevronRight aria-hidden="true" className="text-tinta-fraca size-5 shrink-0" />
      </Link>
    </li>
  );
}

// A aba "Fichas" da Agenda (quick 261211-fa2, D-01): "Nova ficha", os cartões das ativas e a sanfona
// "Arquivadas · N" (fechada por padrão; `<details>` nativo — abre com teclado e sem JavaScript). Sem ficha
// nenhuma, o estado vazio explica para que serve uma ficha.
export function ListaFichas({ fichas }: { fichas: FichaNaLista[] }) {
  if (fichas.length === 0) {
    return (
      <EstadoVazio
        titulo={TITULO_FICHAS_VAZIO}
        corpo={CORPO_FICHAS_VAZIO}
        rotuloBotao={ROTULO_NOVA_FICHA}
        hrefBotao={HREF_NOVA_FICHA}
        testId="fichas-vazio"
      />
    );
  }
  const ativas = fichas.filter((ficha) => !ficha.arquivada);
  const arquivadas = fichas.filter((ficha) => ficha.arquivada);

  return (
    <section data-testid="lista-fichas" aria-labelledby="fichas-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="fichas-titulo" className="text-titulo text-tinta">
            {TITULO_FICHAS}
          </h2>
          <p className="text-apoio text-tinta-media">{SUB_FICHAS}</p>
        </div>
        <BotaoNovaFicha />
      </div>

      {ativas.length === 0 ? (
        <p data-testid="fichas-sem-ativa" className="text-corpo text-tinta-media">
          {FRASE_SEM_FICHA_ATIVA}
        </p>
      ) : (
        <ul data-testid="fichas-ativas" className="flex flex-col gap-3">
          {ativas.map((ficha) => (
            <CartaoDaFicha key={ficha.id} ficha={ficha} />
          ))}
        </ul>
      )}

      {arquivadas.length > 0 ? (
        <details data-testid="fichas-arquivadas" className="group">
          <summary className="text-corpo text-tinta-media hover:text-tinta focus-visible:ring-ring flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 group-open:rotate-90 motion-safe:transition-transform" />
            {textoArquivadas(arquivadas.length)}
          </summary>
          <ul className="mt-3 flex flex-col gap-3">
            {arquivadas.map((ficha) => (
              <CartaoDaFicha key={ficha.id} ficha={ficha} />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

const CARTOES = [0, 1, 2] as const;

// O esqueleto da aba: o cabeçalho com o botão e três cartões — nunca tela em branco.
export function EsqueletoDasFichas() {
  return (
    <div data-testid="fichas-carregando" aria-busy="true" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-[52px] w-36 rounded-md" />
      </div>
      {CARTOES.map((cartao) => (
        <Skeleton key={cartao} className="h-28 w-full rounded-lg" />
      ))}
    </div>
  );
}
