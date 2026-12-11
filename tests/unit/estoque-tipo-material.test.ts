import { describe, expect, it } from "vitest";

import { tipoMaterial } from "@/db/schema";
import { esquemaNovoMaterial, esquemaSalvarMaterial, campoDoMaterial } from "@/lib/estoque/esquemas";
import { filtrarSaldos, type SaldoParaLista } from "@/lib/estoque/saldo";
import {
  FRASE_CODIGO_INVALIDO,
  FRASE_TIPO_INVALIDO,
  textoCodigoJaUsado,
  tituloDosPreferidos,
} from "@/lib/estoque/textos";
import {
  ROTULO_DO_TIPO,
  TIPOS_DE_MATERIAL,
  codigoValido,
  ehTipoMaterial,
  nomeComCodigo,
  normalizarCodigo,
  separarPorTipoPreferido,
  tiposPreferidosDoMaterial,
  type TipoMaterial,
} from "@/lib/estoque/tipo-material";

// Quick 261211-0fm (esmaltação — entrega 1, migração 0033): o tipo e o código do material.

describe("paridade com db/schema.ts", () => {
  it("TIPOS_DE_MATERIAL casa, na mesma ordem, com tipoMaterial.enumValues", () => {
    expect(TIPOS_DE_MATERIAL).toEqual(tipoMaterial.enumValues);
  });

  it("todo tipo tem rótulo", () => {
    expect(TIPOS_DE_MATERIAL.map((tipo) => ROTULO_DO_TIPO[tipo])).toEqual([
      "Argila",
      "Esmalte",
      "Reagente",
      "Insumo",
    ]);
    expect(ehTipoMaterial("esmalte")).toBe(true);
    expect(ehTipoMaterial("oxido")).toBe(false);
    expect(ehTipoMaterial(null)).toBe(false);
  });
});

describe("código", () => {
  it("normaliza: sem espaço (nas pontas e no meio) e em maiúsculas", () => {
    expect(normalizarCodigo("  b07 ")).toBe("B07");
    expect(normalizarCodigo("b 07")).toBe("B07");
    expect(normalizarCodigo("ma")).toBe("MA");
  });

  it("aceita 1 a 6 letras sem acento ou dígitos — a forma do check da 0033", () => {
    for (const bom of ["MA", "LO", "BE", "B07", "A25", "R40", "T00", "1", "ABCDEF"]) {
      expect(codigoValido(bom)).toBe(true);
    }
    for (const ruim of ["", "ABCDEFG", "B-07", "É1", "Ç", "ma"]) {
      expect(codigoValido(ruim)).toBe(false);
    }
  });

  it("nomeComCodigo: “B07 · Verde lago”, ou só o nome", () => {
    expect(nomeComCodigo({ nome: "Verde lago", codigo: "B07" })).toBe("B07 · Verde lago");
    expect(nomeComCodigo({ nome: "Esponja", codigo: null })).toBe("Esponja");
  });
});

describe("esquemas do material (Zod no servidor)", () => {
  const ITEM = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";
  const salvar = (extra: Record<string, unknown>) =>
    esquemaSalvarMaterial.safeParse({ itemId: ITEM, minimoTexto: "0", observacoesTexto: "", ...extra });

  it("tipo e código válidos: o código sai normalizado", () => {
    const resultado = salvar({ tipoMaterial: "esmalte", codigoTexto: " b07 " });
    expect(resultado.success && resultado.data).toMatchObject({ tipoMaterial: "esmalte", codigoTexto: "B07" });
  });

  it("“Sem tipo” (vazio) e código vazio viram nulo", () => {
    const resultado = salvar({ tipoMaterial: "", codigoTexto: "   " });
    expect(resultado.success && resultado.data).toMatchObject({ tipoMaterial: null, codigoTexto: null });
  });

  it("ausentes (cliente antigo) ficam ausentes — a ação não mexe nas colunas", () => {
    const resultado = salvar({});
    expect(resultado.success).toBe(true);
    expect(resultado.success && resultado.data.tipoMaterial).toBeUndefined();
    expect(resultado.success && resultado.data.codigoTexto).toBeUndefined();
  });

  it("código fora da forma → a frase do código, no campo código", () => {
    for (const ruim of ["ABCDEFG", "B-07", "ç1"]) {
      const resultado = salvar({ codigoTexto: ruim });
      expect(resultado.success).toBe(false);
      if (!resultado.success) {
        const problema = resultado.error.issues[0];
        expect(problema.message).toBe(FRASE_CODIGO_INVALIDO);
        expect(campoDoMaterial(problema.path, problema.message)).toBe("codigo");
      }
    }
  });

  it("tipo fora da lista → a frase do tipo, no campo tipo", () => {
    const resultado = salvar({ tipoMaterial: "oxido" });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      const problema = resultado.error.issues[0];
      expect(problema.message).toBe(FRASE_TIPO_INVALIDO);
      expect(campoDoMaterial(problema.path, problema.message)).toBe("tipo");
    }
  });

  it("o “+ Novo material” valida os mesmos dois campos", () => {
    const resultado = esquemaNovoMaterial.safeParse({
      nome: "Marfim",
      unidade: "kg",
      categoriaCompraId: ITEM,
      minimoTexto: "0",
      observacoesTexto: "",
      tipoMaterial: "argila",
      codigoTexto: "ma",
    });
    expect(resultado.success && resultado.data).toMatchObject({ tipoMaterial: "argila", codigoTexto: "MA" });
  });

  it("a frase do código repetido diz qual material já o usa", () => {
    expect(textoCodigoJaUsado("B07", "Verde lago")).toBe(
      "O código B07 já é de “Verde lago”. Escolha outro código, ou tire-o de lá primeiro.",
    );
  });
});

describe("a baixa da ordem: tipos que vêm primeiro no seletor", () => {
  type Item = { id: string; tipoMaterial: TipoMaterial | null };
  const itens: Item[] = [
    { id: "esponja", tipoMaterial: null },
    { id: "R40", tipoMaterial: "reagente" },
    { id: "MA", tipoMaterial: "argila" },
    { id: "B07", tipoMaterial: "esmalte" },
    { id: "LO", tipoMaterial: "argila" },
    { id: "pincel", tipoMaterial: "insumo" },
  ];

  it("argila → argilas; esmalte → esmaltes e reagentes; outro material → nada", () => {
    expect(tiposPreferidosDoMaterial("argila")).toEqual(["argila"]);
    expect(tiposPreferidosDoMaterial("esmalte")).toEqual(["esmalte", "reagente"]);
    expect(tiposPreferidosDoMaterial(null)).toEqual([]);
  });

  it("separa os preferidos (na ordem dos tipos) do resto (na ordem de entrada)", () => {
    const argila = separarPorTipoPreferido(itens, ["argila"]);
    expect(argila.preferidos.map((i) => i.id)).toEqual(["MA", "LO"]);
    expect(argila.resto.map((i) => i.id)).toEqual(["esponja", "R40", "B07", "pincel"]);

    const esmalte = separarPorTipoPreferido(itens, ["esmalte", "reagente"]);
    expect(esmalte.preferidos.map((i) => i.id)).toEqual(["B07", "R40"]);
  });

  it("sem item tipado (antes da 0033 ser usada), nada muda", () => {
    const semTipo = itens.map((item) => ({ ...item, tipoMaterial: null }));
    const resultado = separarPorTipoPreferido(semTipo, ["argila"]);
    expect(resultado.preferidos).toEqual([]);
    expect(resultado.resto).toEqual(semTipo);
  });

  it("o título da seção: “Argilas”, “Esmaltes e reagentes”", () => {
    expect(tituloDosPreferidos(["Argilas"])).toBe("Argilas");
    expect(tituloDosPreferidos(["Esmaltes", "Reagentes"])).toBe("Esmaltes e reagentes");
  });
});

describe("a lista do Estoque: filtro de tipo e busca pelo código", () => {
  function saldo(nome: string, tipoMaterial: TipoMaterial | null, codigo: string | null): SaldoParaLista {
    return {
      id: nome,
      nome,
      unidade: "kg",
      ativo: true,
      area: "pecas",
      categoriaCompraNome: "Insumos de cerâmica",
      saldoMilesimos: 1000,
      estoqueMinimoMilesimos: 0,
      valorCentavos: 0,
      ultimaEntradaComPreco: null,
      teveEntrada: false,
      tipoMaterial,
      codigo,
    };
  }
  const lista = [
    saldo("Marfim", "argila", "MA"),
    saldo("Verde lago", "esmalte", "B07"),
    saldo("Laguna", "reagente", "R40"),
    saldo("Esponja", null, null),
  ];
  const base = { busca: "", area: null, acabando: false, situacao: "ativos" as const };

  it("tipo marcado deixa só os daquele tipo; nulo ou ausente, todos", () => {
    expect(filtrarSaldos(lista, { ...base, tipo: "esmalte" }).map((s) => s.nome)).toEqual(["Verde lago"]);
    expect(filtrarSaldos(lista, { ...base, tipo: null })).toHaveLength(4);
    expect(filtrarSaldos(lista, base)).toHaveLength(4);
  });

  it("a busca casa o código, sem caixa", () => {
    expect(filtrarSaldos(lista, { ...base, busca: "b07" }).map((s) => s.nome)).toEqual(["Verde lago"]);
    expect(filtrarSaldos(lista, { ...base, busca: "ma" }).map((s) => s.nome)).toEqual(["Marfim"]);
  });
});
