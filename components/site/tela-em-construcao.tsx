import Link from "next/link";

import { BotaoWhatsapp } from "@/components/site/botao-whatsapp";
import { ImagemDoSite } from "@/components/site/imagem-do-site";
import { CONTEUDO_SITE } from "@/conteudo/site";
import { CAMINHO_DAS_INDICACOES } from "@/lib/indicacoes/publico/rotas";
import { rotuloTelefoneDoZap } from "@/lib/site/whatsapp";

// Quick 261123-w5l (23/11/2026): a raiz do site enquanto o espaço não abre — uma tela só, com a logo e
// o aviso do Theo. Sem barra superior, sem barra inferior fixa, sem a faixa amarela (a tela inteira já
// é o aviso) e sem "Pular para o conteúdo" (não há navegação antes do conteúdo para pular).
//
// Componente de servidor, sem estado, e sem nenhum import que alcance banco ou sessão: a raiz é
// `force-static` sem dado nenhum (tests/unit/site-isolamento.test.ts prova o grafo, e
// scripts/testar-site-sem-banco.mjs prova de fora, com o Postgres parado).
//
// Os textos moram em `CONTEUDO_SITE.emConstrucao`; o telefone exibido é derivado do `zap` (D-28), o
// mesmo número que o botão abre. "Privacidade" é o mesmo rótulo do `Rodape` do site completo.
//
// A logo é PNG preto sobre BRANCO e o fundo do site é areia: `mix-blend-multiply` no contêiner faz o
// branco sumir no fundo e o preto ficar, sem desenhar a borda de um cartão. O contêiner tem a
// proporção exata do arquivo (794×761), então o `fill` + `object-cover` do `ImagemDoSite` não corta nada.
//
// Quick 261215-0og (15/12/2026, D-14): ao lado do WhatsApp, "Nossas indicações" leva a `/indicacoes` (pública e
// indexável). Mesma altura e arredondamento do WhatsApp, contornado em barro; os dois quebram em linha no celular
// estreito. O caminho vem de `lib/indicacoes/publico/rotas.ts`, módulo puro sem import — a raiz continua sem dado.
export function TelaEmConstrucao() {
  const { emConstrucao, contato, rodape } = CONTEUDO_SITE;
  const telefone = rotuloTelefoneDoZap(CONTEUDO_SITE.zap);
  const instagramPreenchido = contato.instagramUsuario.trim().length > 0;

  return (
    <div
      data-testid="site-em-construcao"
      className="flex min-h-dvh flex-col bg-site-fundo px-5 text-site-tinta"
    >
      <main id="conteudo" className="flex flex-1 items-center justify-center py-10">
        <div className="mx-auto flex w-full max-w-[34em] flex-col items-center text-center">
          <div className="relative mx-auto aspect-[794/761] w-[220px] mix-blend-multiply md:w-[300px]">
            <ImagemDoSite slot="logo" prioridade sizes="(min-width: 768px) 300px, 220px" />
          </div>

          <h1 className="mt-8 font-titulo-site text-[28px] leading-tight font-semibold text-site-tinta md:text-[36px]">
            {emConstrucao.titulo}
          </h1>

          <p className="mt-4 text-[17px] leading-relaxed">{emConstrucao.corpo}</p>

          {/* D-32: campo vazio não vai ao ar — um `zap` fora do formato devolve rótulo vazio, e a
              frase inteira some em vez de terminar em "pelo ." */}
          {telefone.length > 0 ? (
            <p data-testid="site-em-construcao-telefone" className="mt-4 text-[17px] leading-relaxed">
              {emConstrucao.antesDoTelefone} <strong className="font-semibold whitespace-nowrap">{telefone}</strong>.
            </p>
          ) : null}

          <div className="mt-7 flex flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2.5">
              <BotaoWhatsapp
                mensagem="emConstrucao"
                rotulo={emConstrucao.rotuloDoBotao}
                className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-site-cerrado px-[22px] text-[16px] font-semibold text-white"
              />
              <Link
                href={CAMINHO_DAS_INDICACOES}
                data-testid="site-em-construcao-indicacoes"
                className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-site-barro px-[22px] text-[16px] font-semibold text-site-barro hover:bg-site-barro hover:text-white"
              >
                {emConstrucao.rotuloDasIndicacoes}
              </Link>
            </div>
            {instagramPreenchido ? (
              <a
                href={contato.instagramUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 items-center text-[16px] text-site-barro underline"
              >
                {contato.instagramUsuario}
              </a>
            ) : null}
          </div>
        </div>
      </main>

      <footer
        data-testid="site-em-construcao-rodape"
        className="border-t border-site-borda py-4 text-center text-[14px] text-site-tinta-fraca"
      >
        <p>{rodape.linha}</p>
        <p>
          <Link href="/privacidade" className="inline-flex min-h-11 items-center text-site-tinta-fraca underline">
            Privacidade
          </Link>
        </p>
      </footer>
    </div>
  );
}
