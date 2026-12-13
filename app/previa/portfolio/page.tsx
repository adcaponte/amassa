import { CartaoDeAlbum } from "@/components/site/portfolio/cartao-de-album";
import { ErroDoPortfolio } from "@/components/site/portfolio/pagina-do-album";
import { CONTEUDO_SITE } from "@/conteudo/site";
import { lerPortfolioPublico, type CartaoDeAlbumPublico } from "@/lib/portfolio/publico/consultas";
import {
  albumComFotoMaisNova,
  cartoesVisiveisDoPortfolio,
  hrefDaSecaoPublica,
  ROTULO_DA_SECAO,
} from "@/lib/portfolio/publico/rotas";

// `/previa/portfolio` (quick 261213-2vu, D-08): os quatro cartões — Oficinas, Aulas, Pinturas, Peças — cada um
// com a capa do álbum da foto mais nova da seção. Seção sem álbum visível (ligado E com foto — D-11) não
// aparece; nenhuma visível, a frase de vazio.
//
// As duas linhas abaixo ficam LITERAIS aqui: o Next só lê a configuração de segmento declarada na própria
// página. Estática com ISR (5 min); as ações do Portfólio revalidam o layout na hora. Sem banco, estado de
// erro — nunca tela em branco.
export const dynamic = "force-static";
export const revalidate = 300;

export default async function PaginaDoPortfolioNoSite() {
  let albuns: CartaoDeAlbumPublico[];
  try {
    albuns = await lerPortfolioPublico();
  } catch (erro) {
    console.error("Falha ao ler o portfólio público:", erro);
    return <ErroDoPortfolio />;
  }
  const visiveis = cartoesVisiveisDoPortfolio(
    albuns.map((album) => ({ tipo: album.tipo, noSite: true, quantidadeDeFotos: album.quantidadeDeFotos })),
  );

  return (
    <section className="mx-auto flex max-w-[1080px] flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 data-testid="portfolio-publico-titulo" className="font-titulo-site text-3xl font-semibold text-site-tinta">
          {CONTEUDO_SITE.portfolio.titulo}
        </h1>
        <p className="text-site-tinta-media">{CONTEUDO_SITE.portfolio.introducao}</p>
      </header>
      {visiveis.length === 0 ? (
        <p data-testid="portfolio-publico-vazio" className="text-site-tinta-media">
          {CONTEUDO_SITE.portfolio.vazio}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-6 min-[480px]:grid-cols-2">
          {visiveis.map((tipo) => {
            const capa = albumComFotoMaisNova(albuns.filter((album) => album.tipo === tipo))?.capa ?? null;
            return (
              <li key={tipo}>
                <CartaoDeAlbum
                  href={hrefDaSecaoPublica(tipo)}
                  titulo={ROTULO_DA_SECAO[tipo]}
                  capa={capa}
                  testId={`portfolio-publico-secao-${tipo}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
