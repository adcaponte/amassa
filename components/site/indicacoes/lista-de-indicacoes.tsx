"use client";

import { CONTEUDO_SITE } from "@/conteudo/site";
import { FILTRO_TODOS, gruposDaPagina, type IndicacaoPublica } from "@/lib/indicacoes/publico/regras";

import { EtiquetaDaIndicacao } from "./etiqueta-da-indicacao";

// A lista de `/indicacoes` (quick 261215-0og; briefing §2): "Mais usados" com as fixadas e um grupo por tipo, na
// ordem da gestão (`gruposDaPagina`, D-01). A lista chega pronta do Server Component (ISR); nada aqui lê banco.
export function ListaDeIndicacoes({ indicacoes }: { indicacoes: IndicacaoPublica[] }) {
  const { indicacoes: textos } = CONTEUDO_SITE;
  const grupos = gruposDaPagina(indicacoes, FILTRO_TODOS);

  return (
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
  );
}
