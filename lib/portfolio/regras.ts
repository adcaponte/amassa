// As regras do PORTFÓLIO em quatro galerias (quick 261213-2vu; desenho do Theo de 13/12/2026, que substituiu
// o portfólio por etapas da ideia de 11/12 — `.planning/ideias/eventos-fichas-e-portfolio.md`). Módulo puro:
// não importa React, Next nem o banco — recebe dados, devolve dados, testado em
// `tests/unit/portfolio-regras.test.ts`. O site público o alcança por `lib/portfolio/publico/rotas.ts`.
//
// Decisões que moram aqui:
//   * D-05 a capa é a foto marcada; sem marca (ou se ela saiu), a primeira da ordem do álbum;
//   * D-07 a ordem das fotos é a data em que a foto foi tirada (mais nova primeiro), depois o envio, depois
//     o id; a galeria de Aulas tem cabeçalho por mês, calculado da string da data (nunca do fuso);
//   * D-11 um álbum só aparece no site com "Mostrar no site" ligado E pelo menos uma foto; o cartão de uma
//     seção, só com pelo menos um álbum visível;
//   * D-03 o título sugerido ao escolher um evento da Agenda para o álbum de oficina.

export type TipoDeAlbum = "oficina" | "aula" | "pinturas" | "pecas";

// A ordem fixa das seções, no site e na gestão.
export const TIPOS_DE_ALBUM: readonly TipoDeAlbum[] = ["oficina", "aula", "pinturas", "pecas"];

export const ROTULO_DA_SECAO: Readonly<Record<TipoDeAlbum, string>> = {
  oficina: "Oficinas",
  aula: "Aulas",
  pinturas: "Pinturas",
  pecas: "Peças",
};

// O pedaço do endereço público de cada seção (`/previa/portfolio/<segmento>`).
export const SEGMENTO_DA_SECAO: Readonly<Record<TipoDeAlbum, string>> = {
  oficina: "oficinas",
  aula: "aulas",
  pinturas: "pinturas",
  pecas: "pecas",
};

// Pinturas e Peças são UM álbum cada — a seção abre direto a galeria (sem página de cartões).
export function ehGaleriaFixa(tipo: TipoDeAlbum): tipo is "pinturas" | "pecas" {
  return tipo === "pinturas" || tipo === "pecas";
}

// Uma foto, no que a ordem precisa: o id, a data civil em que foi tirada (aaaa-mm-dd) e o momento do envio.
export type FotoParaOrdem = { id: string; dataDaFoto: string; criadoEm: string | Date };

function instante(valor: string | Date): number {
  return valor instanceof Date ? valor.getTime() : new Date(valor).getTime();
}

// D-07: data da foto desc; empate → envio desc; empate → id desc. Nunca muda a lista recebida.
export function ordenarFotosDoAlbum<T extends FotoParaOrdem>(fotos: readonly T[]): T[] {
  return [...fotos].sort((a, b) => {
    if (a.dataDaFoto !== b.dataDaFoto) return a.dataDaFoto < b.dataDaFoto ? 1 : -1;
    const diferenca = instante(b.criadoEm) - instante(a.criadoEm);
    if (diferenca !== 0) return diferenca;
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
}

// D-05: a marcada, se ainda está entre as fotos; senão a primeira da ordem do álbum; sem foto, `null`.
export function capaDoAlbum<T extends FotoParaOrdem>(fotos: readonly T[], capaFotoId: string | null): T | null {
  if (capaFotoId) {
    const marcada = fotos.find((foto) => foto.id === capaFotoId);
    if (marcada) return marcada;
  }
  return ordenarFotosDoAlbum(fotos)[0] ?? null;
}

// A capa é a escolhida pelo Theo (e não só o padrão)? Decide o selo "Capa" e o botão "Usar como capa".
export function ehCapaEscolhida(fotoId: string, capaFotoId: string | null, fotos: readonly { id: string }[]): boolean {
  return capaFotoId === fotoId && fotos.some((foto) => foto.id === fotoId);
}

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export type GrupoDoMes<T> = { chave: string; rotulo: string; fotos: T[] };

// D-07: o cabeçalho por mês da galeria de Aulas. Os grupos saem na ordem em que as fotos chegam (quem
// chama passa as fotos já em `ordenarFotosDoAlbum`); a chave e o rótulo vêm da STRING `aaaa-mm-dd` —
// nenhuma conversão de fuso, então a foto do dia 31 nunca muda de mês.
export function agruparFotosPorMes<T extends { dataDaFoto: string }>(fotos: readonly T[]): GrupoDoMes<T>[] {
  const grupos: GrupoDoMes<T>[] = [];
  const porChave = new Map<string, GrupoDoMes<T>>();
  for (const foto of fotos) {
    const chave = foto.dataDaFoto.slice(0, 7);
    let grupo = porChave.get(chave);
    if (!grupo) {
      const [ano, mes] = chave.split("-");
      grupo = { chave, rotulo: `${MESES[Number(mes) - 1] ?? mes} de ${ano}`, fotos: [] };
      porChave.set(chave, grupo);
      grupos.push(grupo);
    }
    grupo.fotos.push(foto);
  }
  return grupos;
}

// D-11: o álbum só vai ao site ligado E com pelo menos uma foto.
export function albumApareceNoSite(album: { noSite: boolean; quantidadeDeFotos: number }): boolean {
  return album.noSite && album.quantidadeDeFotos > 0;
}

// D-11: as seções que ganham cartão em `/previa/portfolio` — na ordem fixa, só as que têm pelo menos um
// álbum visível (Pinturas e Peças também: ligadas e com foto).
export function cartoesVisiveisDoPortfolio(
  albuns: readonly { tipo: TipoDeAlbum; noSite: boolean; quantidadeDeFotos: number }[],
): TipoDeAlbum[] {
  const comAlbumVisivel = new Set(albuns.filter(albumApareceNoSite).map((album) => album.tipo));
  return TIPOS_DE_ALBUM.filter((tipo) => comAlbumVisivel.has(tipo));
}

// "05/12/2026" a partir de "2026-12-05", sem fuso.
export function dataCurta(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

// D-03: o título que o álbum de oficina ganha ao escolher um evento — o título do evento, senão o tema,
// senão "Oficina de dd/mm/aaaa". O Theo pode editar antes de criar.
export function tituloSugeridoDoEvento(evento: { titulo: string | null; tema: string | null; data: string }): string {
  const titulo = evento.titulo?.trim();
  if (titulo) return titulo;
  const tema = evento.tema?.trim();
  if (tema) return tema;
  return `Oficina de ${dataCurta(evento.data)}`;
}

// D-03: só o álbum de oficina se remove — o de aula é da turma (um por turma) e Pinturas/Peças são fixos.
export function podeRemoverAlbum(tipo: TipoDeAlbum): boolean {
  return tipo === "oficina";
}

// D-03: as linhas da seção Aulas na gestão — toda turma ATIVA aparece uma vez, com o álbum dela se já existir
// (senão o botão "Criar álbum"); turma inativa só aparece se já tem álbum (as fotos não somem da gestão).
// Ordem pelo nome da turma.
export function turmasParaAlbum<T extends { id: string; nome: string; ativa: boolean }, A extends { turmaId: string | null }>(
  turmas: readonly T[],
  albunsDeAula: readonly A[],
): { turma: T; album: A | null }[] {
  const porTurma = new Map<string, A>();
  for (const album of albunsDeAula) {
    if (album.turmaId) porTurma.set(album.turmaId, album);
  }
  return turmas
    .filter((turma) => turma.ativa || porTurma.has(turma.id))
    .map((turma) => ({ turma, album: porTurma.get(turma.id) ?? null }))
    .sort((a, b) => a.turma.nome.localeCompare(b.turma.nome, "pt-BR"));
}

// A ordem dos cartões de uma seção no site (D-08): Oficinas pela data, da mais recente (sem data no fim), e
// depois pelo título; Aulas (e o resto) pelo título.
export function ordenarAlbunsDaSecao<T extends { tipo: TipoDeAlbum; titulo: string; data: string | null }>(
  albuns: readonly T[],
): T[] {
  return [...albuns].sort((a, b) => {
    if (a.tipo === "oficina" && b.tipo === "oficina" && a.data !== b.data) {
      if (a.data === null) return 1;
      if (b.data === null) return -1;
      return a.data < b.data ? 1 : -1;
    }
    return a.titulo.localeCompare(b.titulo, "pt-BR");
  });
}

// O álbum com a foto mais nova (data da foto, depois o envio) — a capa do cartão da seção em
// `/previa/portfolio`. Sem álbum, `null`.
export function albumComFotoMaisNova<T extends { maisNova: { dataDaFoto: string; criadoEm: string } }>(
  albuns: readonly T[],
): T | null {
  let escolhido: T | null = null;
  for (const album of albuns) {
    if (
      !escolhido ||
      album.maisNova.dataDaFoto > escolhido.maisNova.dataDaFoto ||
      (album.maisNova.dataDaFoto === escolhido.maisNova.dataDaFoto &&
        album.maisNova.criadoEm > escolhido.maisNova.criadoEm)
    ) {
      escolhido = album;
    }
  }
  return escolhido;
}
