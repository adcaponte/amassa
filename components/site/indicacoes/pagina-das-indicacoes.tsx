import Link from "next/link";

import { BotaoWhatsapp } from "@/components/site/botao-whatsapp";
import { ImagemDoSite } from "@/components/site/imagem-do-site";
import { CONTEUDO_SITE } from "@/conteudo/site";
import type { IndicacaoPublica } from "@/lib/indicacoes/publico/regras";

import { ListaDeIndicacoes } from "./lista-de-indicacoes";

// A página pública `/indicacoes` (quick 261215-0og; briefing §2 e o protótipo, vista "Indicações"): a logo
// (levando para `/`), o título e a frase — SEM caixa de aviso (pedido do Theo, 15/12) —, a lista e o rodapé.
// Componente de servidor, sem estado e sem leitura: os dados chegam de `app/indicacoes/page.tsx` (ISR, a
// terceira exceção nomeada da cerca do site). `indicacoes === null` é o estado "indisponível" (o build sem banco).
//
// A logo é PNG preto sobre BRANCO e o fundo do site é areia: `mix-blend-multiply` no contêiner (o mesmo truque
// da tela em construção), na proporção exata do arquivo (794×761).
export function PaginaDasIndicacoes({ indicacoes }: { indicacoes: IndicacaoPublica[] | null }) {
  const { indicacoes: textos, contato, rodape } = CONTEUDO_SITE;
  const instagramPreenchido = contato.instagramUsuario.trim().length > 0;

  return (
    <div data-testid="site-indicacoes" className="min-h-dvh bg-site-fundo text-site-tinta">
      <main id="conteudo" className="mx-auto w-full max-w-[640px] px-[18px] pt-7 pb-10">
        <header className="text-center">
          <Link
            href="/"
            aria-label={textos.rotuloDaLogo}
            data-testid="indicacoes-logo"
            className="mx-auto block w-[120px] rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-barro"
          >
            <span className="relative mx-auto block aspect-[794/761] w-[120px] mix-blend-multiply">
              <ImagemDoSite slot="logo" prioridade sizes="120px" />
            </span>
          </Link>
          <h1 className="mt-3.5 mb-2 font-titulo-site text-[32px] leading-[1.08] font-semibold md:text-[42px]">
            {textos.titulo}
          </h1>
          <p className="mx-auto max-w-[34em] text-[16.5px] leading-relaxed text-site-tinta-fraca">{textos.descricao}</p>
        </header>

        {indicacoes === null ? (
          <p data-testid="indicacoes-indisponivel" className="py-8 text-center text-site-tinta-fraca">
            {textos.indisponivel}
          </p>
        ) : indicacoes.length === 0 ? (
          <p data-testid="indicacoes-vazio" className="py-8 text-center text-site-tinta-fraca">
            {textos.vazio}
          </p>
        ) : (
          <ListaDeIndicacoes indicacoes={indicacoes} />
        )}

        <footer
          data-testid="indicacoes-rodape"
          className="mt-9 border-t border-site-borda pt-5 text-center text-[14px] text-site-tinta-fraca"
        >
          <p>{textos.perguntaDoRodape}</p>
          <BotaoWhatsapp
            mensagem="indicacoes"
            rotulo={textos.rotuloDoWhatsapp}
            className="mt-2 mb-3 inline-flex min-h-11 items-center justify-center rounded-full bg-site-cerrado px-5 text-[16px] font-semibold text-white"
          />
          <p>{rodape.linha}</p>
          <p className="flex flex-wrap items-center justify-center gap-x-4">
            {instagramPreenchido ? (
              <a
                href={contato.instagramUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 items-center text-site-barro underline"
              >
                {contato.instagramUsuario}
              </a>
            ) : null}
            <Link href="/privacidade" className="inline-flex min-h-11 items-center text-site-barro underline">
              Privacidade
            </Link>
          </p>
        </footer>
      </main>
    </div>
  );
}
