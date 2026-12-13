"use client";

import { useState } from "react";
import { CONTEUDO_SITE } from "@/conteudo/site";
import type { FotoPublica } from "@/lib/portfolio/publico/consultas";
import { agruparFotosPorMes, urlDaFotoPublica } from "@/lib/portfolio/publico/rotas";
import { type FotoDoVisor, VisorDeFotos } from "./visor-de-fotos";

// A galeria de um álbum no site (quick 261213-2vu, D-07/D-09): as fotos já na ordem do álbum, cada uma pela
// rota PÚBLICA do byte (que só serve foto de álbum ligado), com largura e altura (sem salto de layout),
// `loading="lazy"`, a legenda como `figcaption` e como texto alternativo (sem legenda, "Foto de {título}").
// Cada foto abre AMPLIADA NA MESMA PÁGINA, no visor (`visor-de-fotos.tsx`: zoom, anterior/próxima) — pedido do
// Theo em 13/12/2026; até então abria a imagem crua numa aba nova. O `href` fica, para quem está sem JavaScript. `porMes` (Aulas) põe um cabeçalho por mês — "Dezembro de 2026".
export function GaleriaDeFotos({
  titulo,
  fotos,
  porMes = false,
}: {
  titulo: string;
  fotos: FotoPublica[];
  porMes?: boolean;
}) {
  const [aberta, setAberta] = useState<number | null>(null);
  const grupos = porMes ? agruparFotosPorMes(fotos) : [{ chave: "todas", rotulo: "", fotos }];
  // A ordem do visor é a ordem da tela (com meses, mês a mês), para "próxima" seguir o que a pessoa vê.
  const naOrdem = grupos.flatMap((g) => g.fotos);
  const doVisor: FotoDoVisor[] = naOrdem.map((foto) => ({
    id: foto.id,
    src: urlDaFotoPublica(foto.id),
    alt: textoAlternativo(foto, titulo),
    legenda: foto.legenda,
  }));
  const posicao = new Map(naOrdem.map((foto, i) => [foto.id, i]));
  const abrir = (id: string) => setAberta(posicao.get(id) ?? null);
  const visor = <VisorDeFotos fotos={doVisor} indice={aberta} aoMudar={setAberta} aoFechar={() => setAberta(null)} />;

  if (porMes) {
    return (
      <div className="flex flex-col gap-8">
        {grupos.map((grupo) => (
          <section key={grupo.chave} aria-labelledby={`mes-${grupo.chave}`} className="flex flex-col gap-3">
            <h2
              id={`mes-${grupo.chave}`}
              data-testid="portfolio-publico-mes"
              className="font-titulo-site text-xl font-semibold text-site-tinta"
            >
              {grupo.rotulo}
            </h2>
            <ListaDeFotos titulo={titulo} fotos={grupo.fotos} aoAbrir={abrir} />
          </section>
        ))}
        {visor}
      </div>
    );
  }
  return (
    <>
      <ListaDeFotos titulo={titulo} fotos={fotos} aoAbrir={abrir} />
      {visor}
    </>
  );
}

function textoAlternativo(foto: FotoPublica, titulo: string) {
  return foto.legenda ?? `${CONTEUDO_SITE.portfolio.prefixoDoAlt} ${titulo}`;
}

function ListaDeFotos({
  titulo,
  fotos,
  aoAbrir,
}: {
  titulo: string;
  fotos: FotoPublica[];
  aoAbrir: (id: string) => void;
}) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fotos.map((foto) => {
        const src = urlDaFotoPublica(foto.id);
        return (
          <li key={foto.id}>
            <figure className="flex flex-col gap-2">
              <a
                href={src}
                onClick={(e) => {
                  // Clique comum abre no visor; Ctrl/⌘/botão do meio seguem abrindo a imagem, como link.
                  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  aoAbrir(foto.id);
                }}
                aria-label={`${CONTEUDO_SITE.portfolio.rotuloAbrirFoto}: ${foto.legenda ?? titulo}`}
                className="block overflow-hidden rounded-xl border border-site-borda bg-site-areia focus-visible:outline-2 focus-visible:outline-site-barro"
              >
                {/* `<img>` puro: a rota pública já serve a foto tratada (até 1600 px, sem metadado). */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  data-testid="portfolio-publico-foto"
                  src={src}
                  alt={textoAlternativo(foto, titulo)}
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
