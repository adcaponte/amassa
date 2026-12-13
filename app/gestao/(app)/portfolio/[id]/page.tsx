import { notFound } from "next/navigation";

import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { eventosParaAlbumDeOficina, obterAlbumDaGestao } from "@/lib/portfolio/consultas";
import { hrefDoAlbumPublico } from "@/lib/portfolio/publico/rotas";
import { dataCurta, ehGaleriaFixa, podeRemoverAlbum, ROTULO_DA_SECAO } from "@/lib/portfolio/regras";
import { ROTULO_VOLTAR_PORTFOLIO, TITULO_FOTOS } from "@/lib/portfolio/textos";
import { hrefDoPortfolio } from "@/lib/portfolio/urls";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { EditarAlbum } from "@/components/amassa/portfolio/editar-album";
import { EnviarFotosDoAlbum } from "@/components/amassa/portfolio/enviar-fotos-do-album";
import { GradeDeFotosDoAlbum } from "@/components/amassa/portfolio/grade-de-fotos-do-album";
import { InterruptorNoSite } from "@/components/amassa/portfolio/interruptor-no-site";
import { RemoverAlbum } from "@/components/amassa/portfolio/remover-album";

// `/gestao/portfolio/[id]` (quick 261213-2vu): um álbum — o tipo e a data, "Editar álbum" (oficina e aula),
// "Remover álbum" (só oficina), "Mostrar no site" (D-04), o envio de fotos (câmera ou galeria, várias de uma
// vez — D-06) e as fotos na ordem do álbum (D-07), cada uma com legenda, capa e remover. Id malformado ou
// que não existe → `notFound()`. `exigirUsuario()` é a primeira instrução.
export default async function PaginaAlbumDoPortfolio({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario();
  const { id } = await params;
  const album = await obterAlbumDaGestao(id);
  if (!album) {
    notFound();
  }
  const hoje = hojeEmBrasilia(new Date());
  const eventos = album.tipo === "oficina" ? await eventosParaAlbumDeOficina(hoje, album.evento?.id ?? null) : [];

  return (
    <>
      <CabecalhoPagina titulo={album.titulo} voltar={{ href: hrefDoPortfolio(), rotulo: ROTULO_VOLTAR_PORTFOLIO }}>
        <p data-testid="portfolio-album-tipo" className="text-corpo text-tinta-media w-full md:w-auto">
          {ROTULO_DA_SECAO[album.tipo]}
          {album.data ? ` · ${dataCurta(album.data)}` : null}
        </p>
        <div className="flex flex-wrap gap-2">
          {!ehGaleriaFixa(album.tipo) ? (
            <EditarAlbum
              albumId={album.id}
              tipo={album.tipo}
              titulo={album.titulo}
              data={album.data}
              eventoId={album.evento?.id ?? null}
              eventos={eventos}
            />
          ) : null}
          {podeRemoverAlbum(album.tipo) ? (
            <RemoverAlbum albumId={album.id} titulo={album.titulo} quantidadeDeFotos={album.fotos.length} />
          ) : null}
        </div>
      </CabecalhoPagina>

      <div className="grid grid-cols-1 items-start gap-6 px-6 py-6 md:px-8 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="portfolio-fotos-titulo" className="flex flex-col gap-3 lg:order-1">
          <h2 id="portfolio-fotos-titulo" className="text-titulo text-tinta">
            {TITULO_FOTOS}
          </h2>
          <GradeDeFotosDoAlbum album={album} />
        </section>

        <div className="flex flex-col gap-6 lg:order-2">
          <InterruptorNoSite
            albumId={album.id}
            noSite={album.noSite}
            temFoto={album.fotos.length > 0}
            hrefPublico={hrefDoAlbumPublico(album.tipo, album.id)}
          />
          <EnviarFotosDoAlbum albumId={album.id} hoje={hoje} />
        </div>
      </div>
    </>
  );
}
