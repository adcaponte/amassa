"use client";

import { useState } from "react";
import { Search } from "lucide-react";

import type { EsmalteDaAba } from "@/lib/estoque/consultas-esmaltes";
import {
  agruparEsmaltes,
  contarEsmaltes,
  filtrarEsmaltes,
  SEM_FILTRO,
  tiposPresentes,
  type FiltroDosEsmaltes,
} from "@/lib/estoque/esmaltes";
import {
  PLACEHOLDER_BUSCA_ESMALTE,
  ROTULO_ACABANDO,
  ROTULO_AMOSTRAS,
  ROTULO_BUSCA_ESMALTE,
  ROTULO_ESMALTES,
  ROTULO_FILTRAR_POR_SITUACAO,
  ROTULO_LIMPAR_FILTROS,
  ROTULO_LISTA,
  ROTULO_SEM_ESTOQUE,
  ROTULO_TIPO_DE_ESMALTE,
  ROTULO_TIPO_TODOS,
  ROTULO_VISUALIZACAO,
  TEXTO_NENHUM_ESMALTE_NO_FILTRO,
} from "@/lib/estoque/textos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { CartaoEsmalte, LinhaEsmalte } from "./cartao-esmalte";
import { FolhaEsmalte } from "./folha-esmalte";

type Visualizacao = "amostras" | "lista";

const FOCO = "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none";

// A aba Esmaltes (quick 261221-mri; o protótipo e D-13, D-19, D-20): os três números que filtram, a busca, os chips
// de tipo, Amostras ou Lista e os grupos por tipo. Os filtros se somam e vivem no estado da tela, nunca na URL; os
// números contam sempre a lista inteira. Toda conta vem de `lib/estoque/esmaltes.ts`.
//
// O detalhe abre pelo ID: depois de um `router.refresh()` a lista nova o atualiza, e, se o esmalte saiu dela, a
// folha some junto.
export function AbaEsmaltes({ esmaltes }: { esmaltes: readonly EsmalteDaAba[] }) {
  const [filtro, setFiltro] = useState<FiltroDosEsmaltes>(SEM_FILTRO);
  const [visualizacao, setVisualizacao] = useState<Visualizacao>("amostras");
  const [abertoId, setAbertoId] = useState<string | null>(null);

  const numeros = contarEsmaltes(esmaltes);
  const grupos = agruparEsmaltes(filtrarEsmaltes(esmaltes, filtro));
  const aberto = esmaltes.find((esmalte) => esmalte.id === abertoId) ?? null;
  const Esmalte = visualizacao === "amostras" ? CartaoEsmalte : LinhaEsmalte;

  return (
    <div className="flex flex-col gap-4 px-6 py-8 md:px-8" data-testid="aba-esmaltes">
      <div role="group" aria-label={ROTULO_FILTRAR_POR_SITUACAO} className="flex flex-wrap gap-2">
        <NumeroDosEsmaltes
          testId="todos"
          rotulo={ROTULO_ESMALTES}
          numero={numeros.todos}
          marcado={filtro.situacao === null}
          aoTocar={() => setFiltro({ ...filtro, situacao: null })}
        />
        <NumeroDosEsmaltes
          testId="acabando"
          rotulo={ROTULO_ACABANDO}
          numero={numeros.acabando}
          cor="text-atencao"
          marcado={filtro.situacao === "acabando"}
          aoTocar={() => setFiltro({ ...filtro, situacao: "acabando" })}
        />
        <NumeroDosEsmaltes
          testId="sem-estoque"
          rotulo={ROTULO_SEM_ESTOQUE}
          numero={numeros.semEstoque}
          cor="text-erro"
          marcado={filtro.situacao === "sem_estoque"}
          aoTocar={() => setFiltro({ ...filtro, situacao: "sem_estoque" })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-[1_1_220px]">
          <Search
            aria-hidden="true"
            className="text-tinta-fraca pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
          />
          <Input
            type="search"
            value={filtro.busca}
            onChange={(evento) => setFiltro({ ...filtro, busca: evento.target.value })}
            placeholder={PLACEHOLDER_BUSCA_ESMALTE}
            aria-label={ROTULO_BUSCA_ESMALTE}
            data-testid="esmaltes-busca"
            className="text-corpo md:text-corpo bg-superficie min-h-[44px] pl-10"
          />
        </div>
        <div role="group" aria-label={ROTULO_TIPO_DE_ESMALTE} className="flex flex-wrap gap-2">
          <ChipDoTipo
            testId="todos"
            rotulo={ROTULO_TIPO_TODOS}
            marcado={filtro.tipo === null}
            aoTocar={() => setFiltro({ ...filtro, tipo: null })}
          />
          {tiposPresentes(esmaltes).map((tipo) => (
            <ChipDoTipo
              key={tipo.valor}
              testId={tipo.valor}
              rotulo={tipo.rotulo}
              marcado={filtro.tipo === tipo.valor}
              aoTocar={() => setFiltro({ ...filtro, tipo: tipo.valor })}
            />
          ))}
        </div>
        <div
          role="group"
          aria-label={ROTULO_VISUALIZACAO}
          className="border-borda-forte bg-superficie flex overflow-hidden rounded-md border"
        >
          {(
            [
              ["amostras", ROTULO_AMOSTRAS],
              ["lista", ROTULO_LISTA],
            ] as const
          ).map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={visualizacao === valor}
              onClick={() => setVisualizacao(valor)}
              data-testid={`esmaltes-ver-${valor}`}
              className={cn(
                "text-apoio min-h-[44px] px-3 focus-visible:ring-inset",
                FOCO,
                visualizacao === valor ? "bg-superficie-2 text-tinta font-semibold" : "text-tinta-media",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {grupos.length === 0 ? (
        <div
          data-testid="esmaltes-sem-resultado"
          className="border-borda-forte flex flex-col items-center gap-3 rounded-lg border border-dashed p-6 text-center"
        >
          <p className="text-corpo text-tinta-media">{TEXTO_NENHUM_ESMALTE_NO_FILTRO}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setFiltro(SEM_FILTRO)}
            data-testid="esmaltes-limpar-filtros"
            className="text-corpo min-h-[44px] px-4 font-semibold"
          >
            {ROTULO_LIMPAR_FILTROS}
          </Button>
        </div>
      ) : (
        grupos.map((grupo) => (
          <section
            key={grupo.tipo}
            data-testid="esmaltes-grupo"
            data-tipo={grupo.tipo}
            aria-labelledby={`esmaltes-grupo-${grupo.tipo}`}
            className="flex flex-col gap-2.5"
          >
            <h2 id={`esmaltes-grupo-${grupo.tipo}`} className="text-titulo text-tinta">
              {grupo.rotulo}{" "}
              <span className="text-apoio text-tinta-fraca font-sans font-medium">{grupo.itens.length}</span>
            </h2>
            <ul
              className={
                visualizacao === "amostras"
                  ? "grid grid-cols-2 gap-2 min-[561px]:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] min-[561px]:gap-3"
                  : "flex flex-col gap-1.5"
              }
            >
              {grupo.itens.map((esmalte) => (
                <Esmalte key={esmalte.id} esmalte={esmalte} aoAbrir={() => setAbertoId(esmalte.id)} />
              ))}
            </ul>
          </section>
        ))
      )}

      {aberto ? <FolhaEsmalte key={aberto.id} esmalte={aberto} aoFechar={() => setAbertoId(null)} /> : null}
    </div>
  );
}

function NumeroDosEsmaltes({
  testId,
  rotulo,
  numero,
  cor = "text-tinta",
  marcado,
  aoTocar,
}: {
  testId: string;
  rotulo: string;
  numero: number;
  cor?: string;
  marcado: boolean;
  aoTocar: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={marcado}
      onClick={aoTocar}
      data-testid={`esmaltes-numero-${testId}`}
      className={cn(
        "bg-superficie flex min-h-[44px] flex-col rounded-lg border px-3.5 py-2 text-left",
        FOCO,
        marcado ? "border-tinta ring-tinta ring-1 ring-inset" : "border-borda",
      )}
    >
      <span className="text-apoio text-tinta-fraca">{rotulo}</span>{" "}
      <span className={cn("text-titulo tabular-nums", cor)}>{numero}</span>
    </button>
  );
}

function ChipDoTipo({
  testId,
  rotulo,
  marcado,
  aoTocar,
}: {
  testId: string;
  rotulo: string;
  marcado: boolean;
  aoTocar: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={marcado}
      onClick={aoTocar}
      data-testid={`esmaltes-tipo-${testId}`}
      className={cn(
        "text-apoio min-h-[44px] rounded-full border px-3.5",
        FOCO,
        marcado ? "bg-tinta border-tinta text-superficie font-semibold" : "bg-superficie border-borda-forte text-tinta-media",
      )}
    >
      {rotulo}
    </button>
  );
}
