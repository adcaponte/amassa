import Link from "next/link";

import type { AlbumNaLista } from "@/lib/portfolio/consultas";
import { dataCurta } from "@/lib/portfolio/regras";
import { SELO_NO_SITE, SELO_SO_NA_GESTAO, TEXTO_SEM_FOTO, textoQuantasFotos } from "@/lib/portfolio/textos";
import { hrefDoAlbum, urlDaFotoDoPortfolio } from "@/lib/portfolio/urls";

// O cartão de um álbum na página "Portfólio" da gestão (quick 261213-2vu): a capa (a marcada; senão a mais
// recente) pela rota autenticada, o título, a data (oficina), "N fotos" e o selo "No site"/"Só na gestão".
export function CartaoDeAlbumDaGestao({ album }: { album: AlbumNaLista }) {
  return (
    <Link
      href={hrefDoAlbum(album.id)}
      data-testid="portfolio-album"
      data-album-id={album.id}
      className="hover:bg-superficie-2 focus-visible:ring-ring border-borda bg-superficie flex flex-col gap-2 rounded-lg border p-2 focus-visible:ring-2 focus-visible:outline-none"
    >
      {album.capaFotoId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={urlDaFotoDoPortfolio(album.capaFotoId)}
          alt=""
          loading="lazy"
          className="border-borda bg-superficie-2 aspect-square w-full rounded-md border object-cover"
        />
      ) : (
        <span className="border-borda bg-superficie-2 text-tinta-fraca text-apoio flex aspect-square w-full items-center justify-center rounded-md border">
          {TEXTO_SEM_FOTO}
        </span>
      )}
      <span className="text-corpo text-tinta font-semibold [overflow-wrap:anywhere]">{album.titulo}</span>
      <span className="text-apoio text-tinta-fraca tabular-nums">
        {album.data ? `${dataCurta(album.data)} · ` : null}
        {textoQuantasFotos(album.quantidadeDeFotos)}
      </span>
      <span
        data-testid="portfolio-album-selo"
        className={
          album.noSite
            ? "text-apoio bg-sucesso-fundo text-sucesso w-fit rounded-full px-2 py-0.5 font-semibold"
            : "text-apoio bg-superficie-2 text-tinta-media w-fit rounded-full px-2 py-0.5"
        }
      >
        {album.noSite ? SELO_NO_SITE : SELO_SO_NA_GESTAO}
      </span>
    </Link>
  );
}
