// Módulo puro das Postagens (quick 261223-2bh; briefing §2 a §4) — as regras do calendário do Instagram, sem React e
// sem banco. "Hoje" chega sempre por argumento (`hojeEmBrasilia` na borda). A semana é a da Agenda, de segunda a
// domingo (`lib/agenda/semana.ts`); a aritmética de datas é a de `lib/producao/calendario.ts`. Datas são
// `AAAA-MM-DD`, meses `AAAA-MM`, horas `HH:MM`.
import { mesVizinho, segundaDaSemana } from "@/lib/agenda/semana";
import { ehDataCivil, somarDias } from "@/lib/producao/calendario";

export const FORMATOS = ["foto", "carrossel", "reels", "story", "repost"] as const;
export type Formato = (typeof FORMATOS)[number];

export const SITUACOES = ["planejado", "pronto", "postado"] as const;
export type Situacao = (typeof SITUACOES)[number];

export const TITULO_MAXIMO = 120;
// O limite do Instagram: passa dele e o contador fica vermelho, mas o rascunho salva (D-02).
export const LEGENDA_DO_INSTAGRAM = 2200;
// O teto do servidor (o MESMO de `postagens_legenda_teto`, 0044).
export const LEGENDA_MAXIMA = 5000;
export const LINK_MAXIMO = 2048;

// Os anos que a tela alcança: longe o bastante para nunca apertar, perto o bastante para pegar "0027" digitado.
export const ANO_MINIMO = 2020;
export const ANO_MAXIMO = 2099;
// O primeiro ano da casa: a caixa de seleção começa nele.
const PRIMEIRO_ANO_DA_CASA = 2026;

// Conta em pontos de código, como o `char_length()` do Postgres nos checks da 0044.
export function contarCaracteres(texto: string): number {
  return [...texto].length;
}

// Foto, carrossel e reels vão para o feed; story e repost são stories.
export function ehFeed(formato: Formato): boolean {
  return formato === "foto" || formato === "carrossel" || formato === "reels";
}

// ——— Datas e horas como a tela escreve ———

// "2027-01-09" → "9/01".
export function diaCurto(data: string): string {
  return `${Number(data.slice(8, 10))}/${data.slice(5, 7)}`;
}

// "18:00" → "18h"; "08:30" → "8h30". Aceita também "HH:MM:SS" (o `pg`).
export function horaCurta(hora: string): string {
  const minutos = hora.slice(3, 5);
  return `${Number(hora.slice(0, 2))}h${minutos === "00" ? "" : minutos}`;
}

export function dataNoIntervalo(data: string): boolean {
  if (!ehDataCivil(data)) return false;
  const ano = Number(data.slice(0, 4));
  return ano >= ANO_MINIMO && ano <= ANO_MAXIMO;
}

export function mesNoIntervalo(mes: string): boolean {
  return /^\d{4}-\d{2}$/.test(mes) && dataNoIntervalo(`${mes}-01`);
}

export function ultimoDiaDoMes(mes: string): string {
  return somarDias(`${mesVizinho(mes, 1)}-01`, -1);
}

// As segundas-feiras das semanas que tocam o mês (quatro, cinco ou seis).
export function semanasDoMes(mes: string): string[] {
  const semanas: string[] = [];
  const ultimo = ultimoDiaDoMes(mes);
  for (let segunda = segundaDaSemana(`${mes}-01`); segunda <= ultimo; segunda = somarDias(segunda, 7)) {
    semanas.push(segunda);
  }
  return semanas;
}

// Os anos da caixa de seleção: do primeiro da casa até cinco à frente de hoje, mais o que estiver na tela.
export function anosParaEscolher(anoNaTela: number, hoje: string): number[] {
  const primeiro = Math.min(PRIMEIRO_ANO_DA_CASA, anoNaTela);
  const ultimo = Math.max(Number(hoje.slice(0, 4)) + 5, anoNaTela);
  return Array.from({ length: ultimo - primeiro + 1 }, (_, indice) => primeiro + indice);
}

// ——— Contadores, atraso e ordem ———

type PostContado = { data: string | null; formato: Formato; situacao: Situacao };

export type ContadoresDoMes = { feed: number; stories: number; postados: number; total: number };

export function contadoresDoMes(posts: readonly PostContado[], mes: string): ContadoresDoMes {
  const doMes = posts.filter((post) => post.data !== null && post.data.slice(0, 7) === mes);
  const feed = doMes.filter((post) => ehFeed(post.formato)).length;
  return {
    feed,
    stories: doMes.length - feed,
    postados: doMes.filter((post) => post.situacao === "postado").length,
    total: doMes.length,
  };
}

// "Passou do dia": tem data, a data é anterior a hoje e o post ainda não está Postado.
export function passouDoDia(post: { data: string | null; situacao: Situacao }, hoje: string): boolean {
  return post.data !== null && post.data < hoje && post.situacao !== "postado";
}

// Os que passaram do dia, do mais antigo para o mais novo.
export function osQuePassaramDoDia<T extends { data: string | null; hora: string | null; situacao: Situacao }>(
  posts: readonly T[],
  hoje: string,
): T[] {
  return posts
    .filter((post) => passouDoDia(post, hoje))
    .sort((a, b) => {
      const chaveA = `${a.data} ${a.hora ?? "99"}`;
      const chaveB = `${b.data} ${b.hora ?? "99"}`;
      return chaveA < chaveB ? -1 : chaveA > chaveB ? 1 : 0;
    });
}

// A ordem dentro do dia: por hora; os sem hora depois; no empate, feed antes de story; no resto, a ordem em que
// foram criados (a ordenação é estável e a consulta já vem por criação). Devolve uma lista nova.
export function ordenarNoDia<T extends { hora: string | null; formato: Formato }>(posts: readonly T[]): T[] {
  return [...posts].sort((a, b) => {
    const horaA = a.hora ?? "99";
    const horaB = b.hora ?? "99";
    if (horaA !== horaB) return horaA < horaB ? -1 : 1;
    return Number(ehFeed(b.formato)) - Number(ehFeed(a.formato));
  });
}

// O dia sugerido: o primeiro, a partir de hoje, sem post de feed entre `de` e `ate`. Se todos têm (ou o período já
// passou), o próprio começo — nunca antes de hoje.
export function primeiroDiaSemFeed(
  posts: readonly { data: string | null; formato: Formato }[],
  de: string,
  ate: string,
  hoje: string,
): string {
  const inicio = de < hoje ? hoje : de;
  const comFeed = new Set(posts.filter((post) => ehFeed(post.formato)).map((post) => post.data));
  for (let dia = inicio; dia <= ate; dia = somarDias(dia, 1)) {
    if (!comFeed.has(dia)) return dia;
  }
  return inicio;
}

export function diaSugeridoNoMes(
  posts: readonly { data: string | null; formato: Formato }[],
  mes: string,
  hoje: string,
): string {
  return primeiroDiaSemFeed(posts, `${mes}-01`, ultimoDiaDoMes(mes), hoje);
}

export function diaSugeridoNaSemana(
  posts: readonly { data: string | null; formato: Formato }[],
  segunda: string,
  hoje: string,
): string {
  return primeiroDiaSemFeed(posts, segunda, somarDias(segunda, 6), hoje);
}

// ——— A divulgação de um evento da Agenda ———

export type EventoDaAgenda = { id: string; data: string; titulo: string; inicio: string };

// Sete dias antes do evento — ou hoje, se faltar menos.
export function diaDaDivulgacao(dataDoEvento: string, hoje: string): string {
  const antes = somarDias(dataDoEvento, -7);
  return antes < hoje ? hoje : antes;
}

// "Divulgar: Oficina de torno (9/01, 14h)". O nome comprido é cortado com reticências: o dia e a hora sempre cabem.
export function tituloDaDivulgacao(evento: Pick<EventoDaAgenda, "data" | "titulo" | "inicio">): string {
  const comeco = "Divulgar: ";
  const fim = ` (${diaCurto(evento.data)}, ${horaCurta(evento.inicio)})`;
  const cabem = TITULO_MAXIMO - contarCaracteres(comeco) - contarCaracteres(fim);
  const letras = [...evento.titulo.trim()];
  const nome = letras.length <= cabem ? letras.join("") : `${letras.slice(0, cabem - 1).join("").trimEnd()}…`;
  return `${comeco}${nome}${fim}`;
}

// O assunto com que a divulgação nasce: Aquarela quando o nome do evento diz; senão, Aulas e oficinas.
export function chaveDoAssuntoDaDivulgacao(titulo: string): "aquarela" | "aulas" {
  return /aquarela/i.test(titulo) ? "aquarela" : "aulas";
}

// O post que divulga o evento: com dois, vale o de data mais próxima do começo (um em Ideias perde para um com dia).
export function divulgacaoDoEvento<T extends { eventoId: string | null; data: string | null }>(
  posts: readonly T[],
  eventoId: string,
): T | null {
  const doEvento = posts.filter((post) => post.eventoId === eventoId);
  if (doEvento.length === 0) return null;
  return doEvento.reduce((melhor, post) => ((post.data ?? "9999") < (melhor.data ?? "9999") ? post : melhor));
}
