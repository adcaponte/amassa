import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CabecalhoDoPortfolio } from "@/components/site/portfolio/cabecalho-do-portfolio";
import { PularParaOConteudo } from "@/components/site/pular-para-o-conteudo";
import { Rodape } from "@/components/site/rodape";
import { MARCA } from "@/conteudo/marca";
import { CONTEUDO_SITE } from "@/conteudo/site";
import { urlDoSite } from "@/lib/site/url";

// O PORTFÓLIO PÚBLICO (quick 261213-2vu, D-08): a moldura de todas as páginas de `/previa/portfolio`. Mora na
// prévia enquanto a raiz mostra a tela em construção, com as mesmas três camadas do site completo guardado:
// `noindex, nofollow` aqui (vale para toda página abaixo), `Disallow: /previa` em `app/robots.ts` e fora de
// `app/sitemap.ts`. O link para cá sai só do site completo (barra de cima e rodapé) — a raiz em construção não
// tem link nenhum.
//
// Este layout é também o alvo do `revalidatePath(PREFIXO_PUBLICO_DO_PORTFOLIO, "layout")` das ações do
// Portfólio (`lib/portfolio/acoes.ts`): revalidar o layout renova as páginas estáticas (ISR) de baixo dele.
export const metadata: Metadata = {
  title: `${CONTEUDO_SITE.portfolio.titulo} — ${MARCA.nome}`,
  description: CONTEUDO_SITE.portfolio.introducao,
  metadataBase: new URL(urlDoSite()),
  robots: { index: false, follow: false },
};

export default function LayoutDoPortfolio({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-site-fundo text-site-tinta">
      <PularParaOConteudo />
      <CabecalhoDoPortfolio />
      <main id="conteudo" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Rodape comLinkDoPortfolio />
    </div>
  );
}
