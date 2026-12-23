"use client";

import { diasDaSemana } from "@/lib/agenda/semana";
import { semanasDoMes } from "@/lib/postagens/regras";
import {
  DIAS_CURTOS,
  MESES_CURTOS,
  ROTULO_POST_NESTA_SEMANA,
  TEXTO_SEMANA_VAZIA,
  textoSemanaVaziaNoFiltro,
  tituloDaSemana,
} from "@/lib/postagens/textos";
import { Button } from "@/components/ui/button";

import { BlocoDoDia, diaTemConteudo, type Calendario } from "./bloco-do-dia";

// A vista Lista (o protótipo): uma seção por semana inteira do mês, só com os dias que têm alguma coisa; o dia do mês
// vizinho leva a abreviação do mês. Semana que ainda não terminou ganha "+ Post nesta semana".
export function ListaDoMes({
  mes,
  calendario,
  nomeDoFiltro,
  aoCriarNaSemana,
}: {
  mes: string;
  calendario: Calendario;
  nomeDoFiltro: string | null;
  aoCriarNaSemana: (segunda: string) => void;
}) {
  return (
    <div data-testid="postagens-lista" className="flex flex-col gap-4">
      {semanasDoMes(mes).map((segunda) => {
        const dias = diasDaSemana(segunda);
        const domingo = dias[6];
        const comConteudo = dias.filter((dia) => diaTemConteudo(calendario, dia));
        return (
          <section key={segunda} data-testid="postagens-semana" data-semana={segunda}>
            <h3 className="border-borda-forte font-titulo text-tinta border-b pb-1.5 text-lg font-semibold">
              {tituloDaSemana(segunda, domingo)}
            </h3>
            {comConteudo.length > 0 ? (
              <ul>
                {comConteudo.map((dia) => (
                  <li
                    key={dia}
                    data-dia={dia}
                    className="border-borda grid grid-cols-[38px_minmax(0,1fr)] gap-2.5 border-b py-2.5 min-[561px]:grid-cols-[64px_minmax(0,1fr)]"
                  >
                    <p className="text-tinta-fraca text-[13px] leading-tight">
                      {DIAS_CURTOS[dias.indexOf(dia)]}
                      <span className="font-titulo text-tinta block text-[22px] leading-7 font-bold">
                        {Number(dia.slice(8, 10))}
                      </span>
                      {dia.slice(0, 7) !== mes ? MESES_CURTOS[Number(dia.slice(5, 7)) - 1].toLowerCase() : null}
                    </p>
                    <BlocoDoDia data={dia} calendario={calendario} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-apoio text-tinta-fraca py-2.5">
                {nomeDoFiltro === null ? TEXTO_SEMANA_VAZIA : textoSemanaVaziaNoFiltro(nomeDoFiltro)}
              </p>
            )}
            {domingo >= calendario.hoje ? (
              <Button
                type="button"
                variant="ghost"
                data-testid="postagens-nova-na-semana"
                onClick={() => aoCriarNaSemana(segunda)}
                className="text-acento min-h-[44px] px-0 font-semibold"
              >
                {ROTULO_POST_NESTA_SEMANA}
              </Button>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
