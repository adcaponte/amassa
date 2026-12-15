import { describe, expect, it } from "vitest";

import {
  CLIQUES_POR_DIA_NO_MAXIMO,
  dicaDaLoja,
  FILTRO_TODOS,
  fotoIdDoCaminho,
  gruposDaPagina,
  type IndicacaoPublica,
  inicialDoNome,
  LOJAS_CONHECIDAS,
  moverNaLista,
  normalizarTipo,
  numerosDoTopo,
  reconhecerLoja,
  relDoLink,
  TIPOS_DE_PARTIDA,
  tiposDoFiltro,
  tiposParaEscolher,
} from "@/lib/indicacoes/regras";

// Quick 261215-0og: a regra pura das indicações (briefing §2, §5, §6; D-01, D-07, D-10, D-11). Dados inventados.

function indicacao(id: string, tipo: string, extra: Partial<IndicacaoPublica> = {}): IndicacaoPublica {
  return {
    id,
    titulo: `Item ${id}`,
    nota: null,
    url: `https://loja.exemplo.example/${id}`,
    tipo,
    cupom: null,
    fotoId: null,
    afiliado: false,
    fixada: false,
    ...extra,
  };
}

describe("reconhecerLoja (D-10: os oito domínios do §5 e os subdomínios)", () => {
  it.each([
    ["https://www.mercadolivre.com.br/x", "Mercado Livre"],
    ["https://produto.mercadolivre.com.br/MLB-1", "Mercado Livre"],
    ["https://meli.la/abc", "Mercado Livre"],
    ["https://s.shopee.com.br/x", "Shopee"],
    ["https://shope.ee/x", "Shopee"],
    ["https://www.amazon.com.br/x", "Amazon"],
    ["https://amzn.to/x", "Amazon"],
    ["https://www.magazineluiza.com.br/x", "Magalu"],
    ["https://magalu.com/x", "Magalu"],
  ])("%s → %s (conhecida)", (url, nome) => {
    expect(reconhecerLoja(url)).toEqual({ nome, conhecida: true });
  });

  it("domínio desconhecido: o próprio domínio, sem www., em minúsculas", () => {
    expect(reconhecerLoja("https://www.fornecedor.example/a")).toEqual({ nome: "fornecedor.example", conhecida: false });
    expect(reconhecerLoja("https://WWW.Fornecedor.Example/a")).toEqual({ nome: "fornecedor.example", conhecida: false });
  });

  it("não se engana com o domínio da loja no meio de outro host", () => {
    expect(reconhecerLoja("https://mercadolivre.com.br.golpe.example")).toEqual({
      nome: "mercadolivre.com.br.golpe.example",
      conhecida: false,
    });
    expect(reconhecerLoja("https://naomercadolivre.com.br/x")?.conhecida).toBe(false);
  });

  it("amazon.com (sem .br) não está na lista do briefing", () => {
    expect(reconhecerLoja("https://amazon.com/x")).toEqual({ nome: "amazon.com", conhecida: false });
  });

  it("texto que não é endereço → null", () => {
    expect(reconhecerLoja("isto não é um link")).toBeNull();
    expect(reconhecerLoja("")).toBeNull();
  });

  it("a tabela tem exatamente os oito domínios do briefing", () => {
    expect(LOJAS_CONHECIDAS.map((loja) => loja.dominio)).toEqual([
      "mercadolivre.com.br",
      "meli.la",
      "shopee.com.br",
      "shope.ee",
      "amazon.com.br",
      "amzn.to",
      "magazineluiza.com.br",
      "magalu.com",
    ]);
  });
});

describe("dicaDaLoja (o texto embaixo do campo Link)", () => {
  it("loja conhecida", () => {
    expect(dicaDaLoja("https://www.mercadolivre.com.br/x")).toBe(
      "Loja: Mercado Livre. Marcamos como afiliado; desligue se não for.",
    );
  });
  it("site desconhecido", () => {
    expect(dicaDaLoja("https://www.fornecedor.example/a")).toBe("Site: fornecedor.example");
  });
  it("vazio e inválido", () => {
    expect(dicaDaLoja("   ")).toBe("A loja é reconhecida pelo endereço.");
    expect(dicaDaLoja("não é link")).toBe("");
  });
});

describe("relDoLink (§2)", () => {
  it("afiliado avisa o Google; o resto só noopener", () => {
    expect(relDoLink(true)).toBe("sponsored nofollow noopener");
    expect(relDoLink(false)).toBe("noopener");
  });
});

describe("gruposDaPagina (D-01, D-11)", () => {
  const lista = [
    indicacao("1", "Aquarela", { fixada: true }),
    indicacao("2", "Aquarela"),
    indicacao("3", "Cerâmica", { fixada: true }),
    indicacao("4", "Fornecedores"),
    indicacao("5", "Aquarela"),
    indicacao("6", "Café", { fixada: true }),
  ];

  it("Todos: 'Mais usados' (tipo null) com as fixadas na ordem; depois um grupo por tipo, só com as não fixadas", () => {
    const grupos = gruposDaPagina(lista, FILTRO_TODOS);
    expect(grupos.map((grupo) => [grupo.tipo, grupo.indicacoes.map((i) => i.id)])).toEqual([
      [null, ["1", "3", "6"]],
      ["Aquarela", ["2", "5"]],
      ["Fornecedores", ["4"]],
    ]);
  });

  it("tipo cujas indicações são todas fixadas não tem grupo em Todos", () => {
    const grupos = gruposDaPagina(lista, FILTRO_TODOS);
    expect(grupos.some((grupo) => grupo.tipo === "Cerâmica" || grupo.tipo === "Café")).toBe(false);
  });

  it("sem fixadas, nada de 'Mais usados'", () => {
    const grupos = gruposDaPagina([indicacao("a", "Café"), indicacao("b", "Aquarela")], FILTRO_TODOS);
    expect(grupos.map((grupo) => grupo.tipo)).toEqual(["Café", "Aquarela"]);
  });

  it("um tipo: um grupo só, com TODAS daquele tipo (fixadas incluídas), na ordem", () => {
    expect(gruposDaPagina(lista, "Aquarela")).toEqual([
      { tipo: "Aquarela", indicacoes: [lista[0], lista[1], lista[4]] },
    ]);
    expect(gruposDaPagina(lista, "Cerâmica")).toEqual([{ tipo: "Cerâmica", indicacoes: [lista[2]] }]);
  });

  it("tipo inexistente → []", () => {
    expect(gruposDaPagina(lista, "Ferramentas")).toEqual([]);
  });

  it("lista vazia → []", () => {
    expect(gruposDaPagina([], FILTRO_TODOS)).toEqual([]);
  });
});

describe("tiposDoFiltro", () => {
  it("Todos (null) e os tipos com indicação, na ordem da primeira aparição", () => {
    expect(
      tiposDoFiltro([indicacao("1", "Café", { fixada: true }), indicacao("2", "Aquarela"), indicacao("3", "Café")]),
    ).toEqual([null, "Café", "Aquarela"]);
  });
  it("lista vazia → []", () => {
    expect(tiposDoFiltro([])).toEqual([]);
  });
});

describe("tiposParaEscolher (D-01)", () => {
  it("começa pelos de partida, nesta ordem", () => {
    expect(tiposParaEscolher([])).toEqual(["Aquarela", "Cerâmica", "Café", "Ferramentas", "Fornecedores"]);
    expect([...TIPOS_DE_PARTIDA]).toEqual(["Aquarela", "Cerâmica", "Café", "Ferramentas", "Fornecedores"]);
  });
  it("acrescenta os usados que não estão, em ordem alfabética, sem repetir (sem maiúscula/acento)", () => {
    expect(tiposParaEscolher(["Papelaria", "ceramica", "Bordado", "papelaria", "Café"])).toEqual([
      "Aquarela",
      "Cerâmica",
      "Café",
      "Ferramentas",
      "Fornecedores",
      "Bordado",
      "Papelaria",
    ]);
  });
});

describe("normalizarTipo (D-01)", () => {
  it("espaços repetidos viram um, sem espaço nas pontas", () => {
    expect(normalizarTipo("  ferramentas  de   corte ", [])).toBe("ferramentas de corte");
  });
  it("igual a um existente sem diferença de maiúscula/acento → a grafia existente", () => {
    expect(normalizarTipo("ceramica", ["Cerâmica"])).toBe("Cerâmica");
    expect(normalizarTipo("CAFÉ", ["Aquarela", "Café"])).toBe("Café");
  });
});

describe("moverNaLista (D-11)", () => {
  it("troca com a vizinha", () => {
    expect(moverNaLista(["a", "b", "c"], "b", "subir")).toEqual(["b", "a", "c"]);
    expect(moverNaLista(["a", "b", "c"], "b", "descer")).toEqual(["a", "c", "b"]);
  });
  it("nas pontas e com id ausente, a mesma ordem — numa cópia nova, sem mexer na entrada", () => {
    const entrada = ["a", "b", "c"];
    const subiu = moverNaLista(entrada, "a", "subir");
    expect(subiu).toEqual(["a", "b", "c"]);
    expect(subiu).not.toBe(entrada);
    expect(moverNaLista(entrada, "c", "descer")).toEqual(["a", "b", "c"]);
    expect(moverNaLista(entrada, "z", "subir")).toEqual(["a", "b", "c"]);
    expect(entrada).toEqual(["a", "b", "c"]);
  });
});

describe("inicialDoNome", () => {
  it("a primeira letra, em maiúscula; vazio → ·", () => {
    expect(inicialDoNome("  papel")).toBe("P");
    expect(inicialDoNome("ésmalte")).toBe("É");
    expect(inicialDoNome("")).toBe("·");
    expect(inicialDoNome("   ")).toBe("·");
  });
});

describe("fotoIdDoCaminho", () => {
  it("o nome sem .jpg; null → null", () => {
    expect(fotoIdDoCaminho("0d0d0d0d-0000-4000-8000-00000000000a.jpg")).toBe("0d0d0d0d-0000-4000-8000-00000000000a");
    expect(fotoIdDoCaminho(null)).toBeNull();
  });
});

describe("numerosDoTopo", () => {
  it("soma no site, escondidas e os cliques de 30 dias das linhas", () => {
    const linhas = [
      { mostrarNoSite: true, cliques30: 3 },
      { mostrarNoSite: false, cliques30: 0 },
      { mostrarNoSite: true, cliques30: 5 },
    ];
    expect(numerosDoTopo(linhas)).toEqual({ noSite: 2, escondidas: 1, cliques30: 8 });
    expect(numerosDoTopo(linhas).cliques30).toBe(linhas.reduce((soma, linha) => soma + linha.cliques30, 0));
    expect(numerosDoTopo([])).toEqual({ noSite: 0, escondidas: 0, cliques30: 0 });
  });
});

describe("CLIQUES_POR_DIA_NO_MAXIMO", () => {
  it("é o mesmo teto do check da 0041", () => {
    expect(CLIQUES_POR_DIA_NO_MAXIMO).toBe(10000);
  });
});
