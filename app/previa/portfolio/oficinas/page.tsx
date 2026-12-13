import { ListaDeAlbuns } from "@/components/site/portfolio/lista-de-albuns";
import { ErroDoPortfolio } from "@/components/site/portfolio/pagina-do-album";
import { lerPortfolioPublico, type CartaoDeAlbumPublico } from "@/lib/portfolio/publico/consultas";

// `/previa/portfolio/oficinas` (quick 261213-2vu, D-08): a lista de álbuns de Oficinas visíveis no site (ligados e
// com foto — D-11). Sem nenhum, a frase de seção vazia.
//
// As duas linhas abaixo ficam LITERAIS aqui: o Next só lê a configuração de segmento declarada na própria
// página. Estática com ISR (5 min); as ações do Portfólio revalidam o layout na hora. Sem banco, estado de
// erro — nunca tela em branco.
export const dynamic = "force-static";
export const revalidate = 300;

export default async function PaginaDasOficinasNoSite() {
  let albuns: CartaoDeAlbumPublico[];
  try {
    albuns = await lerPortfolioPublico();
  } catch (erro) {
    console.error("Falha ao ler a lista de Oficinas do portfólio público:", erro);
    return <ErroDoPortfolio />;
  }
  return <ListaDeAlbuns tipo="oficina" albuns={albuns.filter((album) => album.tipo === "oficina")} />;
}
