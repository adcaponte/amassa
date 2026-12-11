"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";

import type { ResultadoDaFicha, ResumoDaFicha } from "@/lib/agenda/ficha-evento";
import {
  FRASE_ERRO_CARREGAR_ESTOQUE_DA_FICHA,
  FRASE_SEM_VAGAS_PARA_A_CONTA,
  ROTULO_CUSTOS,
  ROTULO_MARGEM,
  ROTULO_MATERIAL,
  ROTULO_OUTROS,
  ROTULO_PESSOAS,
  ROTULO_POR_PESSOA,
  ROTULO_RECEITA,
  ROTULO_SOBRA,
  ROTULO_SOBRA_POR_PESSOA,
  ROTULO_TAXA,
  ROTULO_TENTAR_DE_NOVO,
  TITULO_ERRO_FICHA,
  TITULO_RESULTADO,
  TITULO_TABELA_POR_PESSOAS,
  frasePontoDeEquilibrio,
  textoMargem,
  tituloLotado,
} from "@/lib/agenda/textos-fichas";
import { formatarReais } from "@/lib/financeiro/formato";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EstadoErro } from "@/components/amassa/estado-erro";

export type EstadoDoCustoDoEstoque = "pronto" | "carregando" | "erro";

export type ResultadoFichaEventoProps = {
  resumo: ResumoDaFicha;
  vagas: number;
  // A lista do Estoque (o custo médio de cada material): enquanto carrega, esqueleto nos valores.
  estado: EstadoDoCustoDoEstoque;
  // O "Salvar ficha" e o erro geral — no fim do painel.
  rodape: ReactNode;
};

function Valor({ carregando, children, className }: { carregando: boolean; children: ReactNode; className?: string }) {
  return carregando ? (
    <Skeleton className="h-5 w-20" />
  ) : (
    <span className={cn("tabular-nums", className)}>{children}</span>
  );
}

function classeDoSinal(centavos: number | null): string {
  return centavos !== null && centavos < 0 ? "text-erro" : "text-tinta";
}

function textoDoPorPessoa(resultado: ResultadoDaFicha): string {
  return resultado.sobraPorPessoaCentavos === null ? "—" : formatarReais(resultado.sobraPorPessoaCentavos);
}

// O painel do resultado ao vivo (D-07): "Com {vagas} pessoas (lotado)" — receita, os custos (material,
// outros, taxa), a sobra (destaque; `aria-live` só nela), a sobra por pessoa, a margem —, a frase do ponto
// de equilíbrio e a tabela por nº de pessoas. Recebe o `resumoDaFicha` recalculado pelo editor a cada
// tecla. A lista do Estoque que falha mostra o erro com "Tentar de novo" (busca de novo no servidor).
export function ResultadoFichaEvento({ resumo, vagas, estado, rodape }: ResultadoFichaEventoProps) {
  const router = useRouter();
  const carregando = estado === "carregando";
  const { lotado } = resumo;

  return (
    <section
      aria-labelledby="resultado-ficha-titulo"
      data-testid="resultado-ficha"
      className="bg-superficie border-borda @container flex flex-col gap-4 rounded-lg border p-4"
    >
      <h2 id="resultado-ficha-titulo" className="text-titulo text-tinta">
        {TITULO_RESULTADO}
      </h2>

      {estado === "erro" ? (
        <EstadoErro
          titulo={TITULO_ERRO_FICHA}
          corpo={FRASE_ERRO_CARREGAR_ESTOQUE_DA_FICHA}
          acao={
            <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => router.refresh()}>
              {ROTULO_TENTAR_DE_NOVO}
            </Button>
          }
        />
      ) : vagas < 1 ? (
        <p data-testid="resultado-sem-vagas" className="text-corpo text-tinta-media">
          {FRASE_SEM_VAGAS_PARA_A_CONTA}
        </p>
      ) : (
        <>
          <p data-testid="resultado-lotado" className="text-corpo text-tinta font-semibold">
            {tituloLotado(vagas)}
          </p>
          <dl className="text-corpo grid grid-cols-[1fr_auto] gap-x-4 gap-y-2">
            <dt className="text-tinta-media">{ROTULO_RECEITA}</dt>
            <dd data-testid="resultado-receita" className="text-right">
              <Valor carregando={false}>{formatarReais(lotado.receitaCentavos)}</Valor>
            </dd>
            <dt className="text-tinta-media pl-3">{ROTULO_MATERIAL}</dt>
            <dd data-testid="resultado-material" className="flex justify-end">
              <Valor carregando={carregando}>{formatarReais(lotado.materialCentavos)}</Valor>
            </dd>
            <dt className="text-tinta-media pl-3">{ROTULO_OUTROS}</dt>
            <dd data-testid="resultado-outros" className="text-right">
              <Valor carregando={false}>{formatarReais(lotado.outrosCentavos)}</Valor>
            </dd>
            <dt className="text-tinta-media pl-3">{ROTULO_TAXA}</dt>
            <dd data-testid="resultado-taxa" className="text-right">
              <Valor carregando={false}>{formatarReais(lotado.taxaCentavos)}</Valor>
            </dd>
            <dt className="text-tinta-media">{ROTULO_CUSTOS}</dt>
            <dd data-testid="resultado-custos" className="flex justify-end">
              <Valor carregando={carregando}>{formatarReais(lotado.custosCentavos)}</Valor>
            </dd>
            <dt className="text-tinta border-borda border-t pt-2 font-semibold">{ROTULO_SOBRA}</dt>
            <dd className="border-borda flex justify-end border-t pt-2">
              <span data-testid="resultado-sobra" aria-live="polite" className="text-titulo">
                <Valor carregando={carregando} className={cn("font-semibold", classeDoSinal(lotado.sobraCentavos))}>
                  {formatarReais(lotado.sobraCentavos)}
                </Valor>
              </span>
            </dd>
            <dt className="text-tinta-media">{ROTULO_SOBRA_POR_PESSOA}</dt>
            <dd data-testid="resultado-sobra-por-pessoa" className="flex justify-end">
              <Valor carregando={carregando} className={classeDoSinal(lotado.sobraPorPessoaCentavos)}>
                {textoDoPorPessoa(lotado)}
              </Valor>
            </dd>
            <dt className="text-tinta-media">{ROTULO_MARGEM}</dt>
            <dd data-testid="resultado-margem" className="flex justify-end">
              <Valor carregando={carregando} className={classeDoSinal(lotado.margemPontosBase)}>
                {textoMargem(lotado.margemPontosBase)}
              </Valor>
            </dd>
          </dl>

          {carregando ? (
            <Skeleton className="h-5 w-56" />
          ) : (
            <p data-testid="resultado-se-paga" className="text-corpo text-tinta font-semibold">
              {frasePontoDeEquilibrio(resumo.sePagaAPartirDe, vagas)}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <h3 id="resultado-tabela-titulo" className="text-apoio text-tinta font-semibold uppercase">
              {TITULO_TABELA_POR_PESSOAS}
            </h3>
            <table aria-labelledby="resultado-tabela-titulo" data-testid="resultado-tabela" className="text-apoio w-full">
              <thead>
                <tr className="text-tinta-media border-borda border-b text-right">
                  <th scope="col" className="py-2 pr-2 text-left font-semibold">
                    {ROTULO_PESSOAS}
                  </th>
                  <th scope="col" className="hidden py-2 pr-2 font-semibold @sm:table-cell">
                    {ROTULO_RECEITA}
                  </th>
                  <th scope="col" className="hidden py-2 pr-2 font-semibold @sm:table-cell">
                    {ROTULO_CUSTOS}
                  </th>
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    {ROTULO_SOBRA}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {ROTULO_POR_PESSOA}
                  </th>
                </tr>
              </thead>
              <tbody>
                {resumo.tabela.map((linha) => (
                  <tr
                    key={linha.pessoas}
                    data-testid="resultado-tabela-linha"
                    data-pessoas={linha.pessoas}
                    className="border-borda border-b text-right tabular-nums last:border-b-0"
                  >
                    <th scope="row" className="text-tinta py-2 pr-2 text-left font-semibold">
                      {linha.pessoas}
                    </th>
                    <td className="hidden py-2 pr-2 @sm:table-cell">{formatarReais(linha.receitaCentavos)}</td>
                    <td className="hidden py-2 pr-2 @sm:table-cell">
                      {carregando ? <Skeleton className="ml-auto h-4 w-12" /> : formatarReais(linha.custosCentavos)}
                    </td>
                    <td data-testid="resultado-tabela-sobra" className={cn("py-2 pr-2", classeDoSinal(linha.sobraCentavos))}>
                      {carregando ? <Skeleton className="ml-auto h-4 w-12" /> : formatarReais(linha.sobraCentavos)}
                    </td>
                    <td className={cn("py-2", classeDoSinal(linha.sobraPorPessoaCentavos))}>
                      {carregando ? <Skeleton className="ml-auto h-4 w-12" /> : textoDoPorPessoa(linha)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {rodape}
    </section>
  );
}
