import { describe, expect, it } from "vitest";

import {
  baixadoDaLinhaMudou,
  itensPlanejados,
  linhasDoMaterialUsado,
  materialPrevisto,
  previstoComPlano,
  type BaixaDoItem,
  type PecaComPlanoParaPrevisto,
} from "@/lib/producao/material";

// O "Material usado" por item do plano (quick 261211-0zn): previsto = Σ (gramas da ficha × quantidade da
// linha) por argila e por esmalte escolhidos; o que não tem item fica nas linhas genéricas, como antes.

const MA = "11111111-1111-4111-8111-111111111111";
const LO = "22222222-2222-4222-8222-222222222222";
const B07 = "33333333-3333-4333-8333-333333333333";
const T00 = "44444444-4444-4444-8444-444444444444";
const R40 = "55555555-5555-4555-8555-555555555555";
const CONE = "66666666-6666-4666-8666-666666666666";

const FICHA = { argilaMiligramas: 350_000, esmalteMiligramas: 40_000 };

function peca(
  quantidade: number,
  aMais: number,
  linhas: PecaComPlanoParaPrevisto["linhas"] = [],
  ficha: PecaComPlanoParaPrevisto["ficha"] = FICHA,
): PecaComPlanoParaPrevisto {
  return { quantidade, aMais, ficha, linhas };
}

function baixa(itemId: string, material: BaixaDoItem["material"], gramas: number, unidade: BaixaDoItem["unidade"] = "kg"): BaixaDoItem {
  // `kg`: um milésimo = 1 g. Saída é negativa.
  return { itemId, material, unidade, quantidadeMilesimos: -gramas };
}

describe("previstoComPlano", () => {
  it("ordem sem plano: tudo nas genéricas — igual a materialPrevisto", () => {
    const pecas = [peca(12, 2), peca(5, 0)];
    const previsto = previstoComPlano(pecas, "completo");
    const antigo = materialPrevisto(pecas, "completo");
    expect(previsto.geral).toEqual({ argila: antigo.argilaMg, esmalte: antigo.esmalteMg });
    expect(previsto.itens).toEqual([]);
    expect(previsto.pecasSemFicha).toBe(0);
  });

  it("por item: gramas da ficha × quantidade da LINHA; argila por linha (metade MA, metade LO)", () => {
    const previsto = previstoComPlano(
      [
        peca(10, 2, [
          { quantidade: 8, argilaItemId: MA, esmalteItemId: B07 },
          { quantidade: 4, argilaItemId: LO, esmalteItemId: T00 },
        ]),
      ],
      "completo",
    );
    expect(previsto.geral).toEqual({ argila: 0, esmalte: 0 });
    expect(previsto.itens).toEqual([
      { material: "argila", itemId: MA, previstoMg: 8 * 350_000 },
      { material: "esmalte", itemId: B07, previstoMg: 8 * 40_000 },
      { material: "argila", itemId: LO, previstoMg: 4 * 350_000 },
      { material: "esmalte", itemId: T00, previstoMg: 4 * 40_000 },
    ]);
  });

  it("o mesmo item em duas peças soma numa linha só", () => {
    const previsto = previstoComPlano(
      [
        peca(3, 0, [{ quantidade: 3, argilaItemId: MA, esmalteItemId: null }]),
        peca(2, 0, [{ quantidade: 2, argilaItemId: MA, esmalteItemId: null }]),
      ],
      "completo",
    );
    expect(previsto.itens).toEqual([{ material: "argila", itemId: MA, previstoMg: 5 * 350_000 }]);
    // Sem esmalte escolhido: o esmalte das 5 vai para a genérica.
    expect(previsto.geral).toEqual({ argila: 0, esmalte: 5 * 40_000 });
  });

  it("peça planejada e peça sem plano na mesma ordem", () => {
    const previsto = previstoComPlano(
      [peca(4, 0, [{ quantidade: 4, argilaItemId: MA, esmalteItemId: B07 }]), peca(6, 0)],
      "completo",
    );
    expect(previsto.geral).toEqual({ argila: 6 * 350_000, esmalte: 6 * 40_000 });
    expect(previsto.itens.map((item) => item.itemId)).toEqual([MA, B07]);
  });

  it("começa no biscoito: a argila do plano não vira linha (não se gasta); o esmalte conta", () => {
    const previsto = previstoComPlano(
      [peca(10, 0, [{ quantidade: 10, argilaItemId: MA, esmalteItemId: B07 }])],
      "comeca_no_biscoito",
    );
    expect(previsto.itens).toEqual([{ material: "esmalte", itemId: B07, previstoMg: 10 * 40_000 }]);
    expect(previsto.geral).toEqual({ argila: 0, esmalte: 0 });
    // Uma baixa de MA numa ordem dessas (engano) fica na genérica "Argila", só com o real.
    const linhas = linhasDoMaterialUsado(previsto, [baixa(MA, "argila", 300)]);
    expect(linhas[0]).toMatchObject({ chave: "argila", previstoMg: 0, baixadoMg: 300_000, situacao: null });
  });

  it("termina no biscoito: o esmalte do plano não vira linha", () => {
    const previsto = previstoComPlano([peca(2, 0, [{ quantidade: 2, argilaItemId: MA, esmalteItemId: B07 }])], "biscoito");
    expect(previsto.itens).toEqual([{ material: "argila", itemId: MA, previstoMg: 2 * 350_000 }]);
  });

  it("peça sem ficha (biscoito comprado): previsto 0 no item, peças contadas como sem ficha", () => {
    const previsto = previstoComPlano(
      [peca(20, 0, [{ quantidade: 20, argilaItemId: null, esmalteItemId: B07 }], null)],
      "comeca_no_biscoito",
    );
    expect(previsto.itens).toEqual([{ material: "esmalte", itemId: B07, previstoMg: 0 }]);
    expect(previsto.pecasSemFicha).toBe(20);
  });
});

describe("linhasDoMaterialUsado", () => {
  const previsto = previstoComPlano(
    [
      peca(10, 2, [
        { quantidade: 8, argilaItemId: MA, esmalteItemId: B07 },
        { quantidade: 4, argilaItemId: LO, esmalteItemId: T00 },
      ]),
      peca(5, 0),
    ],
    "completo",
  );

  it("ordem: Argila genérica, argilas do plano, Esmalte genérica, esmaltes do plano, outros", () => {
    const linhas = linhasDoMaterialUsado(previsto, [baixa(R40, null, 150), baixa(CONE, null, 3000, "un")]);
    expect(linhas.map((linha) => linha.chave)).toEqual([
      "argila",
      `argila:${MA}`,
      `argila:${LO}`,
      "esmalte",
      `esmalte:${B07}`,
      `esmalte:${T00}`,
      `outro:${R40}`,
      `outro:${CONE}`,
    ]);
  });

  it("o baixado do item é só daquele item; a genérica fica com as do material fora do plano", () => {
    const outraArgila = "77777777-7777-4777-8777-777777777777";
    const linhas = linhasDoMaterialUsado(previsto, [
      baixa(MA, "argila", 2000),
      baixa(MA, "argila", 500),
      baixa(outraArgila, "argila", 1000),
      baixa(B07, "esmalte", 100),
    ]);
    const ma = linhas.find((linha) => linha.chave === `argila:${MA}`);
    expect(ma).toMatchObject({ previstoMg: 8 * 350_000, baixadoMg: 2_500_000, baixadoMilesimos: 2500 });
    expect(ma?.situacao).toEqual({ tipo: "faltam", diferencaMg: 8 * 350_000 - 2_500_000 });
    const geral = linhas.find((linha) => linha.chave === "argila");
    expect(geral).toMatchObject({ previstoMg: 5 * 350_000, baixadoMg: 1_000_000 });
    const lo = linhas.find((linha) => linha.chave === `argila:${LO}`);
    expect(lo).toMatchObject({ baixadoMg: 0, situacao: { tipo: "faltam", diferencaMg: 4 * 350_000 } });
  });

  it("previsto 0: só o real, sem situação (sem 'faltam')", () => {
    const semFicha = previstoComPlano(
      [peca(20, 0, [{ quantidade: 20, argilaItemId: null, esmalteItemId: B07 }], null)],
      "comeca_no_biscoito",
    );
    const linhas = linhasDoMaterialUsado(semFicha, [baixa(B07, "esmalte", 900)]);
    expect(linhas).toEqual([
      {
        chave: `esmalte:${B07}`,
        material: "esmalte",
        itemId: B07,
        previstoMg: 0,
        baixadoMg: 900_000,
        baixadoMilesimos: 900,
        foraDaConta: 0,
        situacao: null,
      },
    ]);
  });

  it("genérica sem previsto e sem baixa não aparece; com baixa aparece só com o real", () => {
    const tudoPlanejado = previstoComPlano([peca(4, 0, [{ quantidade: 4, argilaItemId: MA, esmalteItemId: B07 }])], "completo");
    expect(linhasDoMaterialUsado(tudoPlanejado, []).map((linha) => linha.chave)).toEqual([`argila:${MA}`, `esmalte:${B07}`]);
    const comBaixaAntiga = linhasDoMaterialUsado(tudoPlanejado, [baixa(LO, "argila", 700)]);
    expect(comBaixaAntiga[0]).toMatchObject({ chave: "argila", previstoMg: 0, baixadoMg: 700_000, situacao: null });
  });

  it("unidade que não se compara com a grama: fora da conta de mg, mas somada em milésimos do item", () => {
    const linhas = linhasDoMaterialUsado(previsto, [baixa(CONE, null, 3000, "un")]);
    expect(linhas.find((linha) => linha.chave === `outro:${CONE}`)).toMatchObject({
      baixadoMg: 0,
      baixadoMilesimos: 3000,
      foraDaConta: 1,
      situacao: null,
    });
  });
});

describe("baixadoDaLinhaMudou — a conferência da Baixa total por linha", () => {
  const previsto = previstoComPlano(
    [peca(4, 0, [{ quantidade: 4, argilaItemId: MA, esmalteItemId: B07 }]), peca(6, 0)],
    "completo",
  );
  const planejados = itensPlanejados(previsto, "argila");
  const baixas = [baixa(MA, "argila", 1000), baixa(LO, "argila", 400)];

  it("linha do item: compara só com as baixas daquele item", () => {
    expect(baixadoDaLinhaMudou(1_000_000, baixas, "argila", MA, planejados)).toBe(false);
    expect(baixadoDaLinhaMudou(0, baixas, "argila", MA, planejados)).toBe(true);
  });

  it("linha genérica: compara com as do material fora do plano", () => {
    expect(baixadoDaLinhaMudou(400_000, baixas, "argila", null, planejados)).toBe(false);
    expect(baixadoDaLinhaMudou(1_400_000, baixas, "argila", null, planejados)).toBe(true);
  });

  it("sem esperado (parcial ou outro): nada a conferir", () => {
    expect(baixadoDaLinhaMudou(null, baixas, "argila", MA, planejados)).toBe(false);
  });
});
