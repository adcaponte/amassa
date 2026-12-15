"use client";

import { useEffect, useRef, useState } from "react";

import { CONTEUDO_SITE } from "@/conteudo/site";
import { URL_DO_CLIQUE, urlDaFotoPublica } from "@/lib/indicacoes/publico/rotas";
import { inicialDoNome, reconhecerLoja, relDoLink, type IndicacaoPublica } from "@/lib/indicacoes/publico/regras";

// Uma ETIQUETA de `/indicacoes` (quick 261215-0og; briefing §2, D-07). Clicável inteira: o `<a>` (com o nome)
// estica a área de clique sobre a etiqueta toda por um pseudo-elemento absoluto (`after:`), e o que precisa de
// clique próprio (o cupom) fica por cima, irmão do link — nunca um botão DENTRO do `<a>` (o protótipo fazia isso;
// interativo dentro de interativo é HTML inválido). O link abre a loja em aba nova com o `href` REAL e o `rel` do
// §2. Sem preço e sem logo de loja (§2, §8): a loja é texto.
//
// O clique no link manda um aviso ao contador (D-05) — `sendBeacon`, ou `fetch` com `keepalive` se não houver —
// e NUNCA segura a navegação: sem `preventDefault`, tudo em try/catch. Com o banco fora, a loja abre do mesmo jeito.
// O cupom é um botão que copia o código (sem navegar) e diz por 2 s se copiou.
const ESPERA_DO_COPIADO = 2000;

function registrarClique(id: string): void {
  try {
    const corpo = JSON.stringify({ id });
    const enviou = typeof navigator.sendBeacon === "function" && navigator.sendBeacon(URL_DO_CLIQUE, corpo);
    if (!enviou) {
      void fetch(URL_DO_CLIQUE, {
        method: "POST",
        body: corpo,
        keepalive: true,
        headers: { "Content-Type": "text/plain" },
      }).catch(() => {});
    }
  } catch {
    // O contador é indicativo: falhar aqui nunca atrapalha quem quer ir à loja.
  }
}

async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Sem permissão ou fora de contexto seguro: tenta o caminho antigo abaixo.
  }
  try {
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copiou = document.execCommand("copy");
    document.body.removeChild(area);
    return copiou;
  } catch {
    return false;
  }
}

function BotaoDoCupom({ cupom }: { cupom: string }) {
  const { indicacoes: textos } = CONTEUDO_SITE;
  const [estado, setEstado] = useState<"parado" | "copiado" | "falhou">("parado");
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (relogio.current) clearTimeout(relogio.current);
    },
    [],
  );

  async function copiar() {
    const copiou = await copiarTexto(cupom);
    setEstado(copiou ? "copiado" : "falhou");
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = setTimeout(() => setEstado("parado"), ESPERA_DO_COPIADO);
  }

  const legenda = estado === "copiado" ? textos.copiado : estado === "falhou" ? textos.naoCopiou : textos.copiar;

  return (
    <button
      type="button"
      data-testid="indicacao-cupom"
      aria-label={textos.rotuloCopiarCupom(cupom)}
      onClick={() => void copiar()}
      className="relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-lg border-[1.5px] border-dashed border-site-cerrado bg-transparent py-0.5 pr-1.5 pl-2.5 text-[13px] font-semibold text-site-cerrado focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-barro"
    >
      <span data-testid="indicacao-cupom-texto">{cupom}</span>
      <small aria-live="polite" data-testid="indicacao-cupom-legenda" className="font-medium text-site-tinta-fraca">
        {legenda}
      </small>
    </button>
  );
}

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
          onClick={() => registrarClique(indicacao.id)}
          onAuxClick={(evento) => {
            // O botão do meio do mouse também abre a loja (em outra aba) — e também conta.
            if (evento.button === 1) registrarClique(indicacao.id);
          }}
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
          {indicacao.cupom ? <BotaoDoCupom cupom={indicacao.cupom} /> : null}
        </div>
      </div>

      <span aria-hidden="true" className="pr-1 text-[22px] text-site-barro">
        ↗
      </span>
    </li>
  );
}
