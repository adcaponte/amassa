import { notFound } from "next/navigation";

import { ErroDoPortfolio, PaginaDoAlbum } from "@/components/site/portfolio/pagina-do-album";
import { lerGaleriaFixaPublica, type AlbumPublico } from "@/lib/portfolio/publico/consultas";

// `/previa/portfolio/pecas` (quick 261213-2vu, D-08): a galeria de Peças — a seção É o álbum. Só se o álbum
// está com "Mostrar no site" ligado e tem foto (D-11); senão 404.
//
// As duas linhas abaixo ficam LITERAIS aqui: o Next só lê a configuração de segmento declarada na própria
// página. Estática com ISR (5 min); as ações do Portfólio revalidam o layout na hora. Sem banco, estado de
// erro — nunca tela em branco.
export const dynamic = "force-static";
export const revalidate = 300;

export default async function PaginaDasPecasNoSite() {
  let album: AlbumPublico | null;
  try {
    album = await lerGaleriaFixaPublica("pecas");
  } catch (erro) {
    console.error("Falha ao ler a galeria de Peças do portfólio público:", erro);
    return <ErroDoPortfolio />;
  }
  if (!album) {
    notFound();
  }
  return <PaginaDoAlbum album={album} />;
}
