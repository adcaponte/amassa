import Link from "next/link";

import { Logo } from "@/components/amassa/logo";
import { CONTEUDO_SITE } from "@/conteudo/site";
import { hrefDoPortfolioPublico, INICIO_DO_SITE } from "@/lib/portfolio/publico/rotas";

// O cabeçalho das páginas do portfólio (quick 261213-2vu, D-08): a marca, que volta ao site completo, e
// "Portfólio", que volta à página dos quatro cartões. Fica no fluxo da página (não fixo): o portfólio é uma
// sequência de galerias, não uma página de âncoras como o site completo.
export function CabecalhoDoPortfolio() {
  return (
    <header data-testid="portfolio-cabecalho" className="border-b border-site-borda bg-site-fundo">
      <div className="mx-auto flex min-h-[var(--altura-barra-site)] max-w-[1080px] flex-wrap items-center justify-between gap-3 px-4">
        <Link
          href={INICIO_DO_SITE}
          aria-label={CONTEUDO_SITE.portfolio.voltarAoSite}
          className="flex min-h-11 items-center gap-2.5 font-titulo-site text-[15px] font-bold whitespace-nowrap text-site-tinta md:text-lg"
        >
          <span aria-hidden="true" className="inline-block h-[34px] w-[34px] shrink-0 rounded-full bg-site-barro" />
          <Logo className="text-site-tinta" />
        </Link>
        <Link
          href={hrefDoPortfolioPublico()}
          className="flex min-h-11 items-center text-[15px] font-semibold text-site-barro hover:text-site-tinta"
        >
          {CONTEUDO_SITE.portfolio.rotuloDoLink}
        </Link>
      </div>
    </header>
  );
}
