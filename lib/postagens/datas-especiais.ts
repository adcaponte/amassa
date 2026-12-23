// Módulo puro das Postagens (quick 261223-2bh; briefing §4) — as datas especiais que o calendário mostra, calculadas
// no código (cadastro editável ficou para depois). Só aritmética de datas civis: nenhum `Date`, nenhum relógio.
//
// As móveis saem da Páscoa: Carnaval (terça, Páscoa − 47) e as Cavalhadas de Pirenópolis (três dias a partir do domingo
// de Pentecostes, Páscoa + 49; o Theo confirmou 16, 17 e 18/05 de 2027 no chat, 23/12/2026). A Festa do Divino começa
// uns 15 dias antes e não é marcada, por decisão dele: o feriado municipal é o das Cavalhadas. Duas datas podem cair no mesmo dia (em 2026 o Pentecostes
// é 24/05, o Dia Nacional do Café), então cada dia devolve uma LISTA.
import { segundaDaSemana } from "@/lib/agenda/semana";
import { somarDias } from "@/lib/producao/calendario";

function dataCivil(ano: number, mes: number, dia: number): string {
  return `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

// O domingo de Páscoa no calendário gregoriano (algoritmo de Meeus/Jones/Butcher).
export function domingoDePascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return dataCivil(ano, mes, dia);
}

// O segundo domingo de maio: o domingo da semana do dia 1º é o primeiro.
export function diaDasMaes(ano: number): string {
  const primeiroDomingo = somarDias(segundaDaSemana(dataCivil(ano, 5, 1)), 6);
  return somarDias(primeiroDomingo, 7);
}

export type DataEspecial = { data: string; nome: string };

// As doze do ano (as Cavalhadas são três dias), em ordem de data.
export function datasEspeciaisDoAno(ano: number): DataEspecial[] {
  const pascoa = domingoDePascoa(ano);
  const datas: DataEspecial[] = [
    { data: dataCivil(ano, 1, 1), nome: "Ano-novo" },
    { data: somarDias(pascoa, -47), nome: "Carnaval" },
    { data: pascoa, nome: "Páscoa" },
    { data: diaDasMaes(ano), nome: "Dia das Mães" },
    ...[49, 50, 51].map((dias) => ({ data: somarDias(pascoa, dias), nome: "Cavalhadas" })),
    { data: dataCivil(ano, 5, 24), nome: "Dia Nacional do Café" },
    { data: dataCivil(ano, 6, 12), nome: "Dia dos Namorados" },
    { data: dataCivil(ano, 10, 1), nome: "Dia Internacional do Café" },
    { data: dataCivil(ano, 10, 12), nome: "Dia das Crianças" },
    { data: dataCivil(ano, 12, 25), nome: "Natal" },
  ];
  return datas.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
}

const porAno = new Map<number, ReadonlyMap<string, readonly string[]>>();
const NENHUMA: readonly string[] = [];

// Os nomes das datas especiais de um dia (vazio quando não há). A conta de cada ano é feita uma vez.
export function datasEspeciaisDoDia(data: string): readonly string[] {
  const ano = Number(data.slice(0, 4));
  let doAno = porAno.get(ano);
  if (!doAno) {
    const mapa = new Map<string, string[]>();
    for (const especial of datasEspeciaisDoAno(ano)) {
      mapa.set(especial.data, [...(mapa.get(especial.data) ?? []), especial.nome]);
    }
    doAno = mapa;
    porAno.set(ano, doAno);
  }
  return doAno.get(data) ?? NENHUMA;
}
