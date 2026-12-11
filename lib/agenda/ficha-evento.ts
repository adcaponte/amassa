// Módulo puro da Agenda — a CONTA de uma ficha de evento (quick 261211-fa2, entrega 1 de 4; decisões do
// Theo no chat de 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md`, D-04..D-09). Só imports de
// módulos puros (`lib/estoque/custo`, `lib/financeiro/taxa`); nenhuma linha alcança React, Next,
// drizzle-orm, pg ou `@/db`. Não lê o relógio. A MESMA função roda no servidor (a sobra lotada de cada
// cartão da aba Fichas) e no cliente (o painel ao vivo do editor), então os dois nunca discordam.
//
// Regras de arredondamento (decididas no plano):
//   * cada linha de material vira centavos POR PESSOA uma vez — `custoDaQuantidadeCentavos`, razão exata do
//     custo médio ATUAL do Estoque (D-05), durável dividido pelos usos antes do único arredondamento;
//   * material do evento = (Σ por pessoa) × N; taxa = `taxaEmCentavos(receita, pontos base)` só no cartão
//     (D-08: Pix e dinheiro não pagam taxa);
//   * sobra por pessoa e margem com divisão meio-para-longe-do-zero (−5/2 → −3), em BigInt;
//   * zero pessoas = o evento não acontece: tudo zero, sobra por pessoa e margem `null`.
import { custoDaQuantidadeCentavos, type EstadoDoItem } from "@/lib/estoque/custo";
import { taxaEmCentavos } from "@/lib/financeiro/taxa";

// D-03. Redeclarados aqui (não importados do schema) para o módulo continuar puro.
export const TIPOS_DE_FICHA_EVENTO = ["aula_avulsa", "oficina", "aniversario", "evento_contratado"] as const;
export type TipoDeFichaEvento = (typeof TIPOS_DE_FICHA_EVENTO)[number];

export const MODELOS_DE_PRECO = ["por_pessoa", "pacote"] as const;
export type ModeloDePrecoDaFicha = (typeof MODELOS_DE_PRECO)[number];

export const BASES_DE_CUSTO = ["evento", "pessoa"] as const;
export type BaseDoCusto = (typeof BASES_DE_CUSTO)[number];

export const MEIOS_ESTIMADOS = ["pix", "dinheiro", "cartao"] as const;
export type MeioEstimado = (typeof MEIOS_ESTIMADOS)[number];

// O teto de vagas (e da busca do ponto de equilíbrio) — o mesmo do check `fichas_evento_vagas_faixa`.
export const LIMITE_DE_PESSOAS = 999;

// D-04: por pessoa (com mínimo de pessoas cobradas, opcional) OU pacote até N pessoas + por pessoa a mais.
export type ModeloDePreco =
  | { modelo: "por_pessoa"; precoPessoaCentavos: number; minimoPessoas: number | null }
  | { modelo: "pacote"; pacoteCentavos: number; pacoteAtePessoas: number; extraPessoaCentavos: number };

export type LinhaDeMaterialParaConta = {
  // Por pessoa, em milésimos da unidade do item.
  quantidadeMilesimos: number;
  duravel: boolean;
  usos: number | null;
  // O estado do item no Estoque agora; `null` = o item não está no mapa de saldos.
  estado: EstadoDoItem | null;
};

export type LinhaDeCustoParaConta = { valorCentavos: number; base: BaseDoCusto };

export type FichaParaConta = {
  vagas: number;
  preco: ModeloDePreco;
  materiais: readonly LinhaDeMaterialParaConta[];
  custos: readonly LinhaDeCustoParaConta[];
  meio: MeioEstimado;
};

export type ResultadoDaFicha = {
  pessoas: number;
  receitaCentavos: number;
  materialCentavos: number;
  outrosCentavos: number;
  taxaCentavos: number;
  custosCentavos: number;
  sobraCentavos: number;
  sobraPorPessoaCentavos: number | null;
  // Pontos base (10000 = 100%).
  margemPontosBase: number | null;
};

export type ResumoDaFicha = {
  lotado: ResultadoDaFicha;
  sePagaAPartirDe: number | null;
  tabela: ResultadoDaFicha[];
  materiaisSemCusto: number;
};

const ZERO = BigInt(0);
const DOIS = BigInt(2);
const DEZ_MIL = BigInt(10000);

// Divisão inteira meio-para-longe-do-zero: 50000/12 → 4167; −13030/2 → −6515; −5/2 → −3.
export function dividirArredondando(numerador: number | bigint, denominador: number | bigint): number {
  const n0 = BigInt(numerador);
  const d0 = BigInt(denominador);
  if (d0 === ZERO) {
    throw new RangeError("dividirArredondando: denominador zero.");
  }
  const negativo = n0 < ZERO !== d0 < ZERO;
  const n = n0 < ZERO ? -n0 : n0;
  const d = d0 < ZERO ? -d0 : d0;
  const q = (DOIS * n + d) / (DOIS * d);
  return Number(negativo ? -q : q);
}

// O custo de UMA linha para UMA pessoa. Sem custo conhecido no Estoque (saldo zero e nenhuma entrada com
// preço, ou o item fora do mapa) → 0 centavos e `semCusto` — a tela avisa, a conta não inventa preço.
export function custoDaLinhaPorPessoa(linha: LinhaDeMaterialParaConta): { centavos: number; semCusto: boolean } {
  if (!linha.estado) {
    return { centavos: 0, semCusto: true };
  }
  const divisor = linha.duravel && linha.usos ? linha.usos : 1;
  const centavos = custoDaQuantidadeCentavos(linha.estado, linha.quantidadeMilesimos, divisor);
  return centavos === null ? { centavos: 0, semCusto: true } : { centavos, semCusto: false };
}

export function materialPorPessoaCentavos(materiais: readonly LinhaDeMaterialParaConta[]): number {
  return materiais.reduce((total, linha) => total + custoDaLinhaPorPessoa(linha).centavos, 0);
}

// A receita com N pessoas. Por pessoa: preço × max(N, mínimo). Pacote: o pacote cobre até N pessoas e
// cada pessoa a mais paga o valor extra. Zero pessoas = o evento não acontece = receita zero.
export function receitaCentavos(preco: ModeloDePreco, pessoas: number): number {
  if (pessoas <= 0) {
    return 0;
  }
  if (preco.modelo === "por_pessoa") {
    return preco.precoPessoaCentavos * Math.max(pessoas, preco.minimoPessoas ?? 0);
  }
  return preco.pacoteCentavos + Math.max(0, pessoas - preco.pacoteAtePessoas) * preco.extraPessoaCentavos;
}

export function resultadoComPessoas(
  ficha: FichaParaConta,
  pessoas: number,
  taxaCartaoPontosBase: number,
): ResultadoDaFicha {
  if (pessoas <= 0) {
    return {
      pessoas: 0,
      receitaCentavos: 0,
      materialCentavos: 0,
      outrosCentavos: 0,
      taxaCentavos: 0,
      custosCentavos: 0,
      sobraCentavos: 0,
      sobraPorPessoaCentavos: null,
      margemPontosBase: null,
    };
  }
  return resultadoComReceita(ficha, pessoas, receitaCentavos(ficha.preco, pessoas), taxaCartaoPontosBase);
}

// A mesma conta de `resultadoComPessoas`, com a RECEITA dada de fora (quick 261211-guo): a cópia do dia de um
// evento lançado pela ficha usa a receita DO EVENTO — o preço da data × vagas na aula, o valor combinado no
// evento contratado —, não a receita que a ficha sugeriria. Material, outros custos e taxa saem iguais.
export function resultadoComReceita(
  ficha: FichaParaConta,
  pessoas: number,
  receita: number,
  taxaCartaoPontosBase: number,
): ResultadoDaFicha {
  if (pessoas <= 0) {
    return resultadoComPessoas(ficha, 0, taxaCartaoPontosBase);
  }
  const material = materialPorPessoaCentavos(ficha.materiais) * pessoas;
  const outros = ficha.custos.reduce(
    (total, custo) => total + (custo.base === "pessoa" ? custo.valorCentavos * pessoas : custo.valorCentavos),
    0,
  );
  const taxa = ficha.meio === "cartao" ? taxaEmCentavos(receita, taxaCartaoPontosBase) : 0;
  const custos = material + outros + taxa;
  const sobra = receita - custos;
  return {
    pessoas,
    receitaCentavos: receita,
    materialCentavos: material,
    outrosCentavos: outros,
    taxaCentavos: taxa,
    custosCentavos: custos,
    sobraCentavos: sobra,
    sobraPorPessoaCentavos: dividirArredondando(sobra, pessoas),
    margemPontosBase: receita === 0 ? null : dividirArredondando(BigInt(sobra) * DEZ_MIL, receita),
  };
}

// A menor quantidade de pessoas (1..999) com sobra ≥ 0; `null` se nenhuma. Pode passar das vagas — a tela
// diz "só se paga com N pessoas — mais que as V vagas".
export function sePagaAPartirDe(ficha: FichaParaConta, taxaCartaoPontosBase: number): number | null {
  for (let pessoas = 1; pessoas <= LIMITE_DE_PESSOAS; pessoas += 1) {
    if (resultadoComPessoas(ficha, pessoas, taxaCartaoPontosBase).sobraCentavos >= 0) {
      return pessoas;
    }
  }
  return null;
}

// As linhas da tabela por nº de pessoas: passo = max(1, ⌈vagas ÷ 6⌉); os múltiplos do passo abaixo das
// vagas e as vagas por último (10 → 2,4,6,8,10; 7 → 2,4,6,7; 1 → 1; 30 → 5…30).
export function quantidadesDaTabela(vagas: number): number[] {
  if (!Number.isSafeInteger(vagas) || vagas < 1) {
    return [];
  }
  const passo = Math.max(1, Math.ceil(vagas / 6));
  const quantidades: number[] = [];
  for (let pessoas = passo; pessoas < vagas; pessoas += passo) {
    quantidades.push(pessoas);
  }
  quantidades.push(vagas);
  return quantidades;
}

export function resumoDaFicha(ficha: FichaParaConta, taxaCartaoPontosBase: number): ResumoDaFicha {
  return {
    lotado: resultadoComPessoas(ficha, ficha.vagas, taxaCartaoPontosBase),
    sePagaAPartirDe: sePagaAPartirDe(ficha, taxaCartaoPontosBase),
    tabela: quantidadesDaTabela(ficha.vagas).map((pessoas) =>
      resultadoComPessoas(ficha, pessoas, taxaCartaoPontosBase),
    ),
    materiaisSemCusto: ficha.materiais.filter((linha) => custoDaLinhaPorPessoa(linha).semCusto).length,
  };
}

// A ficha como o banco (ou o formulário) a guarda, antes de casar com os estados do Estoque.
export type DadosDaFichaParaConta = {
  vagas: number;
  modeloPreco: ModeloDePrecoDaFicha;
  precoPessoaCentavos: number | null;
  minimoPessoas: number | null;
  pacoteCentavos: number | null;
  pacoteAtePessoas: number | null;
  extraPessoaCentavos: number | null;
  meioEstimado: MeioEstimado;
  materiais: readonly { itemId: string; quantidadeMilesimos: number; duravel: boolean; usos: number | null }[];
  custos: readonly LinhaDeCustoParaConta[];
};

// Casa os dados da ficha com o estado de cada item no Estoque agora (item ausente do mapa → estado null).
export function paraFichaDeConta(
  dados: DadosDaFichaParaConta,
  estadosPorItem: ReadonlyMap<string, EstadoDoItem>,
): FichaParaConta {
  const preco: ModeloDePreco =
    dados.modeloPreco === "pacote"
      ? {
          modelo: "pacote",
          pacoteCentavos: dados.pacoteCentavos ?? 0,
          pacoteAtePessoas: dados.pacoteAtePessoas ?? 1,
          extraPessoaCentavos: dados.extraPessoaCentavos ?? 0,
        }
      : {
          modelo: "por_pessoa",
          precoPessoaCentavos: dados.precoPessoaCentavos ?? 0,
          minimoPessoas: dados.minimoPessoas,
        };
  return {
    vagas: dados.vagas,
    preco,
    materiais: dados.materiais.map((linha) => ({
      quantidadeMilesimos: linha.quantidadeMilesimos,
      duravel: linha.duravel,
      usos: linha.usos,
      estado: estadosPorItem.get(linha.itemId) ?? null,
    })),
    custos: dados.custos.map((custo) => ({ valorCentavos: custo.valorCentavos, base: custo.base })),
    meio: dados.meioEstimado,
  };
}
