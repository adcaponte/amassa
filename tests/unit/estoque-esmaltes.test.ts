import { describe, expect, it } from "vitest";

import {
  agruparEsmaltes,
  contarEsmaltes,
  DIAS_DO_GASTO,
  diasQueRestam,
  filtrarEsmaltes,
  gastoPorItem,
  percentualDaBarra,
  situacaoDoEsmalte,
  SEM_FILTRO,
  textoDosDias,
  tipoDoEsmalte,
  tiposPresentes,
  type EsmalteParaLista,
  type SaidaDoEsmalte,
} from "@/lib/estoque/esmaltes";

// As regras da aba Esmaltes (quick 261221-mri): o tipo pelo código, a situação, a barra, o gasto de 90 dias, os
// dias que restam, os filtros e os grupos. Nomes e números inventados.

let contador = 0;
function esmalte(dados: Partial<EsmalteParaLista>): EsmalteParaLista {
  contador += 1;
  return {
    id: `item-${contador}`,
    nome: "Esmalte",
    codigo: null,
    saldoMilesimos: 9000,
    estoqueMinimoMilesimos: 0,
    ...dados,
  };
}

function saida(dados: Partial<SaidaDoEsmalte>): SaidaDoEsmalte {
  return {
    itemId: "a",
    origem: "manual",
    tipo: "saida",
    destino: "atelie",
    area: "pecas",
    valorCentavos: -100,
    quantidadeMilesimos: -1000,
    ehEstorno: false,
    estornada: false,
    ...dados,
  };
}

describe("tipoDoEsmalte — a primeira letra do código", () => {
  it.each([
    ["R25", "reagente"],
    ["A08", "acetinado"],
    ["B07", "brilhante"],
    ["T00", "transparente"],
    ["C01", "corante"],
    ["c01", "corante"],
    ["X1", "outros"],
    ["07B", "outros"],
    [null, "sem_codigo"],
    ["  ", "sem_codigo"],
  ])("%s → %s", (codigo, tipo) => {
    expect(tipoDoEsmalte(codigo)).toBe(tipo);
  });
});

describe("situacaoDoEsmalte", () => {
  it.each([
    [0, 0, "sem_estoque"],
    [0, 5000, "sem_estoque"],
    [-160, 0, "sem_estoque"],
    [5000, 5000, "acabando"],
    [5001, 5000, "ok"],
    [1, 0, "ok"],
  ])("saldo %d, mínimo %d → %s", (saldoMilesimos, estoqueMinimoMilesimos, situacao) => {
    expect(situacaoDoEsmalte({ saldoMilesimos, estoqueMinimoMilesimos })).toBe(situacao);
  });
});

describe("percentualDaBarra — cheia no dobro do mínimo", () => {
  it.each([
    [5000, 0, null],
    [5000, 5000, 50],
    [10000, 5000, 100],
    [90000, 5000, 100],
    [-1000, 5000, 0],
  ])("saldo %d, mínimo %d → %s", (saldoMilesimos, estoqueMinimoMilesimos, percentual) => {
    expect(percentualDaBarra({ saldoMilesimos, estoqueMinimoMilesimos })).toBe(percentual);
  });
});

describe("gastoPorItem — só saída de verdade (D-08)", () => {
  it("soma o valor absoluto de saída manual com destino (inclusive perda) e de venda", () => {
    const gasto = gastoPorItem([
      saida({ quantidadeMilesimos: -1000 }),
      saida({ destino: "perda", quantidadeMilesimos: -250 }),
      saida({ origem: "venda", destino: null, quantidadeMilesimos: -40 }),
    ]);
    expect(gasto.get("a")).toBe(1290);
  });

  it("ignora ajuste, estornada, a linha do estorno, cancelamento de compra e manual sem destino", () => {
    const gasto = gastoPorItem([
      saida({ tipo: "ajuste", destino: null }),
      saida({ estornada: true }),
      saida({ ehEstorno: true }),
      saida({ origem: "compra", destino: null, ehEstorno: true }),
      saida({ origem: "compra", destino: null }),
      saida({ destino: null }),
    ]);
    expect(gasto.size).toBe(0);
  });

  it("dois itens não se misturam", () => {
    const gasto = gastoPorItem([
      saida({ itemId: "a", quantidadeMilesimos: -1000 }),
      saida({ itemId: "b", quantidadeMilesimos: -300 }),
      saida({ itemId: "a", quantidadeMilesimos: -500 }),
    ]);
    expect([gasto.get("a"), gasto.get("b")]).toEqual([1500, 300]);
  });
});

describe("diasQueRestam e textoDosDias (D-09)", () => {
  it.each([
    [0, 9000, null],
    [-1, 9000, null],
    [9000, 0, null],
    [9000, 9000, 90],
    [1000, 900000, 0],
  ])("saldo %d, gasto %d → %s", (saldo, gasto, dias) => {
    expect(DIAS_DO_GASTO).toBe(90);
    expect(diasQueRestam(saldo, gasto)).toBe(dias);
  });

  it.each([
    [0, "menos de 1 dia"],
    [1, "1 dia"],
    [90, "90 dias"],
    [1200, "1.200 dias"],
  ])("%d → %s", (dias, texto) => {
    expect(textoDosDias(dias)).toBe(texto);
  });
});

describe("filtrarEsmaltes e contarEsmaltes", () => {
  const menta = esmalte({ nome: "Verde menta", codigo: "B06", saldoMilesimos: 0, estoqueMinimoMilesimos: 5000 });
  const maiolica = esmalte({ nome: "Maiólica", codigo: "B75", saldoMilesimos: 3000, estoqueMinimoMilesimos: 5000 });
  const linho = esmalte({ nome: "Linho", codigo: "A25", saldoMilesimos: 3000, estoqueMinimoMilesimos: 5000 });
  const uva = esmalte({ nome: "Uva", codigo: "B30", saldoMilesimos: 9000, estoqueMinimoMilesimos: 5000 });
  const lista = [menta, maiolica, linho, uva];

  it.each([
    ["menta", menta],
    ["MENTA", menta],
    ["b06", menta],
    ["maiolica", maiolica],
  ])("busca “%s” acha", (busca, achado) => {
    expect(filtrarEsmaltes(lista, { ...SEM_FILTRO, busca })).toEqual([achado]);
  });

  it("sem filtro, a lista inteira", () => {
    expect(filtrarEsmaltes(lista, SEM_FILTRO)).toEqual(lista);
  });

  it("situação, tipo e busca se somam", () => {
    expect(filtrarEsmaltes(lista, { situacao: "acabando", tipo: null, busca: "" })).toEqual([maiolica, linho]);
    expect(filtrarEsmaltes(lista, { situacao: "acabando", tipo: "brilhante", busca: "" })).toEqual([maiolica]);
    expect(filtrarEsmaltes(lista, { situacao: "acabando", tipo: "brilhante", busca: "linho" })).toEqual([]);
    expect(filtrarEsmaltes(lista, { situacao: "sem_estoque", tipo: null, busca: "" })).toEqual([menta]);
  });

  it("acabando não inclui sem estoque", () => {
    expect(contarEsmaltes(lista)).toEqual({ todos: 4, acabando: 2, semEstoque: 1 });
  });
});

describe("agruparEsmaltes — R, A, B, T, C, Outros, Sem código", () => {
  it("a ordem dos grupos e dentro deles; grupo vazio não aparece", () => {
    const itens = [
      esmalte({ nome: "Zinco", codigo: null }),
      esmalte({ nome: "Âmbar", codigo: null }),
      esmalte({ nome: "Outro", codigo: "X1" }),
      esmalte({ nome: "Cobalto", codigo: "C01" }),
      esmalte({ nome: "Transparente", codigo: "T00" }),
      esmalte({ nome: "Lago", codigo: "B07" }),
      esmalte({ nome: "Menta", codigo: "B06" }),
      esmalte({ nome: "Maldivas", codigo: "R25" }),
    ];
    const grupos = agruparEsmaltes(itens);
    expect(grupos.map((grupo) => [grupo.rotulo, grupo.itens.map((item) => item.nome)])).toEqual([
      ["Reagentes", ["Maldivas"]],
      ["Brilhantes", ["Menta", "Lago"]],
      ["Transparente", ["Transparente"]],
      ["Corantes", ["Cobalto"]],
      ["Outros", ["Outro"]],
      ["Sem código", ["Âmbar", "Zinco"]],
    ]);
    expect(tiposPresentes(itens).map((tipo) => tipo.valor)).toEqual([
      "reagente",
      "brilhante",
      "transparente",
      "corante",
      "outros",
      "sem_codigo",
    ]);
  });
});
