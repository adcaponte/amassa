// Módulo puro da Agenda — o evento LANÇADO PELA FICHA (quick 261211-guo, entrega 2 de 4; decisões do Theo no
// chat de 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md`, D-01..D-11). Só imports de módulos
// puros (`./ficha-evento`, `./textos-fichas`, `lib/producao/calendario`, `lib/estoque/custo` — só o tipo);
// nenhuma linha alcança React, Next, drizzle-orm, pg ou `@/db`. Não lê o relógio: `hoje` chega por argumento.
//
// Quatro regras, usadas IGUAIS no servidor (as ações gravam) e no navegador (a folha mostra):
//   * quais fichas servem para a aula avulsa e quais para o evento contratado (DP-05);
//   * o valor sugerido do contratado para N convidados (a mesma `receitaCentavos` da aba Fichas);
//   * a CÓPIA DO DIA (D-03): a ficha como estava no dia do lançamento, com o custo de cada material pelo
//     custo médio daquele dia — a entrega 3 compara previsto × realizado sem depender do custo de amanhã;
//   * as parcelas do contratado até a véspera (D-06, DP-06).
import type { EstadoDoItem } from "@/lib/estoque/custo";
import { diasEntre, formatarDiaMes, somarDias } from "@/lib/producao/calendario";

import {
  custoDaLinhaPorPessoa,
  paraFichaDeConta,
  receitaCentavos,
  resultadoComReceita,
  type BaseDoCusto,
  type DadosDaFichaParaConta,
  type MeioEstimado,
  type ModeloDePreco,
  type ModeloDePrecoDaFicha,
  type TipoDeFichaEvento,
} from "./ficha-evento";
import {
  FRASE_SO_DE_UMA_VEZ,
  FRASE_VALOR_DO_EVENTO,
  FRASE_VEZES_FORA_DA_FAIXA,
  MAXIMO_DE_VEZES_DO_CONTRATADO,
  fraseNaoCabemParcelas,
  fraseValorPequenoDemais,
} from "./textos-fichas";

// O mínimo de uma ficha para decidir se ela serve (a lista resumida da folha Lançar também satisfaz).
export type FichaParaEscolha = { tipo: TipoDeFichaEvento; modeloPreco: ModeloDePrecoDaFicha };

// DP-12: a ficha ATIVA como a folha "Lançar na agenda" a recebe — só o que a folha usa para preencher os campos
// e mostrar o valor sugerido; a conta inteira (a cópia do dia) é refeita no servidor ao lançar.
export type FichaResumida = FichaParaEscolha & {
  id: string;
  nome: string;
  vagas: number;
  preco: ModeloDePreco;
};

// DP-05: a aula avulsa cobra cada inscrição pelo preço da data — só ficha de aula/oficina POR PESSOA.
export function fichaServeParaAula(ficha: FichaParaEscolha): boolean {
  return (ficha.tipo === "aula_avulsa" || ficha.tipo === "oficina") && ficha.modeloPreco === "por_pessoa";
}

// DP-05: o contratado aceita os dois modelos, mas só de fichas de aniversário ou evento contratado.
export function fichaServeParaContratado(ficha: FichaParaEscolha): boolean {
  return ficha.tipo === "aniversario" || ficha.tipo === "evento_contratado";
}

// D-05: o valor pela ficha para N convidados — pacote + extra por pessoa a mais, ou por pessoa × max(N, mínimo).
export function valorSugeridoDoContratado(preco: ModeloDePreco, convidados: number): number {
  return receitaCentavos(preco, convidados);
}

// ——— A cópia do dia (D-03) ———

export type MaterialDaCopia = {
  itemId: string;
  nome: string;
  unidade: string;
  quantidadeMilesimos: number;
  duravel: boolean;
  usos: number | null;
  // O custo POR PESSOA pelo custo médio do Estoque no dia; 0 com `semCusto`.
  custoPorPessoaCentavos: number;
  semCusto: boolean;
};

export type CustoDaCopia = { descricao: string; valorCentavos: number; base: BaseDoCusto };

export type PrevistoDaCopia = {
  pessoas: number;
  // A receita DO EVENTO (aula: preço da data × vagas; contratado: o valor combinado).
  receitaCentavos: number;
  // O que a ficha sugeriria para as mesmas pessoas — guardado à parte para comparar.
  receitaDaFichaCentavos: number;
  materialCentavos: number;
  outrosCentavos: number;
  taxaCentavos: number;
  sobraCentavos: number;
  margemPontosBase: number | null;
};

// Gravada em `eventos.copia_da_ficha` (jsonb). `versao` deixa a entrega 3 ler cópias antigas se o formato mudar.
export type CopiaDaFicha = {
  versao: 1;
  fichaId: string;
  nome: string;
  tipo: TipoDeFichaEvento;
  // A data civil (em Brasília) do lançamento.
  copiadaEm: string;
  vagasDaFicha: number;
  preco: ModeloDePreco;
  meio: MeioEstimado;
  taxaCartaoPontosBase: number;
  materiais: MaterialDaCopia[];
  custos: CustoDaCopia[];
  previsto: PrevistoDaCopia;
};

// A ficha como `obterFichaEvento` a devolve (estruturalmente — este módulo não importa a consulta).
export type FichaParaCopia = Omit<DadosDaFichaParaConta, "materiais" | "custos"> & {
  id: string;
  nome: string;
  tipo: TipoDeFichaEvento;
  materiais: readonly {
    itemId: string;
    nome: string;
    unidade: string;
    quantidadeMilesimos: number;
    duravel: boolean;
    usos: number | null;
  }[];
  custos: readonly CustoDaCopia[];
};

export function copiaDaFicha({
  ficha,
  estados,
  taxaCartaoPontosBase,
  hoje,
  pessoas,
  receitaDoEventoCentavos,
}: {
  ficha: FichaParaCopia;
  estados: ReadonlyMap<string, EstadoDoItem>;
  taxaCartaoPontosBase: number;
  hoje: string;
  pessoas: number;
  receitaDoEventoCentavos: number;
}): CopiaDaFicha {
  const conta = paraFichaDeConta(ficha, estados);
  const resultado = resultadoComReceita(conta, pessoas, receitaDoEventoCentavos, taxaCartaoPontosBase);
  const materiais = ficha.materiais.map((linha, indice) => {
    const custo = custoDaLinhaPorPessoa(conta.materiais[indice]);
    return {
      itemId: linha.itemId,
      nome: linha.nome,
      unidade: linha.unidade,
      quantidadeMilesimos: linha.quantidadeMilesimos,
      duravel: linha.duravel,
      usos: linha.usos,
      custoPorPessoaCentavos: custo.centavos,
      semCusto: custo.semCusto,
    };
  });
  return {
    versao: 1,
    fichaId: ficha.id,
    nome: ficha.nome,
    tipo: ficha.tipo,
    copiadaEm: hoje,
    vagasDaFicha: ficha.vagas,
    preco: conta.preco,
    meio: ficha.meioEstimado,
    taxaCartaoPontosBase,
    materiais,
    custos: ficha.custos.map((custo) => ({
      descricao: custo.descricao,
      valorCentavos: custo.valorCentavos,
      base: custo.base,
    })),
    previsto: {
      pessoas: resultado.pessoas,
      receitaCentavos: resultado.receitaCentavos,
      receitaDaFichaCentavos: receitaCentavos(conta.preco, pessoas),
      materialCentavos: resultado.materialCentavos,
      outrosCentavos: resultado.outrosCentavos,
      taxaCentavos: resultado.taxaCentavos,
      sobraCentavos: resultado.sobraCentavos,
      margemPontosBase: resultado.margemPontosBase,
    },
  };
}

// ——— As parcelas do contratado (D-06, DP-06) ———

export type ParcelaDoContratado = { numero: number; vencimento: string; valorCentavos: number };

export type CobrancaDoContratado = { ok: true; parcelas: ParcelaDoContratado[] } | { ok: false; erro: string };

export function vesperaDe(dataDoEvento: string): string {
  return somarDias(dataDoEvento, -1);
}

// De uma vez: 1 parcela vencendo na véspera (hoje, se a véspera já passou). Parcelado (2..12): a 1ª vence hoje,
// a última na véspera, as do meio espaçadas igualmente em dias; recusa se não cabem N datas diferentes até a
// véspera ou se o evento é hoje/já passou. Valores: divisão inteira com o resto na 1ª — a regra de `gerarPlano`.
export function planejarCobrancaDoContratado({
  totalCentavos,
  dataDoEvento,
  hoje,
  vezes,
}: {
  totalCentavos: number;
  dataDoEvento: string;
  hoje: string;
  vezes: number;
}): CobrancaDoContratado {
  if (!Number.isInteger(vezes) || vezes < 1 || vezes > MAXIMO_DE_VEZES_DO_CONTRATADO) {
    return { ok: false, erro: FRASE_VEZES_FORA_DA_FAIXA };
  }
  if (!Number.isSafeInteger(totalCentavos) || totalCentavos <= 0) {
    return { ok: false, erro: FRASE_VALOR_DO_EVENTO };
  }
  const vespera = vesperaDe(dataDoEvento);
  if (vezes === 1) {
    return {
      ok: true,
      parcelas: [{ numero: 1, vencimento: vespera < hoje ? hoje : vespera, valorCentavos: totalCentavos }],
    };
  }
  if (vespera < hoje) {
    return { ok: false, erro: FRASE_SO_DE_UMA_VEZ };
  }
  const intervalo = diasEntre(hoje, vespera);
  const datasPossiveis = intervalo + 1;
  if (datasPossiveis < vezes) {
    return { ok: false, erro: fraseNaoCabemParcelas(vezes, formatarDiaMes(vespera), datasPossiveis) };
  }
  const base = Math.floor(totalCentavos / vezes);
  if (base <= 0) {
    return { ok: false, erro: fraseValorPequenoDemais(vezes) };
  }
  const resto = totalCentavos - base * vezes;
  const parcelas: ParcelaDoContratado[] = [];
  for (let k = 0; k < vezes; k += 1) {
    parcelas.push({
      numero: k + 1,
      vencimento: somarDias(hoje, Math.round((k * intervalo) / (vezes - 1))),
      valorCentavos: k === 0 ? base + resto : base,
    });
  }
  return { ok: true, parcelas };
}
