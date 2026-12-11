import { describe, expect, it } from "vitest";

import {
  argilasDasCombinacoes,
  capaDaCombinacao,
  codigoDaCombinacao,
  combinacoesIrmas,
  ehCapaEscolhida,
  filtrarCombinacoes,
  fotosDaMaisNova,
  nomesDaCombinacao,
  ordenarCombinacoes,
  podeFotografarALinha,
} from "@/lib/combinacoes/regras";

const MA = { id: "a-ma", nome: "Marfim", codigo: "MA" };
const LO = { id: "a-lo", nome: "Londres", codigo: "LO" };
const BE = { id: "a-be", nome: "Branco everest", codigo: "BE" };
const B07 = { id: "e-b07", nome: "Verde lago", codigo: "B07" };
const B13 = { id: "e-b13", nome: "Pitanga", codigo: "B13" };
const T00 = { id: "e-t00", nome: "Transparente", codigo: "T00" };

type Item = { id: string; nome: string; codigo: string | null };
const combinacao = (id: string, argila: Item, esmalte: Item) => ({ id, argila, esmalte });

describe("codigoDaCombinacao", () => {
  it("junta o código da argila e o do esmalte (MA + B07 → MAB07)", () => {
    expect(codigoDaCombinacao(MA, B07)).toBe("MAB07");
    expect(codigoDaCombinacao(BE, T00)).toBe("BET00");
  });

  it("sem código num dos itens, cai no nome daquele item, com ' + ' entre as partes", () => {
    expect(codigoDaCombinacao({ nome: "Marfim", codigo: null }, B07)).toBe("Marfim + B07");
    expect(codigoDaCombinacao(MA, { nome: "Verde lago", codigo: null })).toBe("MA + Verde lago");
    expect(codigoDaCombinacao({ nome: " Marfim ", codigo: "  " }, { nome: "Verde lago", codigo: null })).toBe(
      "Marfim + Verde lago",
    );
  });
});

describe("nomesDaCombinacao", () => {
  it("é 'argila · esmalte'", () => {
    expect(nomesDaCombinacao(MA, B07)).toBe("Marfim · Verde lago");
  });
});

describe("capaDaCombinacao", () => {
  const fotos = [
    { id: "f1", criadoEm: "2026-12-01T10:00:00-03:00" },
    { id: "f3", criadoEm: "2026-12-05T10:00:00-03:00" },
    { id: "f2", criadoEm: new Date("2026-12-03T10:00:00-03:00") },
  ];

  it("sem foto, não há capa", () => {
    expect(capaDaCombinacao([], null)).toBeNull();
    expect(capaDaCombinacao([], "f1")).toBeNull();
  });

  it("sem marca, é a mais recente", () => {
    expect(capaDaCombinacao(fotos, null)?.id).toBe("f3");
  });

  it("com marca, é a marcada, mesmo não sendo a mais recente", () => {
    expect(capaDaCombinacao(fotos, "f1")?.id).toBe("f1");
  });

  it("marca de uma foto que já saiu cai na mais recente", () => {
    expect(capaDaCombinacao(fotos, "removida")?.id).toBe("f3");
  });

  it("ehCapaEscolhida só com marca que ainda existe", () => {
    expect(ehCapaEscolhida("f1", "f1", fotos)).toBe(true);
    expect(ehCapaEscolhida("f3", null, fotos)).toBe(false);
    expect(ehCapaEscolhida("f9", "f9", fotos)).toBe(false);
  });
});

describe("fotosDaMaisNova", () => {
  it("ordena da mais nova para a mais antiga; empate pelo id, decrescente; não muda a lista recebida", () => {
    const lista = [
      { id: "a", criadoEm: "2026-12-01T10:00:00Z" },
      { id: "c", criadoEm: "2026-12-02T10:00:00Z" },
      { id: "b", criadoEm: "2026-12-02T10:00:00Z" },
    ];
    expect(fotosDaMaisNova(lista).map((foto) => foto.id)).toEqual(["c", "b", "a"]);
    expect(lista.map((foto) => foto.id)).toEqual(["a", "c", "b"]);
  });
});

describe("podeFotografarALinha", () => {
  it("precisa de argila e de esmalte", () => {
    expect(podeFotografarALinha({ argila: MA, esmalte: B07 }, "ativa")).toBe(true);
    expect(podeFotografarALinha({ argila: MA, esmalte: null }, "ativa")).toBe(false);
    expect(podeFotografarALinha({ argila: null, esmalte: B07 }, "ativa")).toBe(false);
  });

  it("vale com a ordem aguardando, ativa ou concluída; nunca cancelada", () => {
    expect(podeFotografarALinha({ argila: MA, esmalte: B07 }, "aguardando_sinal")).toBe(true);
    expect(podeFotografarALinha({ argila: MA, esmalte: B07 }, "concluida")).toBe(true);
    expect(podeFotografarALinha({ argila: MA, esmalte: B07 }, "cancelada")).toBe(false);
  });
});

describe("filtro e ordem da grade", () => {
  const lista = [
    combinacao("c1", LO, B07),
    combinacao("c2", MA, B13),
    combinacao("c3", MA, B07),
    combinacao("c4", BE, T00),
    combinacao("c5", { id: "a-x", nome: "Argila sem código", codigo: null }, B07),
  ];

  it("as pílulas: cada argila com ficha uma vez, pelo código, sem código no fim", () => {
    expect(argilasDasCombinacoes(lista).map((item) => item.nome)).toEqual([
      "Branco everest",
      "Londres",
      "Marfim",
      "Argila sem código",
    ]);
  });

  it("ordena por argila e depois por esmalte", () => {
    expect(ordenarCombinacoes(lista).map((item) => item.id)).toEqual(["c4", "c1", "c3", "c2", "c5"]);
  });

  it("filtra pela argila", () => {
    expect(filtrarCombinacoes(lista, { argilaId: "a-ma", busca: "" }).map((item) => item.id)).toEqual(["c2", "c3"]);
  });

  it("busca pelo código, sem caixa, e pelos nomes, sem acento", () => {
    expect(filtrarCombinacoes(lista, { argilaId: null, busca: "mab07" }).map((item) => item.id)).toEqual(["c3"]);
    expect(filtrarCombinacoes(lista, { argilaId: null, busca: "b07" }).map((item) => item.id)).toEqual([
      "c1",
      "c3",
      "c5",
    ]);
    expect(filtrarCombinacoes(lista, { argilaId: null, busca: "codigo" }).map((item) => item.id)).toEqual(["c5"]);
    expect(filtrarCombinacoes(lista, { argilaId: "a-lo", busca: "verde" }).map((item) => item.id)).toEqual(["c1"]);
  });

  it("busca vazia devolve tudo da argila escolhida", () => {
    expect(filtrarCombinacoes(lista, { argilaId: null, busca: "  " })).toHaveLength(5);
  });
});

describe("combinacoesIrmas", () => {
  it("o mesmo esmalte em outras argilas, só as que existem, sem a própria", () => {
    const lista = [
      combinacao("c1", LO, B07),
      combinacao("c2", MA, B13),
      combinacao("c3", MA, B07),
      combinacao("c4", BE, B07),
    ];
    expect(combinacoesIrmas(lista, lista[2]).map((item) => item.id)).toEqual(["c4", "c1"]);
    expect(combinacoesIrmas(lista, lista[1])).toEqual([]);
  });
});
