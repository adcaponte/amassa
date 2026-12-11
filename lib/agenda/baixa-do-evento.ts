// Módulo puro da Agenda — a BAIXA DO EVENTO, "Aconteceu: dar baixa" (quick 261211-jgz, entrega 3 de 4; decisões do
// Theo no chat de 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md`, D-01..D-12). Só imports de tipos e de
// funções puras (`./evento-pela-ficha` — só tipos —, `./ficha-evento`, `lib/producao/calendario`); nenhuma linha
// alcança React, Next, drizzle-orm, pg ou `@/db`. Não lê o relógio: `hoje` chega por argumento.
//
// As regras, usadas IGUAIS no servidor (a ação grava, a consulta mostra) e no navegador (a folha sugere):
//   * quem aceita baixa e quem está pendente (D-01, DP-01, DP-09, DP-13);
//   * quantas pessoas a folha sugere (D-02);
//   * o material e os custos sugeridos pela cópia da ficha × pessoas, e a parte dos duráveis (D-03, D-04, DP-05);
//   * a nota da saída do Estoque e a descrição da conta a pagar.
import { formatarDiaMes } from "@/lib/producao/calendario";

import type { CopiaDaFicha } from "./evento-pela-ficha";
import type { Presenca, TipoEvento } from "./tipos";

// DP-04: a categoria das contas da baixa ("Custos de eventos", custo · espaço), achada por esta chave — nunca pelo
// nome, que o dono pode trocar. Espelha o check `categorias_chave_do_sistema_valida` da 0039.
export const CHAVE_CUSTOS_DE_EVENTOS = "custos_evento";

// ——— Quem aceita baixa (D-01, DP-01, DP-13) ———

export type EventoParaBaixa = {
  tipo: TipoEvento;
  data: string;
  fichaEventoId: string | null;
  cancelado: boolean;
  baixaFeita: boolean;
};

export type MotivoSemBaixa = "nao_aceita" | "cancelado" | "ja_baixado" | "data_nao_chegou";

// O tipo aceita baixa? A aula avulsa/oficina SÓ quando lançada pela ficha; o contratado sempre (com ou sem ficha —
// sem ficha não há sugestão nem previsto, DP-13). O mesmo que o check `eventos_baixa_so_pela_ficha_ou_contratado`.
export function tipoAceitaBaixa(evento: Pick<EventoParaBaixa, "tipo" | "fichaEventoId">): boolean {
  return evento.tipo === "contratado" || (evento.tipo === "avulsa" && evento.fichaEventoId !== null);
}

// Por que a baixa NÃO está aberta (a frase da recusa sai daqui), ou `null` quando está. A ordem decide a frase:
// tipo → cancelado → já baixado → data.
export function motivoSemBaixa(evento: EventoParaBaixa, hoje: string): MotivoSemBaixa | null {
  if (!tipoAceitaBaixa(evento)) {
    return "nao_aceita";
  }
  if (evento.cancelado) {
    return "cancelado";
  }
  if (evento.baixaFeita) {
    return "ja_baixado";
  }
  if (evento.data > hoje) {
    return "data_nao_chegou";
  }
  return null;
}

// D-01: o botão "Aconteceu: dar baixa" aparece — a data chegou (hoje ou passado), não cancelado, sem baixa.
export function eventoAceitaBaixa(evento: EventoParaBaixa, hoje: string): boolean {
  return motivoSemBaixa(evento, hoje) === null;
}

// DP-09: pendência no Início — a mesma regra, mas só a data ANTES de hoje (o evento de hoje já está nas linhas do
// dia e a folha tem o botão). `agendaDeHoje` (consultas-inicio.ts) espelha isto em SQL.
export function faltaDarBaixa(evento: EventoParaBaixa, hoje: string): boolean {
  return eventoAceitaBaixa(evento, hoje) && evento.data < hoje;
}

// ——— Pessoas (D-02) ———

// Aula/oficina: as presenças marcadas "Veio". Contratado: os convidados (`vagas`). Editável na folha.
export function pessoasSugeridas({
  tipo,
  vagas,
  presencas,
}: {
  tipo: TipoEvento;
  vagas: number | null;
  presencas: readonly (Presenca | null)[];
}): number {
  if (tipo === "contratado") {
    return vagas ?? 0;
  }
  return presencas.filter((presenca) => presenca === "veio").length;
}

// ——— Sugestão de material e custos (D-03, D-04, DP-05) ———

export type MaterialSugerido = { itemId: string; nome: string; unidade: string; quantidadeMilesimos: number };
export type DuravelDaBaixa = { itemId: string; nome: string; parteCentavos: number };
export type CustoSugerido = { descricao: string; valorCentavos: number };

export type SugestaoDaBaixa = {
  // Só os CONSUMÍVEIS — o que sai do Estoque: quantidade por pessoa × pessoas.
  materiais: MaterialSugerido[];
  // DP-05: os duráveis não saem do Estoque; a folha os mostra só como informação, com a parte deste evento.
  duraveis: DuravelDaBaixa[];
  // Na ordem da cópia: por evento = valor; por pessoa = valor × pessoas.
  custos: CustoSugerido[];
};

export function sugestaoDaBaixa(copia: CopiaDaFicha | null, pessoas: number): SugestaoDaBaixa {
  if (copia === null) {
    return { materiais: [], duraveis: [], custos: [] };
  }
  const n = Math.max(0, pessoas);
  return {
    materiais: copia.materiais
      .filter((material) => !material.duravel)
      .map((material) => ({
        itemId: material.itemId,
        nome: material.nome,
        unidade: material.unidade,
        quantidadeMilesimos: material.quantidadeMilesimos * n,
      })),
    duraveis: copia.materiais
      .filter((material) => material.duravel)
      .map((material) => ({
        itemId: material.itemId,
        nome: material.nome,
        parteCentavos: material.custoPorPessoaCentavos * n,
      })),
    custos: copia.custos.map((custo) => ({
      descricao: custo.descricao,
      valorCentavos: custo.base === "pessoa" ? custo.valorCentavos * n : custo.valorCentavos,
    })),
  };
}

// DP-05: a parte dos duráveis neste evento = Σ custo por pessoa da cópia (já dividido pelos usos) × pessoas — a
// mesma base do previsto, que também inclui essa parte.
export function parteDosDuraveisCentavos(copia: CopiaDaFicha | null, pessoas: number): number {
  return sugestaoDaBaixa(copia, pessoas).duraveis.reduce((total, duravel) => total + duravel.parteCentavos, 0);
}

// ——— Textos gravados ———

// A nota congelada da saída do Estoque: "{título} · dd/mm" (molde `notaDoUsoLivre`). O check
// `movimentacoes_estoque_nota_comprimento` aceita até 160 — o TÍTULO é cortado (em pontos de código, como o
// `length()` do Postgres conta) para a data caber sempre.
const LIMITE_DA_NOTA = 160;
export function notaDaBaixa(titulo: string, data: string): string {
  const sufixo = ` · ${formatarDiaMes(data)}`;
  const tituloLimpo = [...titulo.normalize("NFC").trim()]
    .slice(0, LIMITE_DA_NOTA - [...sufixo].length)
    .join("")
    .trim();
  return `${tituloLimpo}${sufixo}`;
}

function dataPorExtenso(data: string): string {
  return `${formatarDiaMes(data)}/${data.slice(0, 4)}`;
}

// A descrição da linha da conta a pagar: "{descrição do custo} — {título}, dd/mm/aaaa", cortada no limite da
// descrição de linha (o check do Financeiro); a data fica sempre inteira no fim.
export function descricaoDaContaDoEvento(descricao: string, titulo: string, data: string, limite: number): string {
  const sufixo = `, ${dataPorExtenso(data)}`;
  const corpo = `${descricao.normalize("NFC").trim()} — ${titulo.normalize("NFC").trim()}`;
  const cortado = [...corpo].slice(0, Math.max(0, limite - [...sufixo].length)).join("").trimEnd();
  return `${cortado}${sufixo}`;
}
