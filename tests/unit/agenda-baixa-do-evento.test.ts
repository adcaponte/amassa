import { describe, expect, it } from "vitest";

import {
  descricaoDaContaDoEvento,
  eventoAceitaBaixa,
  faltaDarBaixa,
  notaDaBaixa,
  parteDosDuraveisCentavos,
  pessoasSugeridas,
  sugestaoDaBaixa,
  type EventoParaBaixa,
} from "@/lib/agenda/baixa-do-evento";
import type { CopiaDaFicha } from "@/lib/agenda/evento-pela-ficha";

// Quick 261211-jgz (entrega 3 de 4): a regra pura da baixa do evento — D-01 (quem aceita), D-02 (pessoas),
// D-03/D-04 (sugestão de material e custos), DP-05 (duráveis), DP-09 (pendência) e as notas/descrições.

const HOJE = "2026-12-11";

function evento(campos: Partial<EventoParaBaixa>): EventoParaBaixa {
  return {
    tipo: "avulsa",
    data: HOJE,
    fichaEventoId: "ficha-1",
    cancelado: false,
    baixaFeita: false,
    ...campos,
  };
}

function copia(campos: Partial<CopiaDaFicha> = {}): CopiaDaFicha {
  return {
    versao: 1,
    fichaId: "ficha-1",
    nome: "Aquarela",
    tipo: "aula_avulsa",
    copiadaEm: "2026-12-01",
    vagasDaFicha: 8,
    preco: { modelo: "por_pessoa", precoPessoaCentavos: 5000, minimoPessoas: null },
    meio: "pix",
    taxaCartaoPontosBase: 0,
    materiais: [
      {
        itemId: "argila",
        nome: "Argila",
        unidade: "kg",
        quantidadeMilesimos: 500,
        duravel: false,
        usos: null,
        custoPorPessoaCentavos: 450,
        semCusto: false,
      },
      {
        itemId: "pincel",
        nome: "Pincel",
        unidade: "un",
        quantidadeMilesimos: 1000,
        duravel: true,
        usos: 20,
        custoPorPessoaCentavos: 25,
        semCusto: false,
      },
    ],
    custos: [
      { descricao: "Monitora", valorCentavos: 8000, base: "evento" },
      { descricao: "Lanche", valorCentavos: 500, base: "pessoa" },
    ],
    previsto: {
      pessoas: 8,
      receitaCentavos: 40000,
      receitaDaFichaCentavos: 40000,
      materialCentavos: 4000,
      outrosCentavos: 8000,
      taxaCentavos: 0,
      sobraCentavos: 28000,
      margemPontosBase: 7000,
    },
    ...campos,
  };
}

describe("eventoAceitaBaixa (D-01, DP-01, DP-13)", () => {
  it("avulsa com ficha: hoje e no passado sim; amanhã não", () => {
    expect(eventoAceitaBaixa(evento({ data: "2026-12-11" }), HOJE)).toBe(true);
    expect(eventoAceitaBaixa(evento({ data: "2026-12-01" }), HOJE)).toBe(true);
    expect(eventoAceitaBaixa(evento({ data: "2026-12-12" }), HOJE)).toBe(false);
  });

  it("avulsa sem ficha não; contratado sem ficha sim", () => {
    expect(eventoAceitaBaixa(evento({ fichaEventoId: null }), HOJE)).toBe(false);
    expect(eventoAceitaBaixa(evento({ tipo: "contratado", fichaEventoId: null, data: "2026-12-10" }), HOJE)).toBe(true);
  });

  it("turma, fechado, cancelado e já baixado não", () => {
    expect(eventoAceitaBaixa(evento({ tipo: "turma", fichaEventoId: null }), HOJE)).toBe(false);
    expect(eventoAceitaBaixa(evento({ tipo: "fechado", fichaEventoId: null }), HOJE)).toBe(false);
    expect(eventoAceitaBaixa(evento({ cancelado: true }), HOJE)).toBe(false);
    expect(eventoAceitaBaixa(evento({ baixaFeita: true }), HOJE)).toBe(false);
  });
});

describe("faltaDarBaixa (DP-09)", () => {
  it("a mesma regra, mas só com a data ANTES de hoje", () => {
    expect(faltaDarBaixa(evento({ data: "2026-12-11" }), HOJE)).toBe(false);
    expect(faltaDarBaixa(evento({ data: "2026-12-10" }), HOJE)).toBe(true);
    expect(faltaDarBaixa(evento({ data: "2026-12-10", baixaFeita: true }), HOJE)).toBe(false);
    expect(faltaDarBaixa(evento({ data: "2026-12-10", cancelado: true }), HOJE)).toBe(false);
    expect(faltaDarBaixa(evento({ data: "2026-12-10", fichaEventoId: null }), HOJE)).toBe(false);
  });
});

describe("pessoasSugeridas (D-02)", () => {
  it("avulsa: as presenças \"veio\"", () => {
    expect(pessoasSugeridas({ tipo: "avulsa", vagas: 8, presencas: ["veio", "veio", "faltou", "veio"] })).toBe(3);
    expect(pessoasSugeridas({ tipo: "avulsa", vagas: 8, presencas: [null, null] })).toBe(0);
  });

  it("contratado: os convidados", () => {
    expect(pessoasSugeridas({ tipo: "contratado", vagas: 12, presencas: [] })).toBe(12);
  });
});

describe("sugestaoDaBaixa (D-03, D-04, DP-05)", () => {
  it("6 pessoas: só o consumível sai do Estoque; o durável vira parte; custos na ordem da cópia", () => {
    const sugestao = sugestaoDaBaixa(copia(), 6);
    expect(sugestao.materiais).toEqual([
      { itemId: "argila", nome: "Argila", unidade: "kg", quantidadeMilesimos: 3000 },
    ]);
    expect(sugestao.duraveis).toEqual([{ itemId: "pincel", nome: "Pincel", parteCentavos: 150 }]);
    expect(sugestao.custos).toEqual([
      { descricao: "Monitora", valorCentavos: 8000 },
      { descricao: "Lanche", valorCentavos: 3000 },
    ]);
  });

  it("0 pessoas: material e custo por pessoa zerados; o custo por evento fica", () => {
    const sugestao = sugestaoDaBaixa(copia(), 0);
    expect(sugestao.materiais[0].quantidadeMilesimos).toBe(0);
    expect(sugestao.custos).toEqual([
      { descricao: "Monitora", valorCentavos: 8000 },
      { descricao: "Lanche", valorCentavos: 0 },
    ]);
  });

  it("cópia nula (contratado sem ficha): listas vazias", () => {
    expect(sugestaoDaBaixa(null, 6)).toEqual({ materiais: [], duraveis: [], custos: [] });
  });
});

describe("parteDosDuraveisCentavos (DP-05)", () => {
  it("Σ custo por pessoa dos duráveis × pessoas", () => {
    expect(parteDosDuraveisCentavos(copia(), 6)).toBe(150);
    expect(parteDosDuraveisCentavos(copia({ materiais: copia().materiais.slice(0, 1) }), 6)).toBe(0);
    expect(parteDosDuraveisCentavos(null, 6)).toBe(0);
  });
});

describe("notaDaBaixa e descricaoDaContaDoEvento", () => {
  it("nota: \"{título} · dd/mm\", cortando o título para caber em 160", () => {
    expect(notaDaBaixa("Aquarela de inverno", "2026-12-10")).toBe("Aquarela de inverno · 10/12");
    const longa = notaDaBaixa("a".repeat(200), "2026-12-10");
    expect([...longa].length).toBeLessThanOrEqual(160);
    expect(longa.endsWith(" · 10/12")).toBe(true);
  });

  it("conta: \"{descrição} — {título}, dd/mm/aaaa\" dentro do limite", () => {
    const texto = descricaoDaContaDoEvento("Monitora", "Aquarela de inverno", "2026-12-10", 160);
    expect(texto).toBe("Monitora — Aquarela de inverno, 10/12/2026");
    const longa = descricaoDaContaDoEvento("m".repeat(120), "t".repeat(120), "2026-12-10", 160);
    expect([...longa].length).toBeLessThanOrEqual(160);
    expect(longa.endsWith(", 10/12/2026")).toBe(true);
  });
});
