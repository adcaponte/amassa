import Link from "next/link";

import { CONTEUDO_SITE } from "@/conteudo/site";
import type { AlbumPublico } from "@/lib/portfolio/publico/consultas";
import { dataCurta, hrefDaSecaoPublica, ROTULO_DA_SECAO } from "@/lib/portfolio/publico/rotas";

import { GaleriaDeFotos } from "./galeria-de-fotos";

// Uma página de álbum no site (quick 261213-2vu, D-08): a volta à seção, o título, a data (oficina) e a
// galeria. Aulas com cabeçalho por mês (D-07). Pinturas e Peças usam esta mesma página, sem volta própria
// (a seção É o álbum).
export function PaginaDoAlbum({ album }: { album: AlbumPublico }) {
  const comVolta = album.tipo === "oficina" || album.tipo === "aula";
  return (
    <article className="mx-auto flex max-w-[1080px] flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        {comVolta ? (
          <Link
            href={hrefDaSecaoPublica(album.tipo)}
            className="flex min-h-11 w-fit items-center text-sm font-semibold text-site-barro underline"
          >
            {ROTULO_DA_SECAO[album.tipo]}
          </Link>
        ) : null}
        <h1 data-testid="portfolio-publico-titulo" className="font-titulo-site text-3xl font-semibold text-site-tinta">
          {album.titulo}
        </h1>
        {album.data ? <p className="text-site-tinta-media">{dataCurta(album.data)}</p> : null}
      </header>
      <GaleriaDeFotos titulo={album.titulo} fotos={album.fotos} porMes={album.tipo === "aula"} />
    </article>
  );
}

// O estado de erro das páginas do portfólio (banco fora): nunca tela em branco.
export function ErroDoPortfolio() {
  return (
    <div className="mx-auto flex max-w-[1080px] flex-col gap-2 px-4 py-16 text-center">
      <p data-testid="portfolio-publico-erro" role="alert" className="text-site-tinta-media">
        {CONTEUDO_SITE.portfolio.erro}
      </p>
    </div>
  );
}
