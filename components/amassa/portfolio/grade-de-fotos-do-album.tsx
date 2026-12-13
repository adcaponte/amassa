import { ImageOff } from "lucide-react";

import type { AlbumDaGestao } from "@/lib/portfolio/consultas";
import { agruparFotosPorMes } from "@/lib/portfolio/regras";
import { TEXTO_ALBUM_SEM_FOTOS } from "@/lib/portfolio/textos";

import { FotoDoAlbum } from "./foto-do-album";

// As fotos de um álbum na gestão (quick 261213-2vu), já na ordem do álbum (D-07: data da foto, da mais nova
// para a mais antiga). Aulas com cabeçalho por mês, como no site. Cada foto pela rota autenticada da gestão —
// serve qualquer foto, ligada ou não ao site — com legenda, capa e remover (`foto-do-album.tsx`).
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

  const grupos =
    album.tipo === "aula"
      ? agruparFotosPorMes(album.fotos)
      : [{ chave: "todas", rotulo: null as string | null, fotos: album.fotos }];

  return (
    <div data-testid="portfolio-grade" className="flex flex-col gap-6">
      {grupos.map((grupo) => (
        <div key={grupo.chave} className="flex flex-col gap-3">
          {grupo.rotulo ? (
            <h3 data-testid="portfolio-grade-mes" className="text-corpo text-tinta font-semibold">
              {grupo.rotulo}
            </h3>
          ) : null}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {grupo.fotos.map((foto) => (
              <FotoDoAlbum
                key={foto.id}
                tituloDoAlbum={album.titulo}
                foto={foto}
                ehCapa={foto.id === album.capaFotoId}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
