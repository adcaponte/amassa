import { describe, expect, it } from "vitest";

import {
  descricaoDaContaDoEvento,
  eventoAceitaBaixa,
  faltaDarBaixa,
  notaDaBaixa,
  parteDosDuraveisCentavos,
  pessoasSugeridas,
  previstoXRealizado,
  resultadoPorTipoDoMes,
  sugestaoDaBaixa,
  tipoDoResultado,
  type EventoParaBaixa,
  type RealizadoDoEvento,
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

// ——— Tarefa 2: previsto × realizado (D-07, DP-10) e Números por tipo (D-09, DP-11) ———

function realizado(campos: Partial<RealizadoDoEvento> = {}): RealizadoDoEvento {
  return {
    pessoas: 6,
    receitaCentavos: 30000,
    aReceberCentavos: 0,
    taxaCentavos: 0,
    materialBaixadoCentavos: 2700,
    parteDosDuraveisCentavos: 150,
    despesasCentavos: 9000,
    contasCanceladas: 0,
    ...campos,
  };
}

describe("previstoXRealizado (D-07, DP-10)", () => {
  it("cada linha com previsto, realizado e diferença = realizado − previsto", () => {
    const conta = previstoXRealizado({ copia: copia(), realizado: realizado() });
    const porChave = Object.fromEntries(conta.linhas.map((linha) => [linha.chave, linha]));
    expect(conta.linhas.map((linha) => linha.chave)).toEqual(["pessoas", "receita", "material", "outros", "taxa", "sobra"]);
    expect(porChave.pessoas).toEqual({ chave: "pessoas", previsto: 8, realizado: 6, diferenca: -2 });
    expect(porChave.receita).toEqual({ chave: "receita", previsto: 40000, realizado: 30000, diferenca: -10000 });
    expect(porChave.material).toEqual({ chave: "material", previsto: 4000, realizado: 2850, diferenca: -1150 });
    expect(porChave.outros).toEqual({ chave: "outros", previsto: 8000, realizado: 9000, diferenca: 1000 });
    expect(porChave.taxa).toEqual({ chave: "taxa", previsto: 0, realizado: 0, diferenca: 0 });
    expect(porChave.sobra).toEqual({ chave: "sobra", previsto: 28000, realizado: 18150, diferenca: -9850 });
    expect(conta.porPessoa).toEqual({ chave: "sobraPorPessoa", previsto: 3500, realizado: 3025, diferenca: -475 });
    expect(conta.parteDosDuraveisCentavos).toBe(150);
  });

  it("0 pessoas: sobra por pessoa realizada nula, sem dividir por zero", () => {
    const conta = previstoXRealizado({ copia: copia(), realizado: realizado({ pessoas: 0 }) });
    expect(conta.porPessoa.realizado).toBeNull();
    expect(conta.porPessoa.diferenca).toBeNull();
  });

  it("cópia nula (contratado sem ficha): previsto nulo em tudo, realizado igual", () => {
    const conta = previstoXRealizado({ copia: null, realizado: realizado() });
    for (const linha of [...conta.linhas, conta.porPessoa]) {
      expect(linha.previsto).toBeNull();
      expect(linha.diferenca).toBeNull();
    }
    expect(conta.linhas.find((linha) => linha.chave === "sobra")?.realizado).toBe(18150);
  });

  it("a taxa realizada entra no custo", () => {
    const conta = previstoXRealizado({ copia: copia(), realizado: realizado({ taxaCentavos: 1050 }) });
    expect(conta.linhas.find((linha) => linha.chave === "sobra")?.realizado).toBe(17100);
    expect(conta.linhas.find((linha) => linha.chave === "taxa")?.realizado).toBe(1050);
  });
});

describe("tipoDoResultado", () => {
  it("o tipo da cópia; contratado sem ficha conta como evento contratado", () => {
    expect(tipoDoResultado("avulsa", copia())).toBe("aula_avulsa");
    expect(tipoDoResultado("contratado", copia({ tipo: "aniversario" }))).toBe("aniversario");
    expect(tipoDoResultado("contratado", null)).toBe("evento_contratado");
  });
});

describe("resultadoPorTipoDoMes (D-09, DP-11)", () => {
  it("linhas na ordem dos tipos de ficha, só os que têm evento, e o total", () => {
    const resumo = resultadoPorTipoDoMes([
      { tipo: "aula_avulsa", pessoas: 6, receitaCentavos: 30000, custosCentavos: 11850 },
      { tipo: "evento_contratado", pessoas: 12, receitaCentavos: 90000, custosCentavos: 20000 },
      { tipo: "aula_avulsa", pessoas: 4, receitaCentavos: 20000, custosCentavos: 5000 },
    ]);
    expect(resumo.linhas).toEqual([
      { tipo: "aula_avulsa", eventos: 2, pessoas: 10, receitaCentavos: 50000, custosCentavos: 16850, sobraCentavos: 33150 },
      { tipo: "evento_contratado", eventos: 1, pessoas: 12, receitaCentavos: 90000, custosCentavos: 20000, sobraCentavos: 70000 },
    ]);
    expect(resumo.total).toEqual({ eventos: 3, pessoas: 22, receitaCentavos: 140000, custosCentavos: 36850, sobraCentavos: 103150 });
  });

  it("lista vazia: sem linhas e total zerado", () => {
    expect(resultadoPorTipoDoMes([])).toEqual({
      linhas: [],
      total: { eventos: 0, pessoas: 0, receitaCentavos: 0, custosCentavos: 0, sobraCentavos: 0 },
    });
  });
});
