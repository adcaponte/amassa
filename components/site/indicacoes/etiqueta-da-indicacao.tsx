"use client";

import { useState } from "react";

import { CONTEUDO_SITE } from "@/conteudo/site";
import { urlDaFotoPublica } from "@/lib/indicacoes/publico/rotas";
import { inicialDoNome, reconhecerLoja, relDoLink, type IndicacaoPublica } from "@/lib/indicacoes/publico/regras";

// Uma ETIQUETA de `/indicacoes` (quick 261215-0og; briefing §2, D-07). Clicável inteira: o `<a>` (com o nome)
// estica a área de clique sobre a etiqueta toda por um pseudo-elemento absoluto (`after:`), e o que precisa de
// clique próprio (o cupom) fica por cima, irmão do link — nunca um botão DENTRO do `<a>` (o protótipo fazia isso;
// interativo dentro de interativo é HTML inválido). O link abre a loja em aba nova com o `href` REAL e o `rel` do
// §2. Sem preço e sem logo de loja (§2, §8): a loja é texto.
export function EtiquetaDaIndicacao({ indicacao }: { indicacao: IndicacaoPublica }) {
  const { indicacoes: textos } = CONTEUDO_SITE;
  const loja = reconhecerLoja(indicacao.url);
  // A foto (D-06) mora por cima da inicial; se não carregar (escondida há pouco, arquivo sumido), sai e a inicial
  // aparece — nunca o ícone de imagem quebrada.
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const mostrarFoto = indicacao.fotoId !== null && !fotoFalhou;

  return (
    <li
      data-testid="indicacao-etiqueta"
      data-indicacao-id={indicacao.id}
      className={`relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border bg-site-papel p-3 transition-shadow hover:shadow-md motion-reduce:transition-none ${
        indicacao.fixada ? "border-site-barro-claro" : "border-site-borda"
      }`}
    >
      <span
        aria-hidden="true"
        className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-site-areia font-titulo-site text-[22px] font-semibold text-site-tinta"
      >
        {inicialDoNome(indicacao.titulo)}
        {mostrarFoto && indicacao.fotoId ? (
          // A foto já sai do servidor em 480 px quadrados; o otimizador do Next não acrescenta nada.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={urlDaFotoPublica(indicacao.fotoId)}
            alt=""
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
            data-testid="indicacao-foto"
            onError={() => setFotoFalhou(true)}
            className="absolute inset-0 size-full object-cover"
          />
        ) : null}
      </span>

      <div className="min-w-0">
        <a
          href={indicacao.url}
          target="_blank"
          rel={relDoLink(indicacao.afiliado)}
          data-testid="indicacao-link"
          className="text-[16.5px] leading-snug font-semibold break-words text-site-tinta outline-none after:absolute after:inset-0 after:rounded-[14px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-site-barro"
        >
          {indicacao.titulo}
        </a>
        {indicacao.nota ? (
          <p className="mt-0.5 text-[14.5px] leading-snug break-words text-site-tinta-fraca">{indicacao.nota}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {loja ? (
            <span
              data-testid="indicacao-loja"
              className="rounded-full bg-site-areia px-2.5 py-0.5 text-[12.5px] font-semibold break-all text-site-tinta"
            >
              {loja.nome}
            </span>
          ) : null}
          {indicacao.afiliado ? (
            <span
              data-testid="indicacao-selo-afiliado"
              className="rounded-full border border-site-borda px-2 py-px text-[12px] text-site-tinta-fraca"
            >
              {textos.seloAfiliado}
            </span>
          ) : null}
          {indicacao.cupom ? (
            <span
              data-testid="indicacao-cupom-texto"
              className="rounded-lg border-[1.5px] border-dashed border-site-cerrado px-2 py-0.5 text-[13px] font-semibold text-site-cerrado"
            >
              {indicacao.cupom}
            </span>
          ) : null}
        </div>
      </div>

      <span aria-hidden="true" className="pr-1 text-[22px] text-site-barro">
        ↗
      </span>
    </li>
  );
}
