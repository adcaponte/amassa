import { describe, expect, it } from "vitest";

import type { EstadoDoItem } from "@/lib/estoque/custo";
import {
  LIMITE_DE_PESSOAS,
  custoDaLinhaPorPessoa,
  dividirArredondando,
  materialPorPessoaCentavos,
  paraFichaDeConta,
  quantidadesDaTabela,
  receitaCentavos,
  resultadoComPessoas,
  resumoDaFicha,
  sePagaAPartirDe,
  type FichaParaConta,
  type LinhaDeMaterialParaConta,
} from "@/lib/agenda/ficha-evento";

// A conta da ficha de evento (quick 261211-fa2, D-04..D-09). O exemplo de referência é o protótipo do
// Theo ("Eventos e custos AMULETO"): aquarela a R$ 90/pessoa, material R$ 4,09/pessoa, taxa 2,4%.

// Um item cujo custo médio dá exatamente `centavosPorUnidade` (1 unidade = 1000 milésimos).
function estadoComCusto(centavosPorUnidade: number, unidades = 100): EstadoDoItem {
  return {
    saldoMilesimos: unidades * 1000,
    valorCentavos: centavosPorUnidade * unidades,
    ultimaEntradaComPreco: null,
  };
}

const linhaDe = (estado: EstadoDoItem | null, milesimos = 1000, duravel = false, usos: number | null = null): LinhaDeMaterialParaConta => ({
  quantidadeMilesimos: milesimos,
  duravel,
  usos,
  estado,
});

// Protótipo: R$ 90/pessoa, material R$ 4,09/pessoa (uma linha de 1 un a 409 c/un), cartão.
function fichaDoPrototipo(extra: Partial<FichaParaConta> = {}): FichaParaConta {
  return {
    vagas: 10,
    preco: { modelo: "por_pessoa", precoPessoaCentavos: 9000, minimoPessoas: null },
    materiais: [linhaDe(estadoComCusto(409))],
    custos: [],
    meio: "cartao",
    ...extra,
  };
}

describe("receitaCentavos (D-04)", () => {
  it("por pessoa sem mínimo: preço × N", () => {
    const preco = { modelo: "por_pessoa" as const, precoPessoaCentavos: 9000, minimoPessoas: null };
    expect(receitaCentavos(preco, 1)).toBe(9000);
    expect(receitaCentavos(preco, 7)).toBe(63000);
  });

  it("por pessoa com mínimo: preço × max(N, mínimo)", () => {
    const preco = { modelo: "por_pessoa" as const, precoPessoaCentavos: 9000, minimoPessoas: 4 };
    expect(receitaCentavos(preco, 2)).toBe(36000);
    expect(receitaCentavos(preco, 4)).toBe(36000);
    expect(receitaCentavos(preco, 6)).toBe(54000);
  });

  it("pacote 60000 até 8 + 5000 por pessoa a mais", () => {
    const preco = { modelo: "pacote" as const, pacoteCentavos: 60000, pacoteAtePessoas: 8, extraPessoaCentavos: 5000 };
    expect(receitaCentavos(preco, 8)).toBe(60000);
    expect(receitaCentavos(preco, 12)).toBe(80000);
    expect(receitaCentavos(preco, 3)).toBe(60000);
  });

  it("zero pessoas: o evento não acontece, receita zero", () => {
    expect(receitaCentavos({ modelo: "por_pessoa", precoPessoaCentavos: 9000, minimoPessoas: 4 }, 0)).toBe(0);
    expect(
      receitaCentavos({ modelo: "pacote", pacoteCentavos: 60000, pacoteAtePessoas: 8, extraPessoaCentavos: 5000 }, 0),
    ).toBe(0);
  });
});

describe("custoDaLinhaPorPessoa (D-05)", () => {
  it("linha comum: o custo médio da quantidade, um arredondamento", () => {
    // 20 g de um item em g a R$ 78/kg.
    const estado: EstadoDoItem = { saldoMilesimos: 1_000_000, valorCentavos: 7800, ultimaEntradaComPreco: null };
    expect(custoDaLinhaPorPessoa(linhaDe(estado, 20_000))).toEqual({ centavos: 156, semCusto: false });
  });

  it("linha durável (1 un a 100 c/un, 50 usos) → 2 c por pessoa", () => {
    expect(custoDaLinhaPorPessoa(linhaDe(estadoComCusto(100), 1000, true, 50))).toEqual({ centavos: 2, semCusto: false });
  });

  it("sem custo conhecido no Estoque → 0 e semCusto", () => {
    const semNada: EstadoDoItem = { saldoMilesimos: 0, valorCentavos: 0, ultimaEntradaComPreco: null };
    expect(custoDaLinhaPorPessoa(linhaDe(semNada))).toEqual({ centavos: 0, semCusto: true });
  });

  it("item ausente do mapa de saldos → semCusto", () => {
    expect(custoDaLinhaPorPessoa(linhaDe(null))).toEqual({ centavos: 0, semCusto: true });
    const ficha = paraFichaDeConta(
      {
        vagas: 5,
        modeloPreco: "por_pessoa",
        precoPessoaCentavos: 1000,
        minimoPessoas: null,
        pacoteCentavos: null,
        pacoteAtePessoas: null,
        extraPessoaCentavos: null,
        meioEstimado: "pix",
        materiais: [{ itemId: "ausente", quantidadeMilesimos: 1000, duravel: false, usos: null }],
        custos: [],
      },
      new Map(),
    );
    expect(ficha.materiais[0].estado).toBeNull();
    expect(resumoDaFicha(ficha, 0).materiaisSemCusto).toBe(1);
  });

  it("material por pessoa soma as linhas", () => {
    expect(materialPorPessoaCentavos([linhaDe(estadoComCusto(300)), linhaDe(estadoComCusto(109))])).toBe(409);
  });
});

describe("resultadoComPessoas (D-07, D-08)", () => {
  it("protótipo: N=10 → receita 90000, material 4090, taxa 2160, sobra 83750, por pessoa 8375, margem 9306 pb", () => {
    expect(resultadoComPessoas(fichaDoPrototipo(), 10, 240)).toEqual({
      pessoas: 10,
      receitaCentavos: 90000,
      materialCentavos: 4090,
      outrosCentavos: 0,
      taxaCentavos: 2160,
      custosCentavos: 6250,
      sobraCentavos: 83750,
      sobraPorPessoaCentavos: 8375,
      margemPontosBase: 9306,
    });
  });

  it("Pix e dinheiro → taxa 0; cartão → taxaEmCentavos(receita, pb)", () => {
    expect(resultadoComPessoas(fichaDoPrototipo({ meio: "pix" }), 10, 240).taxaCentavos).toBe(0);
    expect(resultadoComPessoas(fichaDoPrototipo({ meio: "dinheiro" }), 10, 240).taxaCentavos).toBe(0);
    expect(resultadoComPessoas(fichaDoPrototipo({ meio: "cartao" }), 10, 350).taxaCentavos).toBe(3150);
  });

  it("outros custos por evento e por pessoa", () => {
    const ficha = fichaDoPrototipo({
      materiais: [],
      meio: "pix",
      custos: [
        { valorCentavos: 12000, base: "evento" },
        { valorCentavos: 1500, base: "pessoa" },
      ],
    });
    const resultado = resultadoComPessoas(ficha, 12, 0);
    expect(resultado.outrosCentavos).toBe(12000 + 1500 * 12);
  });

  it("pacote + custo por pessoa + Pix (o caso b do e2e): 12 pessoas → sobra 50000, por pessoa 4167, margem 6250", () => {
    const ficha: FichaParaConta = {
      vagas: 12,
      preco: { modelo: "pacote", pacoteCentavos: 60000, pacoteAtePessoas: 8, extraPessoaCentavos: 5000 },
      materiais: [],
      custos: [
        { valorCentavos: 12000, base: "evento" },
        { valorCentavos: 1500, base: "pessoa" },
      ],
      meio: "pix",
    };
    const resultado = resultadoComPessoas(ficha, 12, 350);
    expect(resultado.receitaCentavos).toBe(80000);
    expect(resultado.sobraCentavos).toBe(50000);
    expect(resultado.sobraPorPessoaCentavos).toBe(4167);
    expect(resultado.margemPontosBase).toBe(6250);
  });

  it("o caso a do e2e: 2 pessoas com professora → sobra −13030, por pessoa −6515", () => {
    const ficha = fichaDoPrototipo({
      materiais: [linhaDe(estadoComCusto(100), 2000)],
      custos: [{ valorCentavos: 30000, base: "evento" }],
    });
    const lotado = resultadoComPessoas(ficha, 10, 350);
    expect(lotado.sobraCentavos).toBe(54850);
    expect(lotado.sobraPorPessoaCentavos).toBe(5485);
    expect(lotado.margemPontosBase).toBe(6094);
    const dois = resultadoComPessoas(ficha, 2, 350);
    expect(dois.sobraCentavos).toBe(-13030);
    expect(dois.sobraPorPessoaCentavos).toBe(-6515);
    expect(sePagaAPartirDe(ficha, 350)).toBe(4);
  });

  it("zero pessoas → tudo 0, sobra por pessoa e margem null", () => {
    expect(resultadoComPessoas(fichaDoPrototipo({ custos: [{ valorCentavos: 30000, base: "evento" }] }), 0, 240)).toEqual({
      pessoas: 0,
      receitaCentavos: 0,
      materialCentavos: 0,
      outrosCentavos: 0,
      taxaCentavos: 0,
      custosCentavos: 0,
      sobraCentavos: 0,
      sobraPorPessoaCentavos: null,
      margemPontosBase: null,
    });
  });

  it("receita 0 → margem null (pacote de R$ 0 com quem pagaria só o extra)", () => {
    const ficha: FichaParaConta = {
      vagas: 2,
      preco: { modelo: "pacote", pacoteCentavos: 0, pacoteAtePessoas: 5, extraPessoaCentavos: 0 },
      materiais: [],
      custos: [{ valorCentavos: 100, base: "evento" }],
      meio: "pix",
    };
    const resultado = resultadoComPessoas(ficha, 2, 0);
    expect(resultado.receitaCentavos).toBe(0);
    expect(resultado.margemPontosBase).toBeNull();
    expect(resultado.sobraPorPessoaCentavos).toBe(-50);
  });
});

describe("sePagaAPartirDe (D-07)", () => {
  it("com professora 30000 por evento no exemplo do protótipo: se paga a partir de 4", () => {
    const ficha = fichaDoPrototipo({ custos: [{ valorCentavos: 30000, base: "evento" }] });
    // 8375 × 4 ≥ 30000 > 8375 × 3
    expect(sePagaAPartirDe(ficha, 240)).toBe(4);
    expect(resultadoComPessoas(ficha, 3, 240).sobraCentavos).toBeLessThan(0);
    expect(resultadoComPessoas(ficha, 4, 240).sobraCentavos).toBeGreaterThanOrEqual(0);
  });

  it("sem custo fixo: se paga com 1", () => {
    expect(sePagaAPartirDe(fichaDoPrototipo(), 240)).toBe(1);
  });

  it("nunca se paga (preço 500, material 600) → null", () => {
    const ficha = fichaDoPrototipo({
      preco: { modelo: "por_pessoa", precoPessoaCentavos: 500, minimoPessoas: null },
      materiais: [linhaDe(estadoComCusto(600))],
      meio: "pix",
    });
    expect(sePagaAPartirDe(ficha, 0)).toBeNull();
  });

  it("pode passar das vagas", () => {
    const ficha = fichaDoPrototipo({ vagas: 2, custos: [{ valorCentavos: 30000, base: "evento" }] });
    expect(sePagaAPartirDe(ficha, 240)).toBe(4);
  });

  it("busca até o teto de pessoas", () => {
    expect(LIMITE_DE_PESSOAS).toBe(999);
    // Sobra por pessoa de 100 c e um custo de 99800 por evento: só se paga com 998.
    const ficha: FichaParaConta = {
      vagas: 10,
      preco: { modelo: "por_pessoa", precoPessoaCentavos: 100, minimoPessoas: null },
      materiais: [],
      custos: [{ valorCentavos: 99800, base: "evento" }],
      meio: "pix",
    };
    expect(sePagaAPartirDe(ficha, 0)).toBe(998);
  });
});

describe("dividirArredondando — meio-para-longe-do-zero", () => {
  it("50000/12 → 4167; −13030/2 → −6515; −5/2 → −3; 5/2 → 3", () => {
    expect(dividirArredondando(50000, 12)).toBe(4167);
    expect(dividirArredondando(-13030, 2)).toBe(-6515);
    expect(dividirArredondando(-5, 2)).toBe(-3);
    expect(dividirArredondando(5, 2)).toBe(3);
    expect(dividirArredondando(-4, 3)).toBe(-1);
  });

  it("denominador zero lança", () => {
    expect(() => dividirArredondando(1, 0)).toThrow(RangeError);
  });

  it("margem com multiplicação acima de 2^53 continua exata", () => {
    const grande = 900_000_000_000_000;
    expect(dividirArredondando(BigInt(grande) * BigInt(10000), grande)).toBe(10000);
  });
});

describe("quantidadesDaTabela", () => {
  it("10 → [2,4,6,8,10]; 7 → [2,4,6,7]; 1 → [1]; 12 → [2..12]; 30 → [5..30]", () => {
    expect(quantidadesDaTabela(10)).toEqual([2, 4, 6, 8, 10]);
    expect(quantidadesDaTabela(7)).toEqual([2, 4, 6, 7]);
    expect(quantidadesDaTabela(1)).toEqual([1]);
    expect(quantidadesDaTabela(12)).toEqual([2, 4, 6, 8, 10, 12]);
    expect(quantidadesDaTabela(30)).toEqual([5, 10, 15, 20, 25, 30]);
  });

  it("até 6 vagas, uma linha por pessoa", () => {
    expect(quantidadesDaTabela(6)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("vagas inválidas → nenhuma linha", () => {
    expect(quantidadesDaTabela(0)).toEqual([]);
    expect(quantidadesDaTabela(2.5)).toEqual([]);
  });
});

describe("resumoDaFicha", () => {
  it("lotado = vagas, ponto de equilíbrio, tabela e contagem de linhas sem custo", () => {
    const ficha = fichaDoPrototipo({
      materiais: [linhaDe(estadoComCusto(409)), linhaDe(null)],
      custos: [{ valorCentavos: 30000, base: "evento" }],
    });
    const resumo = resumoDaFicha(ficha, 240);
    expect(resumo.lotado.pessoas).toBe(10);
    expect(resumo.sePagaAPartirDe).toBe(4);
    expect(resumo.tabela.map((linha) => linha.pessoas)).toEqual([2, 4, 6, 8, 10]);
    expect(resumo.tabela.at(-1)).toEqual(resumo.lotado);
    expect(resumo.materiaisSemCusto).toBe(1);
  });
});

describe("paraFichaDeConta", () => {
  it("casa os dados do banco com os estados do Estoque, pelos dois modelos", () => {
    const estado = estadoComCusto(100);
    const mapa = new Map([["item-a", estado]]);
    const porPessoa = paraFichaDeConta(
      {
        vagas: 10,
        modeloPreco: "por_pessoa",
        precoPessoaCentavos: 9000,
        minimoPessoas: 4,
        pacoteCentavos: null,
        pacoteAtePessoas: null,
        extraPessoaCentavos: null,
        meioEstimado: "cartao",
        materiais: [{ itemId: "item-a", quantidadeMilesimos: 2000, duravel: true, usos: 50 }],
        custos: [{ valorCentavos: 30000, base: "evento" }],
      },
      mapa,
    );
    expect(porPessoa).toEqual({
      vagas: 10,
      preco: { modelo: "por_pessoa", precoPessoaCentavos: 9000, minimoPessoas: 4 },
      materiais: [{ quantidadeMilesimos: 2000, duravel: true, usos: 50, estado }],
      custos: [{ valorCentavos: 30000, base: "evento" }],
      meio: "cartao",
    });
    const pacote = paraFichaDeConta(
      {
        vagas: 12,
        modeloPreco: "pacote",
        precoPessoaCentavos: null,
        minimoPessoas: null,
        pacoteCentavos: 60000,
        pacoteAtePessoas: 8,
        extraPessoaCentavos: 5000,
        meioEstimado: "pix",
        materiais: [],
        custos: [],
      },
      mapa,
    );
    expect(pacote.preco).toEqual({ modelo: "pacote", pacoteCentavos: 60000, pacoteAtePessoas: 8, extraPessoaCentavos: 5000 });
  });
});
