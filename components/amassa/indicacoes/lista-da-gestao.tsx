"use client";

import { useState } from "react";

import type { IndicacaoNaGestao } from "@/lib/indicacoes/consultas";
import {
  NOTA_DE_RODAPE,
  ROTULO_NOVA_INDICACAO,
  subtituloDasIndicacoes,
  TAG_AFILIADO,
  TAG_FIXADA,
  TEXTO_VAZIO,
  textoDoCupom,
  TITULO_INDICACOES,
} from "@/lib/indicacoes/textos";
import { Button } from "@/components/ui/button";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";

import { FolhaDaIndicacao } from "./folha-da-indicacao";

// A GESTÃO das indicações (quick 261215-0og; o protótipo, vista "Gestão"): o cabeçalho com "+ Nova indicação", a
// lista na ordem do site e a nota de rodapé. A folha de criar mora aqui (um estado só, `key` nova a cada abertura).
export function GestaoDasIndicacoes({
  indicacoes,
  tiposUsados,
  dominio,
}: {
  indicacoes: IndicacaoNaGestao[];
  tiposUsados: string[];
  dominio: string;
}) {
  const [folha, setFolha] = useState<{ chave: number; indicacao: IndicacaoNaGestao | null } | null>(null);

  return (
    <>
      <CabecalhoPagina titulo={TITULO_INDICACOES}>
        <Button
          type="button"
          data-testid="indicacoes-nova"
          onClick={() => setFolha({ chave: Date.now(), indicacao: null })}
          className="min-h-[44px]"
        >
          {ROTULO_NOVA_INDICACAO}
        </Button>
      </CabecalhoPagina>

      <div className="flex flex-col gap-4 px-4 py-6 md:px-8">
        <p className="text-apoio text-tinta-fraca">{subtituloDasIndicacoes(dominio)}</p>

        {indicacoes.length === 0 ? (
          <p
            data-testid="indicacoes-vazio-gestao"
            className="border-borda-forte text-tinta-fraca rounded-xl border border-dashed p-7 text-center"
          >
            {TEXTO_VAZIO}
          </p>
        ) : (
          <ul data-testid="indicacoes-lista" className="flex flex-col gap-2">
            {indicacoes.map((indicacao) => (
              <li
                key={indicacao.id}
                data-testid="indicacao-linha"
                data-indicacao-id={indicacao.id}
                className={`bg-superficie border-borda grid grid-cols-[minmax(0,1fr)] items-center gap-2.5 rounded-xl border px-3 py-2.5 ${
                  indicacao.mostrarNoSite ? "" : "opacity-60"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-corpo text-tinta font-semibold break-words">{indicacao.titulo}</p>
                  <p className="text-apoio text-tinta-fraca mt-0.5 flex flex-wrap gap-x-2.5 gap-y-1">
                    <span>{indicacao.tipo}</span>
                    {indicacao.loja ? <span className="break-all">{indicacao.loja.nome}</span> : null}
                    {indicacao.afiliado ? (
                      <span className="bg-superficie-2 text-tinta-media rounded-full px-2 text-xs font-semibold">
                        {TAG_AFILIADO}
                      </span>
                    ) : null}
                    {indicacao.fixada ? (
                      <span className="bg-acento-fundo text-tinta rounded-full px-2 text-xs font-semibold">{TAG_FIXADA}</span>
                    ) : null}
                    {indicacao.cupom ? <span>{textoDoCupom(indicacao.cupom)}</span> : null}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="text-apoio text-tinta-fraca">{NOTA_DE_RODAPE}</p>
      </div>

      {folha ? (
        <FolhaDaIndicacao
          key={folha.chave}
          aberta
          aoFechar={() => setFolha(null)}
          indicacao={folha.indicacao}
          tiposUsados={tiposUsados}
        />
      ) : null}
    </>
  );
}
