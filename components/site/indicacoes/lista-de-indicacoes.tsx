"use client";

import { useState } from "react";

import { CONTEUDO_SITE } from "@/conteudo/site";
import {
  FILTRO_TODOS,
  gruposDaPagina,
  tiposDoFiltro,
  type FiltroDaPagina,
  type IndicacaoPublica,
} from "@/lib/indicacoes/publico/regras";

import { EtiquetaDaIndicacao } from "./etiqueta-da-indicacao";

// A lista de `/indicacoes` (quick 261215-0og; briefing §2 e o protótipo, vista "Indicações"): os chips de tipo
// ("Todos" e um por tipo, na ordem da gestão) e os grupos — "Mais usados" com as fixadas e um grupo por tipo
// (`gruposDaPagina`, D-01). Escolher um tipo mostra só ele (com as fixadas dele dentro); "Todos" volta. A lista
// chega pronta do Server Component (ISR); nada aqui lê banco. Os chips rolam DENTRO da própria faixa: a página
// nunca ganha rolagem lateral, nem a 320 px.
export function ListaDeIndicacoes({ indicacoes }: { indicacoes: IndicacaoPublica[] }) {
  const { indicacoes: textos } = CONTEUDO_SITE;
  const [filtro, setFiltro] = useState<FiltroDaPagina>(FILTRO_TODOS);
  const filtros = tiposDoFiltro(indicacoes);
  const grupos = gruposDaPagina(indicacoes, filtro);

  return (
    <div>
      {filtros.length > 1 ? (
        <div
          role="group"
          aria-label={textos.filtroRotulo}
          data-testid="indicacoes-filtro"
          className="-mx-[18px] mt-6 flex gap-2 overflow-x-auto px-[18px] pb-1 [scrollbar-width:thin]"
        >
          {filtros.map((opcao) => {
            const escolhido = opcao === filtro;
            return (
              <button
                key={opcao ?? "__todos"}
                type="button"
                aria-pressed={escolhido}
                data-testid="indicacoes-chip"
                data-tipo={opcao ?? ""}
                onClick={() => setFiltro(opcao)}
                className={`min-h-11 shrink-0 rounded-full border-[1.5px] px-4 text-[15px] font-semibold whitespace-nowrap transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-barro ${
                  escolhido
                    ? "border-site-tinta bg-site-tinta text-site-papel"
                    : "border-site-borda bg-site-papel text-site-tinta hover:border-site-tinta"
                }`}
              >
                {opcao ?? textos.todos}
              </button>
            );
          })}
        </div>
      ) : null}

      <div data-testid="indicacoes-grupos">
        {grupos.map((grupo) => (
          <section
            key={grupo.tipo ?? "__mais-usados"}
            data-testid="indicacoes-grupo"
            data-tipo={grupo.tipo ?? ""}
            className="mt-6"
          >
            <h2 className="mb-2.5 font-titulo-site text-[22px] leading-tight font-semibold text-site-tinta">
              {grupo.tipo ?? textos.maisUsados}
            </h2>
            <ul className="flex flex-col gap-2.5">
              {grupo.indicacoes.map((indicacao) => (
                <EtiquetaDaIndicacao key={indicacao.id} indicacao={indicacao} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
