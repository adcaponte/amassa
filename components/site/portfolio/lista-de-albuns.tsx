import { CONTEUDO_SITE } from "@/conteudo/site";
import type { CartaoDeAlbumPublico } from "@/lib/portfolio/publico/consultas";
import { hrefDoAlbumPublico, ordenarAlbunsDaSecao, ROTULO_DA_SECAO } from "@/lib/portfolio/publico/rotas";

import { CartaoDeAlbum } from "./cartao-de-album";

// A lista de álbuns de uma seção no site (quick 261213-2vu, D-08): Oficinas (pela data, da mais recente) e
// Aulas (pelo título). Sem álbum visível, a frase de seção vazia — nunca tela em branco.
export function ListaDeAlbuns({ tipo, albuns }: { tipo: "oficina" | "aula"; albuns: CartaoDeAlbumPublico[] }) {
  const ordenados = ordenarAlbunsDaSecao(albuns);
  return (
    <section className="mx-auto flex max-w-[1080px] flex-col gap-6 px-4 py-8">
      <h1 data-testid="portfolio-publico-titulo" className="font-titulo-site text-3xl font-semibold text-site-tinta">
        {ROTULO_DA_SECAO[tipo]}
      </h1>
      {ordenados.length === 0 ? (
        <p data-testid="portfolio-publico-vazio" className="text-site-tinta-media">
          {CONTEUDO_SITE.portfolio.secaoVazia}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-6 min-[480px]:grid-cols-2 md:grid-cols-3">
          {ordenados.map((album) => (
            <li key={album.id}>
              <CartaoDeAlbum
                href={hrefDoAlbumPublico(album.tipo, album.id)}
                titulo={album.titulo}
                data={album.tipo === "oficina" ? album.data : null}
                capa={album.capa}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
