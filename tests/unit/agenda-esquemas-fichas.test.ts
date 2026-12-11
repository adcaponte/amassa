import { describe, expect, it } from "vitest";

import {
  errosDaFichaPorCampo,
  esquemaIdDaFichaEvento,
  esquemaSalvarFichaEvento,
} from "@/lib/agenda/esquemas-fichas";
import {
  FRASE_CUSTOS_DEMAIS,
  FRASE_ITEM_REPETIDO,
  FRASE_MATERIAIS_DEMAIS,
  FRASE_MINIMO_PASSA_DAS_VAGAS,
  FRASE_NOME_DA_FICHA,
  FRASE_PACOTE_PASSA_DAS_VAGAS,
  FRASE_USOS_DA_LINHA,
} from "@/lib/agenda/textos-fichas";

// A validação da ficha de evento no servidor (quick 261211-fa2). As faixas espelham os checks da 0037.
const ITEM_A = "0b0b0b0b-0000-4000-8000-00000000000a";
const ITEM_B = "0b0b0b0b-0000-4000-8000-00000000000b";

function valida(extra: Record<string, unknown> = {}) {
  return {
    nome: "  Aula de aquarela  ",
    tipo: "aula_avulsa",
    vagas: 10,
    preco: { modelo: "por_pessoa", precoPessoaCentavos: 9000, minimoPessoas: null },
    materiais: [{ itemId: ITEM_A, quantidadeMilesimos: 2000, duravel: false, usos: null }],
    custos: [{ descricao: " Professora convidada ", valorCentavos: 30000, base: "evento" }],
    meioEstimado: "cartao",
    observacao: "",
    ...extra,
  };
}

function mensagens(entrada: unknown): string[] {
  const resultado = esquemaSalvarFichaEvento.safeParse(entrada);
  return resultado.success ? [] : resultado.error.issues.map((problema) => problema.message);
}

describe("esquemaSalvarFichaEvento", () => {
  it("aceita a ficha válida, apara o nome e a descrição, e a observação vazia vira null", () => {
    const resultado = esquemaSalvarFichaEvento.parse(valida());
    expect(resultado.nome).toBe("Aula de aquarela");
    expect(resultado.custos[0].descricao).toBe("Professora convidada");
    expect(resultado.observacao).toBeNull();
    expect(resultado.id).toBeUndefined();
  });

  it("observação só com espaço vira null; com texto, aparada", () => {
    expect(esquemaSalvarFichaEvento.parse(valida({ observacao: "   " })).observacao).toBeNull();
    expect(esquemaSalvarFichaEvento.parse(valida({ observacao: null })).observacao).toBeNull();
    expect(esquemaSalvarFichaEvento.parse(valida({ observacao: " leva toalha " })).observacao).toBe("leva toalha");
    expect(esquemaSalvarFichaEvento.safeParse(valida({ observacao: "x".repeat(501) })).success).toBe(false);
  });

  it("nome aparado de 1 a 120", () => {
    expect(mensagens(valida({ nome: "   " }))).toContain(FRASE_NOME_DA_FICHA);
    expect(mensagens(valida({ nome: "x".repeat(121) }))).toContain(FRASE_NOME_DA_FICHA);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ nome: "x".repeat(120) })).success).toBe(true);
  });

  it("tipo só nos quatro", () => {
    for (const tipo of ["aula_avulsa", "oficina", "aniversario", "evento_contratado"]) {
      expect(esquemaSalvarFichaEvento.safeParse(valida({ tipo })).success).toBe(true);
    }
    expect(esquemaSalvarFichaEvento.safeParse(valida({ tipo: "fechado" })).success).toBe(false);
  });

  it("vagas de 1 a 999, inteiras", () => {
    expect(esquemaSalvarFichaEvento.safeParse(valida({ vagas: 0 })).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ vagas: 1000 })).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ vagas: 2.5 })).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ vagas: 999 })).success).toBe(true);
  });

  it("por pessoa: preço ≥ 1; mínimo de 1 até as vagas, ou nulo", () => {
    const porPessoa = (precoPessoaCentavos: number, minimoPessoas: number | null) => ({
      preco: { modelo: "por_pessoa", precoPessoaCentavos, minimoPessoas },
    });
    expect(esquemaSalvarFichaEvento.safeParse(valida(porPessoa(0, null))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(porPessoa(9000, 0))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(porPessoa(9000, 10))).success).toBe(true);
    expect(mensagens(valida(porPessoa(9000, 11)))).toEqual([FRASE_MINIMO_PASSA_DAS_VAGAS]);
  });

  it("pacote: valor ≥ 1, até de 1 às vagas, a mais ≥ 0", () => {
    const pacote = (pacoteCentavos: number, pacoteAtePessoas: number, extraPessoaCentavos: number) => ({
      vagas: 12,
      preco: { modelo: "pacote", pacoteCentavos, pacoteAtePessoas, extraPessoaCentavos },
    });
    expect(esquemaSalvarFichaEvento.safeParse(valida(pacote(60000, 8, 5000))).success).toBe(true);
    expect(esquemaSalvarFichaEvento.safeParse(valida(pacote(60000, 8, 0))).success).toBe(true);
    expect(esquemaSalvarFichaEvento.safeParse(valida(pacote(0, 8, 5000))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(pacote(60000, 0, 5000))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(pacote(60000, 8, -1))).success).toBe(false);
    expect(mensagens(valida(pacote(60000, 13, 5000)))).toEqual([FRASE_PACOTE_PASSA_DAS_VAGAS]);
  });

  it("o modelo decide os campos: pacote com preço por pessoa no lugar é recusado", () => {
    expect(
      esquemaSalvarFichaEvento.safeParse(valida({ preco: { modelo: "pacote", precoPessoaCentavos: 9000 } })).success,
    ).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ preco: { modelo: "outro" } })).success).toBe(false);
  });

  it("durável ⇔ usos de 2 a 100000", () => {
    const linha = (duravel: boolean, usos: number | null) => ({
      materiais: [{ itemId: ITEM_A, quantidadeMilesimos: 1000, duravel, usos }],
    });
    expect(esquemaSalvarFichaEvento.safeParse(valida(linha(true, 50))).success).toBe(true);
    expect(mensagens(valida(linha(true, null)))).toEqual([FRASE_USOS_DA_LINHA]);
    expect(mensagens(valida(linha(false, 50)))).toEqual([FRASE_USOS_DA_LINHA]);
    expect(esquemaSalvarFichaEvento.safeParse(valida(linha(true, 1))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(linha(true, 100001))).success).toBe(false);
  });

  it("quantidade por pessoa de 1 a 999999000 milésimos", () => {
    const linha = (quantidadeMilesimos: number) => ({
      materiais: [{ itemId: ITEM_A, quantidadeMilesimos, duravel: false, usos: null }],
    });
    expect(esquemaSalvarFichaEvento.safeParse(valida(linha(0))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(linha(999_999_001))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(linha(1))).success).toBe(true);
  });

  it("o mesmo item duas vezes é recusado, com o caminho da segunda linha", () => {
    const resultado = esquemaSalvarFichaEvento.safeParse(
      valida({
        materiais: [
          { itemId: ITEM_A, quantidadeMilesimos: 1000, duravel: false, usos: null },
          { itemId: ITEM_B, quantidadeMilesimos: 1000, duravel: false, usos: null },
          { itemId: ITEM_A, quantidadeMilesimos: 500, duravel: false, usos: null },
        ],
      }),
    );
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(errosDaFichaPorCampo(resultado.error.issues)).toEqual({ "materiais.2.itemId": FRASE_ITEM_REPETIDO });
    }
  });

  it("até 30 materiais e 20 custos", () => {
    const materiais = Array.from({ length: 31 }, (_, indice) => ({
      itemId: `0b0b0b0b-0000-4000-8000-${String(indice).padStart(12, "0")}`,
      quantidadeMilesimos: 1000,
      duravel: false,
      usos: null,
    }));
    expect(mensagens(valida({ materiais }))).toContain(FRASE_MATERIAIS_DEMAIS);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ materiais: materiais.slice(0, 30) })).success).toBe(true);
    const custos = Array.from({ length: 21 }, () => ({ descricao: "Custo", valorCentavos: 100, base: "pessoa" }));
    expect(mensagens(valida({ custos }))).toContain(FRASE_CUSTOS_DEMAIS);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ custos: custos.slice(0, 20) })).success).toBe(true);
  });

  it("custo: descrição aparada de 1 a 120, valor ≥ 1, base nas duas", () => {
    const custo = (descricao: string, valorCentavos: number, base: string) => ({
      custos: [{ descricao, valorCentavos, base }],
    });
    expect(esquemaSalvarFichaEvento.safeParse(valida(custo("  ", 100, "evento"))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(custo("Monitora", 0, "evento"))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(custo("Monitora", 100, "hora"))).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(valida(custo("Monitora", 100, "pessoa"))).success).toBe(true);
  });

  it("meio estimado nos três", () => {
    for (const meioEstimado of ["pix", "dinheiro", "cartao"]) {
      expect(esquemaSalvarFichaEvento.safeParse(valida({ meioEstimado })).success).toBe(true);
    }
    expect(esquemaSalvarFichaEvento.safeParse(valida({ meioEstimado: "boleto" })).success).toBe(false);
  });

  it("id opcional, mas se vier é uuid", () => {
    expect(esquemaSalvarFichaEvento.safeParse(valida({ id: ITEM_A })).success).toBe(true);
    expect(esquemaSalvarFichaEvento.safeParse(valida({ id: "1" })).success).toBe(false);
  });

  it("entrada torta não derruba o refinamento", () => {
    expect(esquemaSalvarFichaEvento.safeParse(valida({ materiais: "x", preco: null })).success).toBe(false);
    expect(esquemaSalvarFichaEvento.safeParse(null).success).toBe(false);
  });
});

describe("esquemaIdDaFichaEvento", () => {
  it("só uuid", () => {
    expect(esquemaIdDaFichaEvento.safeParse({ id: ITEM_A }).success).toBe(true);
    expect(esquemaIdDaFichaEvento.safeParse({ id: "abc" }).success).toBe(false);
  });
});
