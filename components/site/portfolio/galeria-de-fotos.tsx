import { CONTEUDO_SITE } from "@/conteudo/site";
import type { FotoPublica } from "@/lib/portfolio/publico/consultas";
import { agruparFotosPorMes, urlDaFotoPublica } from "@/lib/portfolio/publico/rotas";

// A galeria de um álbum no site (quick 261213-2vu, D-07/D-09): as fotos já na ordem do álbum, cada uma pela
// rota PÚBLICA do byte (que só serve foto de álbum ligado), com largura e altura (sem salto de layout),
// `loading="lazy"`, a legenda como `figcaption` e como texto alternativo (sem legenda, "Foto de {título}").
// Cada foto abre a imagem inteira. `porMes` (Aulas) põe um cabeçalho por mês — "Dezembro de 2026".
export function GaleriaDeFotos({
  titulo,
  fotos,
  porMes = false,
}: {
  titulo: string;
  fotos: FotoPublica[];
  porMes?: boolean;
}) {
  if (porMes) {
    return (
      <div className="flex flex-col gap-8">
        {agruparFotosPorMes(fotos).map((grupo) => (
          <section key={grupo.chave} aria-labelledby={`mes-${grupo.chave}`} className="flex flex-col gap-3">
            <h2
              id={`mes-${grupo.chave}`}
              data-testid="portfolio-publico-mes"
              className="font-titulo-site text-xl font-semibold text-site-tinta"
            >
              {grupo.rotulo}
            </h2>
            <ListaDeFotos titulo={titulo} fotos={grupo.fotos} />
          </section>
        ))}
      </div>
    );
  }
  return <ListaDeFotos titulo={titulo} fotos={fotos} />;
}

function ListaDeFotos({ titulo, fotos }: { titulo: string; fotos: FotoPublica[] }) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fotos.map((foto) => {
        const src = urlDaFotoPublica(foto.id);
        return (
          <li key={foto.id}>
            <figure className="flex flex-col gap-2">
              <a
                href={src}
                target="_blank"
                rel="noopener"
                aria-label={`${CONTEUDO_SITE.portfolio.rotuloAbrirFoto}: ${foto.legenda ?? titulo}`}
                className="block overflow-hidden rounded-xl border border-site-borda bg-site-areia focus-visible:outline-2 focus-visible:outline-site-barro"
              >
                {/* `<img>` puro: a rota pública já serve a foto tratada (até 1600 px, sem metadado). */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  data-testid="portfolio-publico-foto"
                  src={src}
                  alt={foto.legenda ?? `${CONTEUDO_SITE.portfolio.prefixoDoAlt} ${titulo}`}
                  width={foto.larguraPx ?? undefined}
                  height={foto.alturaPx ?? undefined}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full object-cover"
                />
              </a>
              {foto.legenda ? (
                <figcaption className="text-sm text-site-tinta-media [overflow-wrap:anywhere]">{foto.legenda}</figcaption>
              ) : null}
            </figure>
          </li>
        );
      })}
    </ul>
  );
}
