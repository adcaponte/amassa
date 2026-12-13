import { ExternalLink } from "lucide-react";

import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { eventosParaAlbumDeOficina, listarAlbunsDaGestao, turmasParaPortfolio } from "@/lib/portfolio/consultas";
import { hrefDoPortfolioPublico } from "@/lib/portfolio/publico/rotas";
import { DESCRICAO_PORTFOLIO, ROTULO_VER_PORTFOLIO_NO_SITE, TITULO_PORTFOLIO } from "@/lib/portfolio/textos";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { SecoesDoPortfolio } from "@/components/amassa/portfolio/secoes-do-portfolio";

// `/gestao/portfolio` (quick 261213-2vu, D-02): o Portfólio — item próprio do menu lateral, depois de Agenda
// (no celular, pelo Início; nunca na barra de baixo). As quatro seções (`secoes-do-portfolio.tsx`): Oficinas,
// Aulas (uma linha por turma), Pinturas e Peças; e o link "Ver o portfólio no site" (nova aba).
// `exigirUsuario()` é a primeira instrução.
export default async function PaginaPortfolio() {
  await exigirUsuario();
  const hoje = hojeEmBrasilia(new Date());
  const [albuns, turmas, eventos] = await Promise.all([
    listarAlbunsDaGestao(),
    turmasParaPortfolio(),
    eventosParaAlbumDeOficina(hoje),
  ]);

  return (
    <>
      <CabecalhoPagina titulo={TITULO_PORTFOLIO}>
        <a
          href={hrefDoPortfolioPublico()}
          target="_blank"
          rel="noopener"
          data-testid="portfolio-ver-site"
          className="text-acento inline-flex min-h-[44px] items-center gap-1 font-semibold underline underline-offset-2"
        >
          {ROTULO_VER_PORTFOLIO_NO_SITE}
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
      </CabecalhoPagina>
      <div className="flex flex-col gap-6 px-6 py-6 md:px-8">
        <p className="text-corpo text-tinta-media max-w-3xl">{DESCRICAO_PORTFOLIO}</p>
        <SecoesDoPortfolio
          oficinas={albuns.filter((album) => album.tipo === "oficina")}
          albunsDeAula={albuns.filter((album) => album.tipo === "aula")}
          turmas={turmas}
          pinturas={albuns.find((album) => album.tipo === "pinturas") ?? null}
          pecas={albuns.find((album) => album.tipo === "pecas") ?? null}
          eventos={eventos}
        />
      </div>
    </>
  );
}
