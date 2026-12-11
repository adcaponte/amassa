import { describe, expect, it } from "vitest";

import {
  CODIGO_DO_TRANSPARENTE,
  FRASE_LINHA_COM_UMA_PECA,
  FRASE_LINHAS_DEMAIS,
  FRASE_PRIMEIRA_LINHA_NAO_SE_REMOVE,
  FRASE_PRIMEIRA_LINHA_SEM_PECAS,
  LINHAS_POR_PECA_MAXIMO,
  TEXTO_LINHA_SEM_ESCOLHA,
  ajustar,
  dividir,
  feitasDaPeca,
  fraseAMaisSemEspacoNoPlano,
  fraseSomaDoPlano,
  linhaInicial,
  linhasParaEditar,
  linhasParaGravar,
  marcarPintada,
  pecaTemPlano,
  reequilibrar,
  remover,
  rotuloDoItem,
  textoDaLinhaDoPlano,
  validarPlano,
  type LinhaDoPlano,
} from "@/lib/producao/plano";

// O plano de uma peça da ordem (quick 261211-0zn): as linhas somam pedido + a mais, a primeira fica
// com o resto, nenhuma linha fica com menos de 1, a primeira não se remove, "pintada" põe o T00.

const MA = "11111111-1111-4111-8111-111111111111";
const LO = "22222222-2222-4222-8222-222222222222";
const B07 = "33333333-3333-4333-8333-333333333333";
const T00 = "44444444-4444-4444-8444-444444444444";

function linha(quantidade: number, extra: Partial<LinhaDoPlano> = {}): LinhaDoPlano {
  return { id: null, quantidade, argilaItemId: null, esmalteItemId: null, pintada: false, ...extra };
}

function quantidades(resultado: ReturnType<typeof dividir>): number[] {
  if (!resultado.ok) {
    throw new Error(resultado.erro);
  }
  return resultado.linhas.map((l) => l.quantidade);
}

describe("feitas e plano inicial", () => {
  it("feitas = pedido + a mais", () => {
    expect(feitasDaPeca(12, 2)).toBe(14);
    expect(feitasDaPeca(5, 0)).toBe(5);
  });

  it("peça sem plano abre com UMA linha com todas as feitas, sem escolha", () => {
    expect(linhasParaEditar([], 14)).toEqual([linhaInicial(14)]);
    expect(linhaInicial(14)).toEqual(linha(14));
  });

  it("peça com plano abre com as linhas gravadas (cópias — editar não muda a original)", () => {
    const gravadas = [linha(8, { id: "a", argilaItemId: MA }), linha(4, { id: "b" })];
    const abertas = linhasParaEditar(gravadas, 12);
    expect(abertas).toEqual(gravadas);
    abertas[0].quantidade = 1;
    expect(gravadas[0].quantidade).toBe(8);
  });
});

describe("dividir — a primeira fica com o resto", () => {
  it("acrescenta uma linha com 1 no fim e tira 1 da primeira", () => {
    expect(quantidades(dividir([linha(12)]))).toEqual([11, 1]);
    expect(quantidades(dividir([linha(8), linha(4)]))).toEqual([7, 4, 1]);
  });

  it("a linha nova nasce sem id e sem escolha", () => {
    const resultado = dividir([linha(12, { argilaItemId: MA, esmalteItemId: B07, pintada: true })]);
    expect(resultado.ok && resultado.linhas[1]).toEqual(linha(1));
    // A primeira mantém as escolhas.
    expect(resultado.ok && resultado.linhas[0].argilaItemId).toBe(MA);
  });

  it("recusa quando a primeira só tem 1", () => {
    expect(dividir([linha(1)])).toEqual({ ok: false, erro: FRASE_PRIMEIRA_LINHA_SEM_PECAS });
    expect(dividir([linha(1), linha(5)])).toEqual({ ok: false, erro: FRASE_PRIMEIRA_LINHA_SEM_PECAS });
  });

  it(`recusa a ${LINHAS_POR_PECA_MAXIMO + 1}ª linha`, () => {
    const muitas = [linha(500), ...Array.from({ length: LINHAS_POR_PECA_MAXIMO - 1 }, () => linha(1))];
    expect(dividir(muitas)).toEqual({ ok: false, erro: FRASE_LINHAS_DEMAIS });
  });
});

describe("ajustar — o −/+ das outras linhas", () => {
  it("+ numa linha tira da primeira; − devolve", () => {
    expect(quantidades(ajustar([linha(8), linha(4)], 1, 1))).toEqual([7, 5]);
    expect(quantidades(ajustar([linha(8), linha(4)], 1, -1))).toEqual([9, 3]);
  });

  it("não deixa a linha com menos de 1", () => {
    expect(ajustar([linha(11), linha(1)], 1, -1)).toEqual({ ok: false, erro: FRASE_LINHA_COM_UMA_PECA });
  });

  it("não deixa a primeira com menos de 1", () => {
    expect(ajustar([linha(1), linha(11)], 1, 1)).toEqual({ ok: false, erro: FRASE_PRIMEIRA_LINHA_SEM_PECAS });
  });

  it("a primeira não tem stepper (índice 0 ou fora da lista recusa)", () => {
    expect(ajustar([linha(8), linha(4)], 0, 1).ok).toBe(false);
    expect(ajustar([linha(8), linha(4)], 2, 1).ok).toBe(false);
  });
});

describe("remover — as peças voltam para a primeira", () => {
  it("remove uma linha do meio e devolve as peças", () => {
    expect(quantidades(remover([linha(6), linha(4), linha(2)], 1))).toEqual([10, 2]);
  });

  it("a primeira nunca se remove", () => {
    expect(remover([linha(6), linha(4)], 0)).toEqual({ ok: false, erro: FRASE_PRIMEIRA_LINHA_NAO_SE_REMOVE });
  });
});

describe("reequilibrar — o a mais mudou", () => {
  it("a primeira absorve a diferença, para cima e para baixo", () => {
    expect(quantidades(reequilibrar([linha(8), linha(4)], 14))).toEqual([10, 4]);
    expect(quantidades(reequilibrar([linha(8), linha(4)], 10))).toEqual([6, 4]);
  });

  it("recusa quando a primeira ficaria com 0 ou menos, com frase que diz o que fazer", () => {
    expect(reequilibrar([linha(2), linha(10)], 10)).toEqual({ ok: false, erro: fraseAMaisSemEspacoNoPlano(10, 10) });
    expect(fraseAMaisSemEspacoNoPlano(10, 10)).toContain("Diminua as outras linhas");
  });

  it("peça sem linhas: nada a reequilibrar", () => {
    expect(reequilibrar([], 20)).toEqual({ ok: true, linhas: [] });
  });
});

describe("pintada — padrão Transparente (T00)", () => {
  it("marcar põe o T00 quando ele existe; dá para trocar depois", () => {
    const marcada = marcarPintada(linha(4, { esmalteItemId: B07 }), true, T00);
    expect(marcada).toMatchObject({ pintada: true, esmalteItemId: T00 });
    expect({ ...marcada, esmalteItemId: B07 }).toMatchObject({ pintada: true, esmalteItemId: B07 });
  });

  it("sem T00 no Estoque, marcar não mexe no esmalte", () => {
    expect(marcarPintada(linha(4, { esmalteItemId: B07 }), true, null)).toMatchObject({ pintada: true, esmalteItemId: B07 });
  });

  it("desmarcar não mexe no esmalte", () => {
    expect(marcarPintada(linha(4, { pintada: true, esmalteItemId: T00 }), false, T00)).toMatchObject({
      pintada: false,
      esmalteItemId: T00,
    });
  });

  it("o código do transparente é T00", () => {
    expect(CODIGO_DO_TRANSPARENTE).toBe("T00");
  });
});

describe("validarPlano — a conferência do servidor", () => {
  it("aceita quando as linhas somam as feitas", () => {
    expect(validarPlano([linha(8), linha(4), linha(2)], 14).ok).toBe(true);
  });

  it("recusa soma diferente das feitas, dizendo os dois números", () => {
    expect(validarPlano([linha(8), linha(4)], 14)).toEqual({ ok: false, erro: fraseSomaDoPlano(12, 14) });
    expect(fraseSomaDoPlano(12, 14)).toBe(
      "As linhas somam 12 peças, mas a peça tem 14 para fazer. Confira as quantidades e salve de novo.",
    );
  });

  it("recusa linha com 0, negativa ou fracionada", () => {
    expect(validarPlano([linha(14), linha(0)], 14).ok).toBe(false);
    expect(validarPlano([linha(15), linha(-1)], 14).ok).toBe(false);
    expect(validarPlano([linha(13.5), linha(0.5)], 14).ok).toBe(false);
  });

  it("recusa plano sem linha e com linhas demais", () => {
    expect(validarPlano([], 3).ok).toBe(false);
    const muitas = Array.from({ length: LINHAS_POR_PECA_MAXIMO + 1 }, () => linha(1));
    expect(validarPlano(muitas, LINHAS_POR_PECA_MAXIMO + 1)).toEqual({ ok: false, erro: FRASE_LINHAS_DEMAIS });
  });
});

describe("peça sem escolha nenhuma fica sem plano", () => {
  it("pecaTemPlano: alguma linha com argila, esmalte ou pintada", () => {
    expect(pecaTemPlano([linha(12)])).toBe(false);
    expect(pecaTemPlano([linha(6), linha(6)])).toBe(false);
    expect(pecaTemPlano([linha(6), linha(6, { argilaItemId: LO })])).toBe(true);
    expect(pecaTemPlano([linha(12, { pintada: true })])).toBe(true);
  });

  it("linhasParaGravar: nenhuma quando não há escolha; todas quando há", () => {
    expect(linhasParaGravar([linha(6), linha(6)])).toEqual([]);
    const comEscolha = [linha(6, { argilaItemId: MA }), linha(6)];
    expect(linhasParaGravar(comEscolha)).toEqual(comEscolha);
  });
});

describe("texto da linha", () => {
  const marfim = { nome: "Marfim", codigo: "MA" };
  const verdeLago = { nome: "Verde lago", codigo: "B07" };
  const transparente = { nome: "Transparente", codigo: "T00" };

  it("argila pelo código, esmalte com código e nome, pintada no fim", () => {
    expect(textoDaLinhaDoPlano({ quantidade: 8, argila: marfim, esmalte: verdeLago, pintada: false })).toBe(
      "8× MA · B07 Verde lago",
    );
    expect(
      textoDaLinhaDoPlano({ quantidade: 4, argila: { nome: "Londres", codigo: "LO" }, esmalte: transparente, pintada: true }),
    ).toBe("4× LO · T00 Transparente · pintada");
  });

  it("sem código, o nome; sem escolha, o aviso", () => {
    expect(
      textoDaLinhaDoPlano({ quantidade: 3, argila: { nome: "Grês", codigo: null }, esmalte: { nome: "Azul", codigo: null }, pintada: false }),
    ).toBe("3× Grês · Azul");
    expect(textoDaLinhaDoPlano({ quantidade: 2, argila: null, esmalte: null, pintada: false })).toBe(
      `2× ${TEXTO_LINHA_SEM_ESCOLHA}`,
    );
  });

  it("rótulo do item: código · nome", () => {
    expect(rotuloDoItem(marfim)).toBe("MA · Marfim");
    expect(rotuloDoItem({ nome: "Óxido", codigo: null })).toBe("Óxido");
  });
});

describe("esquemaSalvarPlanoDaOrdem — a forma do que chega do Salvar", async () => {
  const { esquemaSalvarPlanoDaOrdem } = await import("@/lib/producao/esquemas");
  const ORDEM = "55555555-5555-4555-8555-555555555555";
  const PECA = "66666666-6666-4666-8666-666666666666";

  it("aceita peça da casa (a mais nulo) e de encomenda (a mais em texto vira número)", () => {
    const resultado = esquemaSalvarPlanoDaOrdem.safeParse({
      ordemId: ORDEM,
      pecas: [
        { pecaId: PECA, aMaisTexto: null, linhas: [linha(8, { argilaItemId: MA }), linha(4, { pintada: true, esmalteItemId: T00 })] },
        { pecaId: PECA, aMaisTexto: "2", linhas: [linha(5)] },
      ],
    });
    expect(resultado.success && resultado.data.pecas.map((p) => p.aMais)).toEqual([null, 2]);
  });

  it("recusa linha com 0, a mais inválido, id de material que não é uuid e peça sem linha", () => {
    const base = { ordemId: ORDEM, pecas: [{ pecaId: PECA, aMaisTexto: null, linhas: [linha(12)] }] };
    expect(esquemaSalvarPlanoDaOrdem.safeParse(base).success).toBe(true);
    expect(esquemaSalvarPlanoDaOrdem.safeParse({ ...base, pecas: [{ ...base.pecas[0], linhas: [linha(0)] }] }).success).toBe(false);
    expect(esquemaSalvarPlanoDaOrdem.safeParse({ ...base, pecas: [{ ...base.pecas[0], aMaisTexto: "2,5" }] }).success).toBe(false);
    expect(
      esquemaSalvarPlanoDaOrdem.safeParse({ ...base, pecas: [{ ...base.pecas[0], linhas: [linha(12, { argilaItemId: "MA" })] }] }).success,
    ).toBe(false);
    expect(esquemaSalvarPlanoDaOrdem.safeParse({ ...base, pecas: [{ ...base.pecas[0], linhas: [] }] }).success).toBe(false);
  });
});
