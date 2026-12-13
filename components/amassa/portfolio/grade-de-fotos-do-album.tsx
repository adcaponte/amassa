import { ImageOff } from "lucide-react";

import type { AlbumDaGestao } from "@/lib/portfolio/consultas";
import { dataCurta } from "@/lib/portfolio/regras";
import { altDaFotoNaGestao, TEXTO_ALBUM_SEM_FOTOS } from "@/lib/portfolio/textos";
import { urlDaFotoDoPortfolio } from "@/lib/portfolio/urls";

// As fotos de um álbum na gestão (quick 261213-2vu), já na ordem do álbum (D-07: data da foto, da mais nova
// para a mais antiga). Cada foto pela rota autenticada da gestão — serve qualquer foto, ligada ou não ao site.
export function GradeDeFotosDoAlbum({ album }: { album: AlbumDaGestao }) {
  if (album.fotos.length === 0) {
    return (
      <div
        data-testid="portfolio-album-sem-fotos"
        className="bg-superficie border-borda text-tinta-fraca flex flex-col items-center gap-2 rounded-lg border px-4 py-10 text-center"
      >
        <ImageOff aria-hidden="true" className="size-6" />
        <p className="text-corpo">{TEXTO_ALBUM_SEM_FOTOS}</p>
      </div>
    );
  }

  return (
    <ul data-testid="portfolio-grade" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {album.fotos.map((foto) => (
        <li key={foto.id} data-testid="portfolio-foto" data-foto-id={foto.id} className="flex flex-col gap-1">
          <a
            href={urlDaFotoDoPortfolio(foto.id)}
            target="_blank"
            rel="noopener"
            className="focus-visible:ring-ring block rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            {/* `<img>` puro: a rota autenticada já serve a foto tratada (até 1600 px). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urlDaFotoDoPortfolio(foto.id)}
              alt={altDaFotoNaGestao(album.titulo, foto.legenda)}
              width={foto.larguraPx ?? undefined}
              height={foto.alturaPx ?? undefined}
              loading="lazy"
              className="border-borda bg-superficie-2 aspect-square w-full overflow-hidden rounded-md border object-cover"
            />
          </a>
          <p className="text-apoio text-tinta-fraca tabular-nums">{dataCurta(foto.dataDaFoto)}</p>
          {foto.legenda ? <p className="text-apoio text-tinta [overflow-wrap:anywhere]">{foto.legenda}</p> : null}
        </li>
      ))}
    </ul>
  );
}
