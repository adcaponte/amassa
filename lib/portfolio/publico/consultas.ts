// A leitura de banco do PORTFÓLIO PÚBLICO (quick 261213-2vu, D-10) — a SEGUNDA exceção nomeada da cerca
// `tests/unit/site-isolamento.test.ts` (a primeira é `lib/agenda/publico/consultas.ts`): o grafo das páginas
// de `/previa/portfolio` e da rota pública da foto pode chegar a `@/db` só através deste arquivo (ou do da
// Agenda). Por isso ele é pequeno e tem três regras que não se dobram:
//
// 1. SEM a diretiva de Server Action, sem `next/headers`, sem sessão — quem chama é o Server Component da
//    prévia (ISR) e a rota pública do byte; nenhum navegador chama isto.
// 2. Só lê álbum com "Mostrar no site" LIGADO (`no_site = true`) e foto desses álbuns, e só seleciona o que o
//    visitante pode ver: do álbum, id, tipo, título e data; da foto, id, legenda, data da foto, largura e
//    altura. Nunca quem criou ou enviou, nunca o evento nem a turma. A ÚNICA função que devolve o nome do
//    arquivo é `lerFotoPublica`, e só para a rota que serve o byte — com o filtro `no_site` NA MESMA consulta.
// 3. Nenhum parâmetro do visitante chega aqui sem validar: o id do álbum e o da foto têm forma de uuid
//    conferida antes (aqui e na rota), e o tipo vem da PÁGINA (fixo no código), nunca da URL.
import { and, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import { portfolioAlbuns, portfolioFotos } from "@/db/schema";

import { albumApareceNoSite, capaDoAlbum, ordenarFotosDoAlbum, type TipoDeAlbum } from "../regras";

const FORMA_DE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Uma foto no site.
export type FotoPublica = {
  id: string;
  legenda: string | null;
  dataDaFoto: string;
  larguraPx: number | null;
  alturaPx: number | null;
};

// Um álbum aberto no site: ligado e com pelo menos uma foto (D-11), as fotos na ordem do álbum (D-07).
export type AlbumPublico = {
  id: string;
  tipo: TipoDeAlbum;
  titulo: string;
  data: string | null;
  fotos: FotoPublica[];
};

// As fotos (públicas) de um conjunto de álbuns, na ordem do álbum; o `criadoEm` só entra na ordem.
async function fotosDosAlbuns(albumIds: string[]) {
  if (albumIds.length === 0) return new Map<string, (FotoPublica & { criadoEm: Date })[]>();
  const linhas = await db
    .select({
      id: portfolioFotos.id,
      albumId: portfolioFotos.albumId,
      legenda: portfolioFotos.legenda,
      dataDaFoto: portfolioFotos.dataDaFoto,
      larguraPx: portfolioFotos.larguraPx,
      alturaPx: portfolioFotos.alturaPx,
      criadoEm: portfolioFotos.criadoEm,
    })
    .from(portfolioFotos)
    .where(inArray(portfolioFotos.albumId, albumIds));
  const porAlbum = new Map<string, (FotoPublica & { criadoEm: Date })[]>();
  for (const { albumId, ...foto } of linhas) {
    const lista = porAlbum.get(albumId) ?? [];
    lista.push(foto);
    porAlbum.set(albumId, lista);
  }
  for (const [albumId, lista] of porAlbum) porAlbum.set(albumId, ordenarFotosDoAlbum(lista));
  return porAlbum;
}

function semInstante({ id, legenda, dataDaFoto, larguraPx, alturaPx }: FotoPublica & { criadoEm: Date }): FotoPublica {
  return { id, legenda, dataDaFoto, larguraPx, alturaPx };
}

// O álbum de oficina ou de aula da página `/previa/portfolio/<seção>/<id>`: só se está ligado, é do tipo da
// página e tem foto. Senão `null` (a página responde 404, igual a álbum que não existe).
export async function lerAlbumPublico(id: string, tipo: TipoDeAlbum): Promise<AlbumPublico | null> {
  if (!FORMA_DE_UUID.test(id)) return null;
  const [album] = await db
    .select({
      id: portfolioAlbuns.id,
      tipo: portfolioAlbuns.tipo,
      titulo: portfolioAlbuns.titulo,
      data: portfolioAlbuns.data,
    })
    .from(portfolioAlbuns)
    .where(and(eq(portfolioAlbuns.id, id), eq(portfolioAlbuns.tipo, tipo), eq(portfolioAlbuns.noSite, true)))
    .limit(1);
  if (!album) return null;
  const fotos = (await fotosDosAlbuns([album.id])).get(album.id) ?? [];
  if (fotos.length === 0) return null;
  return { ...album, fotos: fotos.map(semInstante) };
}

// D-09: o nome do arquivo de uma foto PÚBLICA — o join com o álbum e o filtro `no_site = true` estão na MESMA
// consulta: foto de álbum desligado devolve `null`, igual a foto que não existe. Só a rota do byte chama.
export async function lerFotoPublica(id: string): Promise<{ arquivo: string } | null> {
  if (!FORMA_DE_UUID.test(id)) return null;
  const [foto] = await db
    .select({ arquivo: portfolioFotos.arquivo })
    .from(portfolioFotos)
    .innerJoin(portfolioAlbuns, eq(portfolioAlbuns.id, portfolioFotos.albumId))
    .where(and(eq(portfolioFotos.id, id), eq(portfolioAlbuns.noSite, true)))
    .limit(1);
  return foto ?? null;
}


// Um cartão de álbum no site: a capa (a marcada; senão a mais recente — D-05) e a foto mais nova (para
// escolher a capa da SEÇÃO na página dos quatro cartões).
export type CartaoDeAlbumPublico = {
  id: string;
  tipo: TipoDeAlbum;
  titulo: string;
  data: string | null;
  quantidadeDeFotos: number;
  capa: FotoPublica;
  // A data e o envio da foto mais nova do álbum — só para ordenar; nunca exibidos.
  maisNova: { dataDaFoto: string; criadoEm: string };
};

// Todos os álbuns VISÍVEIS (ligados e com foto — D-11), de todos os tipos, com a capa decidida no módulo puro.
export async function lerPortfolioPublico(): Promise<CartaoDeAlbumPublico[]> {
  const albuns = await db
    .select({
      id: portfolioAlbuns.id,
      tipo: portfolioAlbuns.tipo,
      titulo: portfolioAlbuns.titulo,
      data: portfolioAlbuns.data,
      capaFotoId: portfolioAlbuns.capaFotoId,
    })
    .from(portfolioAlbuns)
    .where(eq(portfolioAlbuns.noSite, true));
  const fotos = await fotosDosAlbuns(albuns.map((album) => album.id));

  const cartoes: CartaoDeAlbumPublico[] = [];
  for (const album of albuns) {
    const doAlbum = fotos.get(album.id) ?? [];
    if (!albumApareceNoSite({ noSite: true, quantidadeDeFotos: doAlbum.length })) continue;
    const capa = capaDoAlbum(doAlbum, album.capaFotoId);
    if (!capa) continue;
    cartoes.push({
      id: album.id,
      tipo: album.tipo,
      titulo: album.titulo,
      data: album.data,
      quantidadeDeFotos: doAlbum.length,
      capa: semInstante(capa),
      maisNova: { dataDaFoto: doAlbum[0].dataDaFoto, criadoEm: doAlbum[0].criadoEm.toISOString() },
    });
  }
  return cartoes;
}

// Pinturas ou Peças: o álbum fixo, só se ligado e com foto. Senão `null` (a página responde 404).
export async function lerGaleriaFixaPublica(tipo: "pinturas" | "pecas"): Promise<AlbumPublico | null> {
  const [album] = await db
    .select({ id: portfolioAlbuns.id })
    .from(portfolioAlbuns)
    .where(and(eq(portfolioAlbuns.tipo, tipo), eq(portfolioAlbuns.noSite, true)))
    .limit(1);
  if (!album) return null;
  return lerAlbumPublico(album.id, tipo);
}
