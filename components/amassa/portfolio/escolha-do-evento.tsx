"use client";

import { useId } from "react";

import type { EventoParaAlbum } from "@/lib/portfolio/consultas";
import { dataCurta, tituloSugeridoDoEvento } from "@/lib/portfolio/regras";
import { ROTULO_EVENTO_DO_ALBUM, ROTULO_SEM_EVENTO, TEXTO_SEM_EVENTOS_SUGERIDOS } from "@/lib/portfolio/textos";

// A escolha do evento da Agenda para um álbum de oficina (quick 261213-2vu, D-03): botões de rádio, um por
// oficina sugerida (data + título), mais "Sem evento". Usada no "Novo álbum de oficina" e no "Editar álbum".
export function EscolhaDoEvento({
  eventos,
  eventoId,
  aoEscolher,
  desabilitado,
}: {
  eventos: EventoParaAlbum[];
  eventoId: string | null;
  aoEscolher: (id: string | null) => void;
  desabilitado?: boolean;
}) {
  const nome = useId();
  const idLegenda = useId();

  return (
    <fieldset aria-labelledby={idLegenda} className="flex flex-col gap-2">
      <legend id={idLegenda} className="text-corpo text-tinta mb-2 font-semibold">
        {ROTULO_EVENTO_DO_ALBUM}
      </legend>
      {eventos.length === 0 ? (
        <p className="text-apoio text-tinta-fraca">{TEXTO_SEM_EVENTOS_SUGERIDOS}</p>
      ) : null}
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
        <li>
          <label className="hover:bg-superficie-2 flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md px-2">
            <input
              type="radio"
              name={nome}
              checked={eventoId === null}
              disabled={desabilitado}
              onChange={() => aoEscolher(null)}
              className="size-5"
            />
            <span className="text-corpo text-tinta">{ROTULO_SEM_EVENTO}</span>
          </label>
        </li>
        {eventos.map((evento) => (
          <li key={evento.id}>
            <label
              data-testid="portfolio-evento-sugerido"
              className="hover:bg-superficie-2 flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md px-2"
            >
              <input
                type="radio"
                name={nome}
                value={evento.id}
                checked={eventoId === evento.id}
                disabled={desabilitado}
                onChange={() => aoEscolher(evento.id)}
                className="size-5"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-corpo text-tinta [overflow-wrap:anywhere]">
                  {tituloSugeridoDoEvento(evento)}
                </span>
                <span className="text-apoio text-tinta-fraca tabular-nums">{dataCurta(evento.data)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
