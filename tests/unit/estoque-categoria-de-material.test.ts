import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { esquemaNovoMaterial, esquemaSalvarMaterial, campoDoMaterial } from "@/lib/estoque/esquemas";
import { filtrarSaldos, type SaldoParaLista } from "@/lib/estoque/saldo";
import { FRASE_CODIGO_INVALIDO, textoCodigoJaUsado, tituloDosPreferidos } from "@/lib/estoque/textos";
import {
  CATEGORIAS_DE_MATERIAL,
  ROTULO_DA_CATEGORIA_NO_PLURAL,
  categoriaDeMaterialDaChave,
  categoriasPreferidasDoMaterial,
  codigoValido,
  nomeComCodigo,
  normalizarCodigo,
  separarPorCategoriaPreferida,
  type CategoriaDeMaterial,
} from "@/lib/estoque/categoria-de-material";

// Quick 261211-0fm (esmaltação — entrega 1, migração 0033): o código do material. Quick 261211-cj7
// (migração 0036, Theo no chat em 11/12/2026): o "Tipo" virou categoria de compra — Argila, Esmalte e
// Insumo, achadas pela `chave_do_sistema`.

function lerDoRepositorio(...partes: string[]): string {
  return readFileSync(path.join(process.cwd(), ...partes), "utf8");
}

describe("paridade com o banco", () => {
  it("as três chaves estão no check de db/schema.ts e da 0036, junto da `diferenca`", () => {
    const lista = "in ('diferenca','argila','esmalte','insumo_pecas')";
    expect(lerDoRepositorio("db", "migrations", "0036_categorias-de-material.sql")).toContain(lista);
    // A 0039 (quick 261211-jgz) só acrescenta `custos_evento` no fim — "Custos de eventos", não é material.
    const listaDa0039 = "in ('diferenca','argila','esmalte','insumo_pecas','custos_evento')";
    expect(lerDoRepositorio("db", "schema.ts")).toContain(listaDa0039);
    expect(lerDoRepositorio("db", "migrations", "0039_baixa-de-eventos.sql")).toContain(listaDa0039);
    expect(CATEGORIAS_DE_MATERIAL).toEqual(["argila", "esmalte", "insumo_pecas"]);
  });

  it("o tipo `tipo_material` não existe mais (saiu da 0033 antes de publicar)", () => {
    expect(lerDoRepositorio("db", "schema.ts")).not.toContain("tipo_material");
    expect(lerDoRepositorio("db", "migrations", "0033_esmaltacao.sql")).not.toMatch(
      /^(CREATE TYPE|ALTER TABLE).*tipo_material/m,
    );
  });

  it("a chave da categoria vira categoria de material; outra chave ou nula, nada", () => {
    expect(categoriaDeMaterialDaChave("argila")).toBe("argila");
    expect(categoriaDeMaterialDaChave("esmalte")).toBe("esmalte");
    expect(categoriaDeMaterialDaChave("insumo_pecas")).toBe("insumo_pecas");
    expect(categoriaDeMaterialDaChave("diferenca")).toBeNull();
    expect(categoriaDeMaterialDaChave(null)).toBeNull();
    expect(categoriaDeMaterialDaChave(undefined)).toBeNull();
  });

  it("toda categoria tem rótulo no plural", () => {
    expect(CATEGORIAS_DE_MATERIAL.map((categoria) => ROTULO_DA_CATEGORIA_NO_PLURAL[categoria])).toEqual([
      "Argilas",
      "Esmaltes",
      "Insumos",
    ]);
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

  it("código válido sai normalizado", () => {
    const resultado = salvar({ codigoTexto: " b07 " });
    expect(resultado.success && resultado.data).toMatchObject({ codigoTexto: "B07" });
  });

  it("código vazio vira nulo", () => {
    const resultado = salvar({ codigoTexto: "   " });
    expect(resultado.success && resultado.data).toMatchObject({ codigoTexto: null });
  });

  it("ausente (cliente antigo) fica ausente — a ação não mexe na coluna", () => {
    const resultado = salvar({});
    expect(resultado.success).toBe(true);
    expect(resultado.success && resultado.data.codigoTexto).toBeUndefined();
  });

  it("um `tipoMaterial` que ainda chegue (cliente antigo) é ignorado", () => {
    const resultado = salvar({ tipoMaterial: "esmalte", codigoTexto: "b07" });
    expect(resultado.success).toBe(true);
    expect(resultado.success && "tipoMaterial" in resultado.data).toBe(false);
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

  it("o “+ Novo material” valida o mesmo código", () => {
    const resultado = esquemaNovoMaterial.safeParse({
      nome: "Marfim",
      unidade: "kg",
      categoriaCompraId: ITEM,
      minimoTexto: "0",
      observacoesTexto: "",
      codigoTexto: "ma",
    });
    expect(resultado.success && resultado.data).toMatchObject({ codigoTexto: "MA" });
  });

  it("a frase do código repetido diz qual material já o usa", () => {
    expect(textoCodigoJaUsado("B07", "Verde lago")).toBe(
      "O código B07 já é de “Verde lago”. Escolha outro código, ou tire-o de lá primeiro.",
    );
  });
});

describe("a baixa da ordem: categorias que vêm primeiro no seletor", () => {
  type Item = { id: string; categoriaDeMaterial: CategoriaDeMaterial | null };
  const itens: Item[] = [
    { id: "esponja", categoriaDeMaterial: null },
    { id: "R40", categoriaDeMaterial: "esmalte" },
    { id: "MA", categoriaDeMaterial: "argila" },
    { id: "B07", categoriaDeMaterial: "esmalte" },
    { id: "LO", categoriaDeMaterial: "argila" },
    { id: "pincel", categoriaDeMaterial: "insumo_pecas" },
  ];

  it("argila → Argila; esmalte → Esmalte (reagente é esmalte); outro material → nada", () => {
    expect(categoriasPreferidasDoMaterial("argila")).toEqual(["argila"]);
    expect(categoriasPreferidasDoMaterial("esmalte")).toEqual(["esmalte"]);
    expect(categoriasPreferidasDoMaterial(null)).toEqual([]);
    // A mesma referência a cada chamada (o seletor a usa num `useMemo`).
    expect(categoriasPreferidasDoMaterial("argila")).toBe(categoriasPreferidasDoMaterial("argila"));
  });

  it("separa os preferidos (na ordem das categorias) do resto (na ordem de entrada)", () => {
    const argila = separarPorCategoriaPreferida(itens, ["argila"]);
    expect(argila.preferidos.map((i) => i.id)).toEqual(["MA", "LO"]);
    expect(argila.resto.map((i) => i.id)).toEqual(["esponja", "R40", "B07", "pincel"]);

    const esmalte = separarPorCategoriaPreferida(itens, ["esmalte"]);
    expect(esmalte.preferidos.map((i) => i.id)).toEqual(["R40", "B07"]);
    expect(esmalte.resto.map((i) => i.id)).toEqual(["esponja", "MA", "LO", "pincel"]);
  });

  it("sem item nessas categorias, nada muda", () => {
    const semCategoria = itens.map((item) => ({ ...item, categoriaDeMaterial: null }));
    const resultado = separarPorCategoriaPreferida(semCategoria, ["argila"]);
    expect(resultado.preferidos).toEqual([]);
    expect(resultado.resto).toEqual(semCategoria);
  });

  it("o título da seção: “Argilas”, “Esmaltes”", () => {
    expect(tituloDosPreferidos(["Argilas"])).toBe("Argilas");
    expect(tituloDosPreferidos(["Esmaltes"])).toBe("Esmaltes");
    expect(tituloDosPreferidos(["Argilas", "Esmaltes"])).toBe("Argilas e esmaltes");
  });
});

describe("a lista do Estoque: busca pelo código e pela categoria", () => {
  function saldo(nome: string, categoria: string, codigo: string | null): SaldoParaLista {
    return {
      id: nome,
      nome,
      unidade: "kg",
      ativo: true,
      area: "pecas",
      categoriaCompraNome: categoria,
      saldoMilesimos: 1000,
      estoqueMinimoMilesimos: 0,
      valorCentavos: 0,
      ultimaEntradaComPreco: null,
      teveEntrada: false,
      codigo,
    };
  }
  const lista = [
    saldo("Marfim", "Argila", "MA"),
    saldo("Verde lago", "Esmalte", "B07"),
    saldo("Laguna", "Esmalte", "R40"),
    saldo("Esponja", "Insumo", null),
  ];
  const base = { busca: "", area: null, acabando: false, situacao: "ativos" as const };

  it("a busca casa o código, sem caixa", () => {
    expect(filtrarSaldos(lista, { ...base, busca: "b07" }).map((s) => s.nome)).toEqual(["Verde lago"]);
    expect(filtrarSaldos(lista, { ...base, busca: "r40" }).map((s) => s.nome)).toEqual(["Laguna"]);
  });

  it("a busca casa o nome da categoria — “esmalte” traz os esmaltes (o filtro que o Tipo fazia)", () => {
    expect(filtrarSaldos(lista, { ...base, busca: "esmalte" }).map((s) => s.nome)).toEqual([
      "Verde lago",
      "Laguna",
    ]);
  });
});
