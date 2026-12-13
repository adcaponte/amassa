import { notFound } from "next/navigation";

import { ErroDoPortfolio, PaginaDoAlbum } from "@/components/site/portfolio/pagina-do-album";
import { lerAlbumPublico, type AlbumPublico } from "@/lib/portfolio/publico/consultas";

// `/previa/portfolio/aulas/[id]` (quick 261213-2vu, D-08): a galeria de UMA turma, com as fotos
// por mês (D-07) — só se o álbum está com "Mostrar no site" ligado e tem foto (D-11); senão 404, igual a álbum
// que não existe. O id é o uuid do álbum (sem slug: o portfólio está noindex; slug fica para a volta à raiz).
//
// As três linhas abaixo ficam LITERAIS aqui: o Next só lê a configuração de segmento declarada na própria
// página. Estática com ISR (5 min), gerada no primeiro pedido (`generateStaticParams` vazio); as ações do
// Portfólio revalidam o layout na hora. Sem banco, estado de erro — nunca tela em branco.
export const dynamic = "force-static";
export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

export default async function PaginaDaTurmaNoSite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let album: AlbumPublico | null;
  try {
    album = await lerAlbumPublico(id, "aula");
  } catch (erro) {
    console.error("Falha ao ler um álbum de aula do portfólio público:", erro);
    return <ErroDoPortfolio />;
  }
  if (!album) {
    notFound();
  }
  return <PaginaDoAlbum album={album} />;
}
