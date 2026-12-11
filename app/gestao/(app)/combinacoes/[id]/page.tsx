import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageOff } from "lucide-react";

import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { obterCombinacao } from "@/lib/combinacoes/consultas";
import {
  ROTULO_VOLTAR_COMBINACOES,
  TEXTO_FICHA_SEM_FOTOS,
  TEXTO_SEM_IRMAS,
  TITULO_GALERIA,
  TITULO_IRMAS,
} from "@/lib/combinacoes/textos";
import { hrefDaCombinacao, hrefDasCombinacoes, urlDaFotoDeCombinacao } from "@/lib/combinacoes/urls";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { FotoNaFicha } from "@/components/amassa/combinacoes/foto-da-ficha";
import { ObservacoesDaCombinacao } from "@/components/amassa/combinacoes/observacoes-da-combinacao";

// `/gestao/combinacoes/[id]` (quick 261211-1tx): a ficha de uma combinação argila + esmalte — o código e os
// nomes; a observação geral; a galeria da mais nova para a mais antiga (data, ordem, peça, observação;
// "Usar como capa", editar, remover); e "Este esmalte em outras argilas", só com as fichas que existem.
// Id malformado ou que não existe → `notFound()`. `exigirUsuario()` é a primeira instrução.
export default async function PaginaFichaDaCombinacao({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario();
  const { id } = await params;
  const ficha = await obterCombinacao(id);
  if (!ficha) {
    notFound();
  }

  return (
    <>
      <CabecalhoPagina
        titulo={ficha.codigo}
        voltar={{ href: hrefDasCombinacoes(), rotulo: ROTULO_VOLTAR_COMBINACOES }}
      >
        <p data-testid="ficha-nomes" className="text-corpo text-tinta-media w-full md:w-auto">
          {ficha.nomes}
        </p>
      </CabecalhoPagina>

      <div className="grid grid-cols-1 items-start gap-6 px-6 py-6 md:px-8 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="ficha-galeria-titulo" className="flex flex-col gap-3">
          <h2 id="ficha-galeria-titulo" className="text-titulo text-tinta">
            {TITULO_GALERIA}
          </h2>
          {ficha.fotos.length === 0 ? (
            <div
              data-testid="ficha-sem-fotos"
              className="bg-superficie border-borda text-tinta-fraca flex flex-col items-center gap-2 rounded-lg border px-4 py-10 text-center"
            >
              <ImageOff aria-hidden="true" className="size-6" />
              <p className="text-corpo">{TEXTO_FICHA_SEM_FOTOS}</p>
            </div>
          ) : (
            <ul data-testid="ficha-galeria" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {ficha.fotos.map((foto) => (
                <FotoNaFicha
                  key={foto.id}
                  combinacaoId={ficha.id}
                  codigo={ficha.codigo}
                  foto={foto}
                  ehCapa={foto.id === ficha.capaFotoId}
                />
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <ObservacoesDaCombinacao combinacaoId={ficha.id} observacoes={ficha.observacoes} />

          <section
            aria-labelledby="ficha-irmas-titulo"
            data-testid="ficha-irmas"
            className="bg-superficie border-borda flex flex-col gap-3 rounded-lg border p-4"
          >
            <h2 id="ficha-irmas-titulo" className="text-titulo text-tinta">
              {TITULO_IRMAS}
            </h2>
            {ficha.irmas.length === 0 ? (
              <p className="text-apoio text-tinta-fraca">{TEXTO_SEM_IRMAS}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {ficha.irmas.map((irma) => (
                  <li key={irma.id}>
                    <Link
                      href={hrefDaCombinacao(irma.id)}
                      data-testid="ficha-irma"
                      className="hover:bg-superficie-2 focus-visible:ring-ring flex min-h-[44px] items-center gap-3 rounded-md p-1 focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {irma.capaFotoId ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={urlDaFotoDeCombinacao(irma.capaFotoId)}
                          alt=""
                          width={48}
                          height={48}
                          loading="lazy"
                          className="border-borda bg-superficie-2 size-12 shrink-0 rounded-md border object-cover"
                        />
                      ) : (
                        <span className="border-borda bg-superficie-2 size-12 shrink-0 rounded-md border" />
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="text-corpo text-tinta font-semibold">{irma.codigo}</span>
                        <span className="text-apoio text-tinta-fraca [overflow-wrap:anywhere]">{irma.nomes}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
