"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { mesVizinho } from "@/lib/agenda/semana";
import { anosParaEscolher, mesNoIntervalo } from "@/lib/postagens/regras";
import {
  ARIA_MESES,
  MESES_CURTOS,
  ROTULO_ANO,
  ROTULO_MES_ANTERIOR,
  ROTULO_PROXIMO_MES,
  textoDePosts,
} from "@/lib/postagens/textos";
import { cn } from "@/lib/utils";

const CLASSE_DA_SETA =
  "border-borda-forte bg-superficie text-tinta focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-md border focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50";

// O ano (caixa de seleção) e, embaixo, os doze meses entre as setas (o protótipo). As setas andam um mês e cruzam o
// ano; o mês escolhido fica no centro da fileira — por `scrollLeft` da própria fileira, para a página não se mexer.
export function MesesDoAno({
  mes,
  hoje,
  postsPorMes,
  aoEscolher,
}: {
  mes: string;
  hoje: string;
  // Quantos posts cada `AAAA-MM` tem (todos os assuntos).
  postsPorMes: ReadonlyMap<string, number>;
  aoEscolher: (mes: string) => void;
}) {
  const idDoAno = useId();
  const fileira = useRef<HTMLDivElement>(null);
  const escolhido = useRef<HTMLButtonElement>(null);
  const ano = Number(mes.slice(0, 4));
  const anterior = mesVizinho(mes, -1);
  const proximo = mesVizinho(mes, 1);

  useLayoutEffect(() => {
    const caixa = fileira.current;
    const botao = escolhido.current;
    if (!caixa || !botao) return;
    caixa.scrollLeft = botao.offsetLeft - (caixa.clientWidth - botao.offsetWidth) / 2;
  }, [mes]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <label htmlFor={idDoAno} className="text-apoio text-tinta-media font-semibold">
          {ROTULO_ANO}
        </label>
        <select
          id={idDoAno}
          data-testid="postagens-ano"
          value={ano}
          onChange={(evento) => aoEscolher(`${evento.target.value}-${mes.slice(5, 7)}`)}
          className="border-borda-forte bg-superficie text-tinta focus-visible:ring-ring font-titulo min-h-[44px] rounded-md border px-3 text-lg font-bold focus-visible:ring-2 focus-visible:outline-none"
        >
          {anosParaEscolher(ano, hoje).map((opcao) => (
            <option key={opcao} value={opcao}>
              {opcao}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={ROTULO_MES_ANTERIOR}
          data-testid="postagens-mes-anterior"
          disabled={!mesNoIntervalo(anterior)}
          onClick={() => aoEscolher(anterior)}
          className={CLASSE_DA_SETA}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        {/* `relative`: é a origem do `offsetLeft` do mês, na conta da centralização. */}
        <div
          ref={fileira}
          role="group"
          aria-label={ARIA_MESES}
          data-testid="postagens-meses"
          className="relative flex min-w-0 flex-1 [scrollbar-width:none] gap-1.5 overflow-x-auto p-0.5"
        >
          {MESES_CURTOS.map((nome, indice) => {
            const doMes = `${mes.slice(0, 4)}-${String(indice + 1).padStart(2, "0")}`;
            const marcado = doMes === mes;
            return (
              <button
                key={nome}
                ref={marcado ? escolhido : undefined}
                type="button"
                aria-pressed={marcado}
                data-mes={doMes}
                onClick={() => aoEscolher(doMes)}
                className={cn(
                  "focus-visible:ring-ring flex min-h-[52px] min-w-16 shrink-0 flex-col items-center justify-center rounded-md border px-2 py-1 focus-visible:ring-2 focus-visible:outline-none",
                  marcado ? "bg-tinta border-tinta text-white" : "bg-superficie border-borda text-tinta",
                )}
              >
                <span className="font-titulo text-[15px] leading-5 font-bold">{nome}</span>
                <span className={cn("text-[11.5px] leading-4", marcado ? "text-borda" : "text-tinta-fraca")}>
                  {textoDePosts(postsPorMes.get(doMes) ?? 0)}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-label={ROTULO_PROXIMO_MES}
          data-testid="postagens-proximo-mes"
          disabled={!mesNoIntervalo(proximo)}
          onClick={() => aoEscolher(proximo)}
          className={CLASSE_DA_SETA}
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
    </div>
  );
}
