// Leituras do Portfólio na GESTÃO (quick 261213-2vu) — sem diretiva: nada aqui é Server Action (quem chama é
// Server Component, rota ou ação que já autorizou). As regras (ordem, capa, visibilidade) moram em
// `./regras.ts`; estas funções só carregam o que ela precisa. O NOME do arquivo em disco só sai daqui para a
// rota que serve o byte (`obterFotoDoPortfolioParaLeitura`). A leitura do SITE é outra, mais estreita:
// `./publico/consultas.ts`.
import { and, asc, eq, gte, inArray, isNull, lte } from "drizzle-orm";

import { db } from "@/db";
import { eventos, portfolioAlbuns, portfolioFotos, turmas } from "@/db/schema";

import { capaDoAlbum, ordenarFotosDoAlbum, type TipoDeAlbum } from "./regras";

const FORMA_DE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Um cartão de álbum na página "Portfólio".
export type AlbumNaLista = {
  id: string;
  tipo: TipoDeAlbum;
  titulo: string;
  data: string | null;
  turmaId: string | null;
  noSite: boolean;
  quantidadeDeFotos: number;
  // A capa resolvida (a marcada; senão a mais recente) — `null` sem foto.
  capaFotoId: string | null;
};

// Os álbuns (todos ou de um tipo) com a capa e a quantidade de fotos, decididas no módulo puro.
export async function listarAlbunsDaGestao(tipo?: TipoDeAlbum): Promise<AlbumNaLista[]> {
  const albuns = await db
    .select({
      id: portfolioAlbuns.id,
      tipo: portfolioAlbuns.tipo,
      titulo: portfolioAlbuns.titulo,
      data: portfolioAlbuns.data,
      turmaId: portfolioAlbuns.turmaId,
      noSite: portfolioAlbuns.noSite,
      capaFotoId: portfolioAlbuns.capaFotoId,
      criadoEm: portfolioAlbuns.criadoEm,
    })
    .from(portfolioAlbuns)
    .where(tipo ? eq(portfolioAlbuns.tipo, tipo) : undefined);
  if (albuns.length === 0) return [];

  const fotos = await db
    .select({
      id: portfolioFotos.id,
      albumId: portfolioFotos.albumId,
      dataDaFoto: portfolioFotos.dataDaFoto,
      criadoEm: portfolioFotos.criadoEm,
    })
    .from(portfolioFotos)
    .where(
      inArray(
        portfolioFotos.albumId,
        albuns.map((album) => album.id),
      ),
    );
  const porAlbum = new Map<string, typeof fotos>();
  for (const foto of fotos) {
    const lista = porAlbum.get(foto.albumId) ?? [];
    lista.push(foto);
    porAlbum.set(foto.albumId, lista);
  }

  // Oficinas: as de data mais recente primeiro (sem data, no fim, pelo envio), depois o título.
  const ordenados = [...albuns].sort((a, b) => {
    const da = a.data ?? "";
    const db_ = b.data ?? "";
    if (da !== db_) return da < db_ ? 1 : -1;
    const porCriacao = b.criadoEm.getTime() - a.criadoEm.getTime();
    if (porCriacao !== 0) return porCriacao;
    return a.titulo.localeCompare(b.titulo, "pt-BR");
  });

  return ordenados.map((album) => {
    const doAlbum = porAlbum.get(album.id) ?? [];
    return {
      id: album.id,
      tipo: album.tipo,
      titulo: album.titulo,
      data: album.data,
      turmaId: album.turmaId,
      noSite: album.noSite,
      quantidadeDeFotos: doAlbum.length,
      capaFotoId: capaDoAlbum(doAlbum, album.capaFotoId)?.id ?? null,
    };
  });
}

export function listarAlbunsDeOficina(): Promise<AlbumNaLista[]> {
  return listarAlbunsDaGestao("oficina");
}

// Uma foto na página do álbum.
export type FotoDoAlbum = {
  id: string;
  legenda: string | null;
  dataDaFoto: string;
  criadoEm: string;
  larguraPx: number | null;
  alturaPx: number | null;
};

export type AlbumDaGestao = {
  id: string;
  tipo: TipoDeAlbum;
  titulo: string;
  data: string | null;
  noSite: boolean;
  evento: { id: string; data: string; titulo: string | null; tema: string | null } | null;
  turmaId: string | null;
  // A capa resolvida e a escolhida pelo Theo (o selo "Capa" e o botão "Usar como capa").
  capaFotoId: string | null;
  capaEscolhidaId: string | null;
  fotos: FotoDoAlbum[];
};

// O álbum inteiro, fotos na ordem do álbum (D-07). `null` se o id não tem forma de uuid ou não existe.
export async function obterAlbumDaGestao(id: string): Promise<AlbumDaGestao | null> {
  if (!FORMA_DE_UUID.test(id)) return null;
  const [album] = await db
    .select({
      id: portfolioAlbuns.id,
      tipo: portfolioAlbuns.tipo,
      titulo: portfolioAlbuns.titulo,
      data: portfolioAlbuns.data,
      noSite: portfolioAlbuns.noSite,
      turmaId: portfolioAlbuns.turmaId,
      capaFotoId: portfolioAlbuns.capaFotoId,
      eventoId: eventos.id,
      eventoData: eventos.data,
      eventoTitulo: eventos.titulo,
      eventoTema: eventos.tema,
    })
    .from(portfolioAlbuns)
    .leftJoin(eventos, eq(eventos.id, portfolioAlbuns.eventoId))
    .where(eq(portfolioAlbuns.id, id))
    .limit(1);
  if (!album) return null;

  const fotos = await db
    .select({
      id: portfolioFotos.id,
      legenda: portfolioFotos.legenda,
      dataDaFoto: portfolioFotos.dataDaFoto,
      criadoEm: portfolioFotos.criadoEm,
      larguraPx: portfolioFotos.larguraPx,
      alturaPx: portfolioFotos.alturaPx,
    })
    .from(portfolioFotos)
    .where(eq(portfolioFotos.albumId, id));
  const ordenadas = ordenarFotosDoAlbum(fotos);
  const capa = capaDoAlbum(ordenadas, album.capaFotoId);

  return {
    id: album.id,
    tipo: album.tipo,
    titulo: album.titulo,
    data: album.data,
    noSite: album.noSite,
    evento:
      album.eventoId && album.eventoData
        ? { id: album.eventoId, data: album.eventoData, titulo: album.eventoTitulo, tema: album.eventoTema }
        : null,
    turmaId: album.turmaId,
    capaFotoId: capa?.id ?? null,
    capaEscolhidaId: ordenadas.some((foto) => foto.id === album.capaFotoId) ? album.capaFotoId : null,
    fotos: ordenadas.map((foto) => ({ ...foto, criadoEm: foto.criadoEm.toISOString() })),
  };
}

function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

// Um evento que pode virar álbum de oficina.
export type EventoParaAlbum = { id: string; data: string; titulo: string | null; tema: string | null };

// D-03: as oficinas da Agenda (`avulsa`, não canceladas) dos últimos 365 dias até hoje + 30, sem álbum —
// a mais recente primeiro. `exceto` deixa o evento do próprio álbum na lista (editar sem perder o atual).
export async function eventosParaAlbumDeOficina(hoje: string, exceto?: string | null): Promise<EventoParaAlbum[]> {
  const comAlbum = await db
    .select({ eventoId: portfolioAlbuns.eventoId })
    .from(portfolioAlbuns)
    .where(eq(portfolioAlbuns.tipo, "oficina"));
  const ocupados = new Set(
    comAlbum.map((linha) => linha.eventoId).filter((id): id is string => id !== null && id !== exceto),
  );
  const linhas = await db
    .select({ id: eventos.id, data: eventos.data, titulo: eventos.titulo, tema: eventos.tema })
    .from(eventos)
    .where(
      and(
        eq(eventos.tipo, "avulsa"),
        isNull(eventos.canceladoEm),
        gte(eventos.data, somarDias(hoje, -365)),
        lte(eventos.data, somarDias(hoje, 30)),
      ),
    )
    .orderBy(asc(eventos.data), asc(eventos.inicio));
  return linhas.filter((evento) => !ocupados.has(evento.id)).reverse();
}

// Só o que a rota do byte da GESTÃO precisa — o nome do arquivo gravado pelo servidor (qualquer foto).
export async function obterFotoDoPortfolioParaLeitura(id: string): Promise<{ arquivo: string } | null> {
  const [foto] = await db
    .select({ arquivo: portfolioFotos.arquivo })
    .from(portfolioFotos)
    .where(eq(portfolioFotos.id, id))
    .limit(1);
  return foto ?? null;
}

// As turmas, no que a seção Aulas precisa (`turmasParaAlbum` decide quais aparecem).
export type TurmaParaAlbum = { id: string; nome: string; ativa: boolean };

export async function turmasParaPortfolio(): Promise<TurmaParaAlbum[]> {
  return db.select({ id: turmas.id, nome: turmas.nome, ativa: turmas.ativa }).from(turmas);
}
