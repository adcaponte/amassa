"use client";

import type { AssuntoDaTela, PostagemDaTela } from "@/lib/postagens/consultas";
import { primeiroNome } from "@/lib/lembretes/lista";
import {
  EXPLICACAO_IDEIAS_ANTES,
  EXPLICACAO_IDEIAS_DEPOIS,
  ROTULO_ABRIR,
  ROTULO_AGENDAR,
  ROTULO_DO_FORMATO,
  rotuloAbrir,
  rotuloAgendar,
  textoIdeiasVazias,
} from "@/lib/postagens/textos";
import { Button } from "@/components/ui/button";

import { FiltrosDeAssunto } from "./filtros-de-assunto";

// A aba Ideias (o protótipo): os posts sem data, em cartões, com filtro próprio. "Agendar" abre a folha com um dia
// sugerido já preenchido; "Abrir" abre como está.
export function Ideias({
  ideias,
  assuntos,
  filtro,
  aoFiltrar,
  aoAgendar,
  aoAbrir,
}: {
  // Todas as ideias; o filtro é aplicado aqui.
  ideias: PostagemDaTela[];
  assuntos: ReadonlyMap<string, AssuntoDaTela>;
  filtro: string | null;
  aoFiltrar: (assuntoId: string | null) => void;
  aoAgendar: (post: PostagemDaTela) => void;
  aoAbrir: (post: PostagemDaTela) => void;
}) {
  const visiveis = filtro === null ? ideias : ideias.filter((ideia) => ideia.assuntoId === filtro);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-apoio text-tinta-fraca">
        {EXPLICACAO_IDEIAS_ANTES}
        <strong>{ROTULO_AGENDAR}</strong>
        {EXPLICACAO_IDEIAS_DEPOIS}
      </p>
      <FiltrosDeAssunto
        assuntos={[...assuntos.values()]}
        escolhido={filtro}
        aoEscolher={aoFiltrar}
        testId="postagens-filtros-ideias"
      />
      {visiveis.length === 0 ? (
        <p
          data-testid="postagens-ideias-vazio"
          className="border-borda-forte text-tinta-fraca rounded-xl border border-dashed p-6 text-center"
        >
          {textoIdeiasVazias(filtro !== null)}
        </p>
      ) : (
        <ul
          data-testid="postagens-ideias"
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,270px),1fr))] gap-2.5"
        >
          {visiveis.map((ideia) => {
            const assunto = assuntos.get(ideia.assuntoId);
            return (
              <li
                key={ideia.id}
                data-testid="postagens-ideia"
                data-postagem-id={ideia.id}
                className="bg-superficie border-borda flex min-w-0 flex-col gap-1.5 rounded-xl border border-t-4 p-3"
                style={{ borderTopColor: assunto?.cor }}
              >
                <p className="text-tinta-fraca text-[13px]">
                  {ROTULO_DO_FORMATO[ideia.formato]} · {assunto?.nome} · {primeiroNome(ideia.responsavelNome)}
                </p>
                <p className="text-corpo text-tinta leading-snug font-bold break-words">{ideia.titulo}</p>
                {ideia.legenda ? (
                  <p className="text-apoio text-tinta-media line-clamp-3 break-words">{ideia.legenda}</p>
                ) : null}
                <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  <Button
                    type="button"
                    aria-label={rotuloAgendar(ideia.titulo)}
                    onClick={() => aoAgendar(ideia)}
                    className="min-h-[44px] px-3"
                  >
                    {ROTULO_AGENDAR}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    data-abrir-postagem={ideia.id}
                    aria-label={rotuloAbrir(ideia.titulo)}
                    onClick={() => aoAbrir(ideia)}
                    className="min-h-[44px] px-3"
                  >
                    {ROTULO_ABRIR}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
