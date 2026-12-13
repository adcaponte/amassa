"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ImageOff, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { abrirGaleriaFixa, criarAlbumDaTurma } from "@/lib/portfolio/acoes";
import type { AlbumNaLista, EventoParaAlbum, TurmaParaAlbum } from "@/lib/portfolio/consultas";
import { turmasParaAlbum } from "@/lib/portfolio/regras";
import {
  APOIO_SECAO_AULAS,
  APOIO_SECAO_OFICINAS,
  APOIO_SECAO_PECAS,
  APOIO_SECAO_PINTURAS,
  ariaCriarAlbumDaTurma,
  ROTULO_ABRIR_GALERIA,
  ROTULO_CRIAR_ALBUM_DA_TURMA,
  SELO_NO_SITE,
  SELO_SO_NA_GESTAO,
  TEXTO_TURMA_INATIVA,
  textoQuantasFotos,
  TITULO_SECAO_AULAS,
  TITULO_SECAO_OFICINAS,
  TITULO_SECAO_PECAS,
  TITULO_SECAO_PINTURAS,
  TITULO_VAZIO_AULAS,
  TITULO_VAZIO_OFICINAS,
} from "@/lib/portfolio/textos";
import { hrefDoAlbum, urlDaFotoDoPortfolio } from "@/lib/portfolio/urls";
import { Button } from "@/components/ui/button";

import { CartaoDeAlbumDaGestao } from "./cartao-de-album";
import { NovoAlbumDeOficina } from "./novo-album-de-oficina";

// As quatro seções da página "Portfólio" (quick 261213-2vu, D-03): Oficinas (os álbuns + "Novo álbum de
// oficina"), Aulas (uma linha por turma: com álbum, o cartão; sem, "Criar álbum"), Pinturas e Peças (um cartão
// cada, que abre o álbum fixo — criado na primeira vez). Cada seção com título, linha de apoio e estado vazio.
export function SecoesDoPortfolio({
  oficinas,
  albunsDeAula,
  turmas,
  pinturas,
  pecas,
  eventos,
}: {
  oficinas: AlbumNaLista[];
  albunsDeAula: AlbumNaLista[];
  turmas: TurmaParaAlbum[];
  pinturas: AlbumNaLista | null;
  pecas: AlbumNaLista | null;
  eventos: EventoParaAlbum[];
}) {
  const linhasDeAulas = turmasParaAlbum(turmas, albunsDeAula);

  return (
    <div className="flex flex-col gap-10">
      <Secao
        tipo="oficina"
        titulo={TITULO_SECAO_OFICINAS}
        apoio={APOIO_SECAO_OFICINAS}
        acao={<NovoAlbumDeOficina eventos={eventos} />}
      >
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
      </Secao>

      <Secao tipo="aula" titulo={TITULO_SECAO_AULAS} apoio={APOIO_SECAO_AULAS}>
        {linhasDeAulas.length === 0 ? (
          <p data-testid="portfolio-aulas-vazio" className="text-corpo text-tinta-fraca">
            {TITULO_VAZIO_AULAS}
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {linhasDeAulas.map(({ turma, album }) => (
              <li key={turma.id} data-testid="portfolio-linha-turma" className="flex flex-col gap-1">
                {album ? (
                  <CartaoDeAlbumDaGestao album={album} />
                ) : (
                  <CriarAlbumDaTurma turmaId={turma.id} nome={turma.nome} />
                )}
                {!turma.ativa ? <span className="text-apoio text-tinta-fraca">{TEXTO_TURMA_INATIVA}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <div className="grid grid-cols-1 gap-10 sm:grid-cols-2">
        <Secao tipo="pinturas" titulo={TITULO_SECAO_PINTURAS} apoio={APOIO_SECAO_PINTURAS}>
          <CartaoDaGaleriaFixa tipo="pinturas" titulo={TITULO_SECAO_PINTURAS} album={pinturas} />
        </Secao>
        <Secao tipo="pecas" titulo={TITULO_SECAO_PECAS} apoio={APOIO_SECAO_PECAS}>
          <CartaoDaGaleriaFixa tipo="pecas" titulo={TITULO_SECAO_PECAS} album={pecas} />
        </Secao>
      </div>
    </div>
  );
}

function Secao({
  tipo,
  titulo,
  apoio,
  acao,
  children,
}: {
  tipo: string;
  titulo: string;
  apoio: string;
  acao?: ReactNode;
  children: ReactNode;
}) {
  const idTitulo = `portfolio-${tipo}-titulo`;
  return (
    <section aria-labelledby={idTitulo} data-testid={`portfolio-secao-${tipo}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id={idTitulo} className="text-titulo text-tinta">
            {titulo}
          </h2>
          <p className="text-apoio text-tinta-fraca">{apoio}</p>
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

// "Criar álbum" na linha de uma turma sem álbum: cria (título = nome da turma) e abre o álbum.
function CriarAlbumDaTurma({ turmaId, nome }: { turmaId: string; nome: string }) {
  const router = useRouter();
  const [criando, setCriando] = useState(false);

  async function criar() {
    setCriando(true);
    try {
      const resposta = await criarAlbumDaTurma({ turmaId });
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      router.push(hrefDoAlbum(resposta.dados.id));
    } catch {
      toast.error("Não deu para criar o álbum. Confira a conexão e tente de novo.");
    } finally {
      setCriando(false);
    }
  }

  return (
    <div className="border-borda bg-superficie flex h-full flex-col gap-2 rounded-lg border border-dashed p-2">
      <span className="bg-superficie-2 text-tinta-fraca flex aspect-square w-full items-center justify-center rounded-md">
        <ImageOff aria-hidden="true" className="size-6" />
      </span>
      <span className="text-corpo text-tinta font-semibold [overflow-wrap:anywhere]">{nome}</span>
      <Button
        type="button"
        variant="outline"
        data-testid="portfolio-criar-album-turma"
        aria-label={ariaCriarAlbumDaTurma(nome)}
        disabled={criando}
        onClick={() => void criar()}
        className="min-h-[44px]"
      >
        {criando ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <Plus aria-hidden="true" className="size-5" />}
        {ROTULO_CRIAR_ALBUM_DA_TURMA}
      </Button>
    </div>
  );
}

// O cartão de Pinturas ou de Peças: abre o álbum fixo (criado na primeira vez, `abrirGaleriaFixa`).
function CartaoDaGaleriaFixa({
  tipo,
  titulo,
  album,
}: {
  tipo: "pinturas" | "pecas";
  titulo: string;
  album: AlbumNaLista | null;
}) {
  const router = useRouter();
  const [abrindo, setAbrindo] = useState(false);

  async function abrir() {
    setAbrindo(true);
    try {
      const resposta = await abrirGaleriaFixa({ tipo });
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      router.push(hrefDoAlbum(resposta.dados.id));
    } catch {
      toast.error("Não deu para abrir a galeria. Confira a conexão e tente de novo.");
    } finally {
      setAbrindo(false);
    }
  }

  return (
    <button
      type="button"
      data-testid={`portfolio-galeria-${tipo}`}
      aria-label={`${ROTULO_ABRIR_GALERIA}: ${titulo}`}
      disabled={abrindo}
      onClick={() => void abrir()}
      className="hover:bg-superficie-2 focus-visible:ring-ring border-borda bg-superficie flex max-w-xs flex-col gap-2 rounded-lg border p-2 text-left focus-visible:ring-2 focus-visible:outline-none"
    >
      {album?.capaFotoId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={urlDaFotoDoPortfolio(album.capaFotoId)}
          alt=""
          loading="lazy"
          className="border-borda bg-superficie-2 aspect-square w-full rounded-md border object-cover"
        />
      ) : (
        <span className="bg-superficie-2 text-tinta-fraca flex aspect-square w-full items-center justify-center rounded-md">
          {abrindo ? <Loader2 aria-hidden="true" className="size-6 animate-spin" /> : <ImageOff aria-hidden="true" className="size-6" />}
        </span>
      )}
      <span className="text-corpo text-tinta font-semibold">{titulo}</span>
      <span className="text-apoio text-tinta-fraca tabular-nums">{textoQuantasFotos(album?.quantidadeDeFotos ?? 0)}</span>
      <span
        className={
          album?.noSite
            ? "text-apoio bg-sucesso-fundo text-sucesso w-fit rounded-full px-2 py-0.5 font-semibold"
            : "text-apoio bg-superficie-2 text-tinta-media w-fit rounded-full px-2 py-0.5"
        }
      >
        {album?.noSite ? SELO_NO_SITE : SELO_SO_NA_GESTAO}
      </span>
    </button>
  );
}
