"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ImageOff } from "lucide-react";

import type { CartaoDeCombinacao } from "@/lib/combinacoes/consultas";
import { argilasDasCombinacoes, filtrarCombinacoes } from "@/lib/combinacoes/regras";
import {
  ARIA_FILTRO_ARGILA,
  CORPO_BUSCA_VAZIA,
  PLACEHOLDER_BUSCA,
  ROTULO_BUSCA,
  ROTULO_TODAS_AS_ARGILAS,
  TEXTO_SEM_FOTO,
  TITULO_BUSCA_VAZIA,
} from "@/lib/combinacoes/textos";
import { hrefDaCombinacao, urlDaFotoDeCombinacao } from "@/lib/combinacoes/urls";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

// A grade da página "Combinações" (quick 261211-1tx): pílulas por argila (só as que têm ficha), busca por
// código ou nome (sem acento, sem caixa — `filtrarCombinacoes`) e um card por combinação com a capa, o
// código e os nomes. Filtrar é só no navegador: a lista inteira já veio do servidor.
export function GradeDeCombinacoes({ combinacoes }: { combinacoes: CartaoDeCombinacao[] }) {
  const idBusca = useId();
  const [argilaId, setArgilaId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const argilas = useMemo(() => argilasDasCombinacoes(combinacoes), [combinacoes]);
  const visiveis = filtrarCombinacoes(combinacoes, { argilaId, busca });

  const pilula = (ativa: boolean) =>
    cn(
      "text-corpo min-h-[44px] rounded-full border px-4 font-semibold transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
      ativa ? "bg-acento border-acento text-white" : "bg-superficie border-borda-forte text-tinta hover:bg-superficie-2",
    );

  return (
    <div className="flex flex-col gap-4 px-6 py-6 md:px-8">
      {argilas.length > 1 ? (
        <div role="group" aria-label={ARIA_FILTRO_ARGILA} data-testid="combinacoes-filtro" className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={argilaId === null}
            onClick={() => setArgilaId(null)}
            className={pilula(argilaId === null)}
          >
            {ROTULO_TODAS_AS_ARGILAS}
          </button>
          {argilas.map((argila) => (
            <button
              key={argila.id}
              type="button"
              aria-pressed={argilaId === argila.id}
              title={argila.nome}
              onClick={() => setArgilaId(argilaId === argila.id ? null : argila.id)}
              className={pilula(argilaId === argila.id)}
            >
              {argila.codigo ?? argila.nome}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex max-w-sm flex-col gap-1">
        <label htmlFor={idBusca} className="sr-only">
          {ROTULO_BUSCA}
        </label>
        <Input
          id={idBusca}
          type="search"
          data-testid="combinacoes-busca"
          value={busca}
          placeholder={PLACEHOLDER_BUSCA}
          onChange={(evento) => setBusca(evento.target.value)}
          className="min-h-[44px] text-base md:text-base"
        />
      </div>

      {visiveis.length === 0 ? (
        <div data-testid="combinacoes-busca-vazia" className="flex flex-col gap-1 py-8 text-center">
          <p className="text-titulo text-tinta">{TITULO_BUSCA_VAZIA}</p>
          <p className="text-corpo text-tinta-fraca">{CORPO_BUSCA_VAZIA}</p>
        </div>
      ) : (
        <ul data-testid="combinacoes-grade" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visiveis.map((combinacao) => (
            <li key={combinacao.id}>
              <Link
                href={hrefDaCombinacao(combinacao.id)}
                data-testid="combinacao-cartao"
                data-codigo={combinacao.codigo}
                className="group focus-visible:ring-ring flex flex-col gap-2 rounded-lg focus-visible:ring-2 focus-visible:outline-none"
              >
                {combinacao.capaFotoId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={urlDaFotoDeCombinacao(combinacao.capaFotoId)}
                    alt={`${combinacao.codigo} — ${combinacao.nomes}`}
                    loading="lazy"
                    data-testid="combinacao-capa"
                    className="border-borda bg-superficie-2 aspect-square w-full overflow-hidden rounded-lg border object-cover group-hover:opacity-90"
                  />
                ) : (
                  <div className="border-borda bg-superficie-2 text-tinta-fraca flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border">
                    <ImageOff aria-hidden="true" className="size-6" />
                    <span className="text-apoio">{TEXTO_SEM_FOTO}</span>
                  </div>
                )}
                <span className="flex flex-col">
                  <span data-testid="combinacao-codigo" className="text-titulo text-tinta font-semibold [overflow-wrap:anywhere]">
                    {combinacao.codigo}
                  </span>
                  <span className="text-apoio text-tinta-fraca [overflow-wrap:anywhere]">{combinacao.nomes}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
