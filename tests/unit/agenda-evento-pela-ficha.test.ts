import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { EstadoDoItem } from "@/lib/estoque/custo";
import {
  copiaDaFicha,
  fichaServeParaAula,
  fichaServeParaContratado,
  planejarCobrancaDoContratado,
  valorSugeridoDoContratado,
  vesperaDe,
  type FichaParaCopia,
} from "@/lib/agenda/evento-pela-ficha";
import { somarDias } from "@/lib/producao/calendario";

// Quick 261211-guo (entrega 2 de 4): a regra pura do evento lançado pela ficha — DP-05 (fichas elegíveis),
// D-05 (valor sugerido), D-03 (a cópia do dia) e D-06/DP-06 (parcelas até a véspera).

describe("fichas elegíveis (DP-05)", () => {
  it("aula: aula avulsa ou oficina POR PESSOA", () => {
    expect(fichaServeParaAula({ tipo: "aula_avulsa", modeloPreco: "por_pessoa" })).toBe(true);
    expect(fichaServeParaAula({ tipo: "oficina", modeloPreco: "por_pessoa" })).toBe(true);
    expect(fichaServeParaAula({ tipo: "oficina", modeloPreco: "pacote" })).toBe(false);
    expect(fichaServeParaAula({ tipo: "aniversario", modeloPreco: "por_pessoa" })).toBe(false);
    expect(fichaServeParaAula({ tipo: "evento_contratado", modeloPreco: "por_pessoa" })).toBe(false);
  });

  it("contratado: aniversário ou evento contratado, nos dois modelos", () => {
    expect(fichaServeParaContratado({ tipo: "aniversario", modeloPreco: "por_pessoa" })).toBe(true);
    expect(fichaServeParaContratado({ tipo: "evento_contratado", modeloPreco: "pacote" })).toBe(true);
    expect(fichaServeParaContratado({ tipo: "aula_avulsa", modeloPreco: "por_pessoa" })).toBe(false);
    expect(fichaServeParaContratado({ tipo: "oficina", modeloPreco: "pacote" })).toBe(false);
  });
});

describe("valorSugeridoDoContratado (D-05)", () => {
  it("pacote R$ 800 até 10 + R$ 70 por pessoa a mais, 12 convidados → R$ 940", () => {
    const preco = { modelo: "pacote" as const, pacoteCentavos: 80000, pacoteAtePessoas: 10, extraPessoaCentavos: 7000 };
    expect(valorSugeridoDoContratado(preco, 12)).toBe(94000);
  });

  it("por pessoa R$ 90 com mínimo 8, 5 convidados → R$ 720", () => {
    const preco = { modelo: "por_pessoa" as const, precoPessoaCentavos: 9000, minimoPessoas: 8 };
    expect(valorSugeridoDoContratado(preco, 5)).toBe(72000);
  });

  it("0 convidados → 0", () => {
    const preco = { modelo: "por_pessoa" as const, precoPessoaCentavos: 9000, minimoPessoas: 8 };
    expect(valorSugeridoDoContratado(preco, 0)).toBe(0);
  });
});

describe("planejarCobrancaDoContratado (D-06, DP-06)", () => {
  const hoje = "2026-12-11";

  it("de uma vez: 1 parcela na véspera", () => {
    expect(planejarCobrancaDoContratado({ totalCentavos: 100000, dataDoEvento: "2026-12-21", hoje, vezes: 1 })).toEqual({
      ok: true,
      parcelas: [{ numero: 1, vencimento: "2026-12-20", valorCentavos: 100000 }],
    });
  });

  it("3 vezes: hoje, meio e véspera; o resto na 1ª", () => {
    expect(planejarCobrancaDoContratado({ totalCentavos: 100000, dataDoEvento: "2026-12-21", hoje, vezes: 3 })).toEqual({
      ok: true,
      parcelas: [
        { numero: 1, vencimento: "2026-12-11", valorCentavos: 33334 },
        { numero: 2, vencimento: "2026-12-16", valorCentavos: 33333 },
        { numero: 3, vencimento: "2026-12-20", valorCentavos: 33333 },
      ],
    });
  });

  it("2 vezes: hoje e véspera", () => {
    expect(planejarCobrancaDoContratado({ totalCentavos: 100000, dataDoEvento: "2026-12-21", hoje, vezes: 2 })).toEqual({
      ok: true,
      parcelas: [
        { numero: 1, vencimento: "2026-12-11", valorCentavos: 50000 },
        { numero: 2, vencimento: "2026-12-20", valorCentavos: 50000 },
      ],
    });
  });

  it("não cabem 3 parcelas até a véspera de 12/12", () => {
    const resultado = planejarCobrancaDoContratado({ totalCentavos: 100000, dataDoEvento: "2026-12-13", hoje, vezes: 3 });
    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erro).toMatch(/não cabem 3 parcelas/);
    expect(!resultado.ok && resultado.erro).toMatch(/12\/12/);
    expect(!resultado.ok && resultado.erro).toMatch(/no máximo 2 vezes/);
  });

  it("evento hoje, de uma vez: vence hoje", () => {
    expect(planejarCobrancaDoContratado({ totalCentavos: 50000, dataDoEvento: hoje, hoje, vezes: 1 })).toEqual({
      ok: true,
      parcelas: [{ numero: 1, vencimento: hoje, valorCentavos: 50000 }],
    });
  });

  it("evento hoje, parcelado: só dá para cobrar de uma vez", () => {
    const resultado = planejarCobrancaDoContratado({ totalCentavos: 50000, dataDoEvento: hoje, hoje, vezes: 2 });
    expect(!resultado.ok && resultado.erro).toMatch(/só dá para cobrar de uma vez/);
  });

  it("evento já passou, de uma vez: vence hoje", () => {
    expect(
      planejarCobrancaDoContratado({ totalCentavos: 50000, dataDoEvento: "2026-12-01", hoje, vezes: 1 }),
    ).toEqual({ ok: true, parcelas: [{ numero: 1, vencimento: hoje, valorCentavos: 50000 }] });
  });

  it("evento amanhã, 2 vezes: só uma data possível — cobre de uma vez", () => {
    const resultado = planejarCobrancaDoContratado({ totalCentavos: 50000, dataDoEvento: "2026-12-12", hoje, vezes: 2 });
    expect(!resultado.ok && resultado.erro).toMatch(/cobre de uma vez/);
  });

  it("2 centavos em 3 vezes: valor é pequeno demais", () => {
    const resultado = planejarCobrancaDoContratado({ totalCentavos: 2, dataDoEvento: "2026-12-21", hoje, vezes: 3 });
    expect(!resultado.ok && resultado.erro).toMatch(/valor é pequeno demais/);
  });

  it("13 vezes, 0 vezes e valor zero são recusados", () => {
    expect(planejarCobrancaDoContratado({ totalCentavos: 100000, dataDoEvento: "2027-03-01", hoje, vezes: 13 }).ok).toBe(false);
    expect(planejarCobrancaDoContratado({ totalCentavos: 100000, dataDoEvento: "2027-03-01", hoje, vezes: 0 }).ok).toBe(false);
    expect(planejarCobrancaDoContratado({ totalCentavos: 0, dataDoEvento: "2027-03-01", hoje, vezes: 1 }).ok).toBe(false);
  });

  it("a soma é sempre o total, as datas sobem e a última nunca passa da véspera", () => {
    for (let dias = 2; dias <= 40; dias += 1) {
      const dataDoEvento = somarDias(hoje, dias);
      for (let vezes = 1; vezes <= 12; vezes += 1) {
        const total = 12345 + dias * 7 + vezes;
        const resultado = planejarCobrancaDoContratado({ totalCentavos: total, dataDoEvento, hoje, vezes });
        if (!resultado.ok) {
          expect(vezes).toBeGreaterThan(dias);
          continue;
        }
        expect(resultado.parcelas.reduce((soma, parcela) => soma + parcela.valorCentavos, 0)).toBe(total);
        expect(resultado.parcelas[resultado.parcelas.length - 1].vencimento).toBe(vesperaDe(dataDoEvento));
        for (let k = 1; k < resultado.parcelas.length; k += 1) {
          expect(resultado.parcelas[k].vencimento > resultado.parcelas[k - 1].vencimento).toBe(true);
        }
      }
    }
  });
});

describe("copiaDaFicha (D-03)", () => {
  function estadoComCusto(centavosPorUnidade: number, unidades = 100): EstadoDoItem {
    return { saldoMilesimos: unidades * 1000, valorCentavos: centavosPorUnidade * unidades, ultimaEntradaComPreco: null };
  }

  const ficha: FichaParaCopia = {
    id: "00000000-0000-4000-8000-000000000001",
    nome: "Aquarela de inverno",
    tipo: "aula_avulsa",
    vagas: 10,
    modeloPreco: "por_pessoa",
    precoPessoaCentavos: 9000,
    minimoPessoas: 4,
    pacoteCentavos: null,
    pacoteAtePessoas: null,
    extraPessoaCentavos: null,
    meioEstimado: "cartao",
    materiais: [
      { itemId: "papel", nome: "Papel 300 g", unidade: "un", quantidadeMilesimos: 2000, duravel: false, usos: null },
      { itemId: "pincel", nome: "Pincel redondo", unidade: "un", quantidadeMilesimos: 1000, duravel: true, usos: 20 },
      { itemId: "sumido", nome: "Fita crepe", unidade: "m", quantidadeMilesimos: 500, duravel: false, usos: null },
    ],
    custos: [
      { descricao: "Professora convidada", valorCentavos: 15000, base: "evento" },
      { descricao: "Lanche", valorCentavos: 500, base: "pessoa" },
    ],
  };
  const estados = new Map<string, EstadoDoItem>([
    ["papel", estadoComCusto(150)],
    ["pincel", estadoComCusto(2000)],
  ]);

  const copia = copiaDaFicha({
    ficha,
    estados,
    taxaCartaoPontosBase: 240,
    hoje: "2026-12-11",
    pessoas: 8,
    receitaDoEventoCentavos: 8 * 8500,
  });

  it("congela o custo por pessoa do momento; durável dividido pelos usos; item sem estado → semCusto", () => {
    expect(copia.materiais.map((linha) => [linha.itemId, linha.custoPorPessoaCentavos, linha.semCusto])).toEqual([
      ["papel", 300, false],
      ["pincel", 100, false],
      ["sumido", 0, true],
    ]);
    expect(copia.materiais[1]).toMatchObject({ duravel: true, usos: 20, nome: "Pincel redondo", unidade: "un" });
  });

  it("copia os outros custos e o modelo de preço", () => {
    expect(copia.custos).toEqual(ficha.custos);
    expect(copia.preco).toEqual({ modelo: "por_pessoa", precoPessoaCentavos: 9000, minimoPessoas: 4 });
    expect(copia).toMatchObject({ versao: 1, fichaId: ficha.id, nome: ficha.nome, tipo: "aula_avulsa", vagasDaFicha: 10 });
    expect(copia.copiadaEm).toBe("2026-12-11");
  });

  it("o previsto usa as pessoas e a receita DO EVENTO; taxa do cartão sobre essa receita", () => {
    // Receita 8 × 85,00 = 680,00; material 4,00 × 8 = 32,00; outros 150 + 5 × 8 = 190,00; taxa 2,4% de 680 = 16,32.
    expect(copia.previsto).toEqual({
      pessoas: 8,
      receitaCentavos: 68000,
      receitaDaFichaCentavos: 72000,
      materialCentavos: 3200,
      outrosCentavos: 19000,
      taxaCentavos: 1632,
      sobraCentavos: 68000 - 3200 - 19000 - 1632,
      margemPontosBase: 6495,
    });
  });

  it("Pix e dinheiro não pagam taxa", () => {
    const pix = copiaDaFicha({
      ficha: { ...ficha, meioEstimado: "pix" },
      estados,
      taxaCartaoPontosBase: 240,
      hoje: "2026-12-11",
      pessoas: 8,
      receitaDoEventoCentavos: 68000,
    });
    expect(pix.previsto.taxaCentavos).toBe(0);
    expect(pix.meio).toBe("pix");
  });

  it("sobrevive à ida e volta pelo JSON (jsonb)", () => {
    expect(JSON.parse(JSON.stringify(copia))).toEqual(copia);
  });
});

describe("pureza", () => {
  it("lib/agenda/evento-pela-ficha.ts só importa módulos puros", () => {
    const fonte = readFileSync(join(process.cwd(), "lib/agenda/evento-pela-ficha.ts"), "utf8");
    expect(fonte).not.toMatch(/from "(@\/db|react|next|drizzle-orm|pg)/);
    expect(fonte).not.toMatch(/new Date\(/);
  });
});
