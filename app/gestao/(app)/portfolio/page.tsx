import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { eventosParaAlbumDeOficina, listarAlbunsDeOficina } from "@/lib/portfolio/consultas";
import {
  APOIO_SECAO_OFICINAS,
  DESCRICAO_PORTFOLIO,
  TITULO_PORTFOLIO,
  TITULO_SECAO_OFICINAS,
  TITULO_VAZIO_OFICINAS,
} from "@/lib/portfolio/textos";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { CartaoDeAlbumDaGestao } from "@/components/amassa/portfolio/cartao-de-album";
import { NovoAlbumDeOficina } from "@/components/amassa/portfolio/novo-album-de-oficina";

// `/gestao/portfolio` (quick 261213-2vu, D-02): o Portfólio — item próprio do menu lateral, depois de Agenda.
// Os álbuns das oficinas (capa, título, data, quantas fotos, selo "No site"/"Só na gestão") e o "Novo álbum
// de oficina". `exigirUsuario()` é a primeira instrução.
export default async function PaginaPortfolio() {
  await exigirUsuario();
  const hoje = hojeEmBrasilia(new Date());
  const [oficinas, eventos] = await Promise.all([listarAlbunsDeOficina(), eventosParaAlbumDeOficina(hoje)]);

  return (
    <>
      <CabecalhoPagina titulo={TITULO_PORTFOLIO}>
        <p className="text-corpo text-tinta-media w-full">{DESCRICAO_PORTFOLIO}</p>
      </CabecalhoPagina>
      <div className="flex flex-col gap-8 px-6 py-6 md:px-8">
        <section aria-labelledby="portfolio-oficinas-titulo" data-testid="portfolio-secao-oficina" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="portfolio-oficinas-titulo" className="text-titulo text-tinta">
                {TITULO_SECAO_OFICINAS}
              </h2>
              <p className="text-apoio text-tinta-fraca">{APOIO_SECAO_OFICINAS}</p>
            </div>
            <NovoAlbumDeOficina eventos={eventos} />
          </div>
          {oficinas.length === 0 ? (
            <p data-testid="portfolio-oficinas-vazio" className="text-corpo text-tinta-fraca">
              {TITULO_VAZIO_OFICINAS}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {oficinas.map((album) => (
                <li key={album.id}>
                  <CartaoDeAlbumDaGestao album={album} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
