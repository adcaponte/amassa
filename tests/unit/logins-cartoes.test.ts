import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { montarCartoesDeLogin, type FornecedorComLogin, type LoginAvulso } from "@/lib/logins/cartoes";

// Quick 261209-fxm (09/12/2026): quem vira cartão de login no Início. Fornecedor ATIVO com Site ou
// Login; login avulso sempre. O link do site só por `urlDoSite` (http/https com host); a ordem é
// alfabética em pt-BR, sem caixa nem acento.

const F1 = "11111111-1111-4111-8111-111111111111";
const F2 = "22222222-2222-4222-8222-222222222222";
const F3 = "33333333-3333-4333-8333-333333333333";
const A1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const A2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function fornecedor(campos: Partial<FornecedorComLogin> & { id: string; nome: string }): FornecedorComLogin {
  return { site: null, login: null, ativo: true, ...campos };
}
function avulso(campos: Partial<LoginAvulso> & { id: string; nome: string }): LoginAvulso {
  return { site: null, login: null, ...campos };
}

describe("montarCartoesDeLogin — quem entra", () => {
  it.each([
    ["só site", { site: "example.com" }],
    ["só login", { login: "cnpj" }],
    ["os dois", { site: "example.com", login: "cnpj" }],
  ])("fornecedor ativo com %s vira cartão de fornecedor com o link da ficha", (_descricao, campos) => {
    const [cartao] = montarCartoesDeLogin([fornecedor({ id: F1, nome: "Loja X", ...campos })], []);
    expect(cartao?.origem).toBe("fornecedor");
    expect(cartao?.id).toBe(F1);
    expect(cartao?.chave).toBe(`fornecedor-${F1}`);
    expect(cartao?.editarHref).toBe(`/gestao/cadastros?sub=fornecedores&fornecedor=${F1}`);
  });

  it("fornecedor sem site nem login (ou só com espaços) não entra", () => {
    expect(
      montarCartoesDeLogin(
        [fornecedor({ id: F1, nome: "Sem nada" }), fornecedor({ id: F2, nome: "Espaços", site: "  ", login: " " })],
        [],
      ),
    ).toEqual([]);
  });

  it("fornecedor desativado não entra, mesmo com site e login", () => {
    expect(
      montarCartoesDeLogin([fornecedor({ id: F1, nome: "Desativado", site: "example.com", login: "cnpj", ativo: false })], []),
    ).toEqual([]);
  });

  it("login avulso vira cartão avulso, sem link de edição no cadastro", () => {
    const [cartao] = montarCartoesDeLogin([], [avulso({ id: A1, nome: "Correios", login: "cnpj" })]);
    expect(cartao).toEqual({
      chave: `avulso-${A1}`,
      origem: "avulso",
      id: A1,
      nome: "Correios",
      site: null,
      siteHref: null,
      login: "cnpj",
      editarHref: null,
    });
  });

  it("site e login aparados; vazio vira null", () => {
    const [cartao] = montarCartoesDeLogin([fornecedor({ id: F1, nome: "Loja", site: " example.com ", login: "  " })], []);
    expect(cartao?.site).toBe("example.com");
    expect(cartao?.login).toBeNull();
  });
});

describe("montarCartoesDeLogin — o link do site", () => {
  it("“example.com” ganha https e vira href", () => {
    const [cartao] = montarCartoesDeLogin([], [avulso({ id: A1, nome: "A", site: "example.com" })]);
    expect(cartao?.siteHref).toBe("https://example.com/");
    expect(cartao?.site).toBe("example.com");
  });

  it("“javascript:alert(1)” não vira link; o texto continua", () => {
    const [cartao] = montarCartoesDeLogin([fornecedor({ id: F1, nome: "Perigoso", site: "javascript:alert(1)" })], []);
    expect(cartao?.siteHref).toBeNull();
    expect(cartao?.site).toBe("javascript:alert(1)");
  });

  it("sem site, sem href", () => {
    const [cartao] = montarCartoesDeLogin([], [avulso({ id: A1, nome: "A", login: "email" })]);
    expect(cartao?.siteHref).toBeNull();
  });
});

describe("montarCartoesDeLogin — a ordem", () => {
  it("alfabética pt-BR sem caixa nem acento; empate: fornecedor antes de avulso, depois o id", () => {
    const cartoes = montarCartoesDeLogin(
      [
        fornecedor({ id: F2, nome: "Zinco", login: "a" }),
        fornecedor({ id: F1, nome: "Árvore", site: "a.com" }),
        fornecedor({ id: F3, nome: "Mesmo nome", login: "a" }),
      ],
      [
        avulso({ id: A2, nome: "mesmo nome", login: "b" }),
        avulso({ id: A1, nome: "argila", site: "b.com" }),
        avulso({ id: "00000000-0000-4000-8000-000000000001", nome: "Mesmo Nome", login: "c" }),
      ],
    );
    expect(cartoes.map((cartao) => `${cartao.origem}:${cartao.nome}`)).toEqual([
      "avulso:argila",
      "fornecedor:Árvore",
      "fornecedor:Mesmo nome",
      "avulso:Mesmo Nome",
      "avulso:mesmo nome",
      "fornecedor:Zinco",
    ]);
  });
});

describe("pureza", () => {
  it("lib/logins/cartoes.ts só importa urlDoSite e rotaDeGestao", () => {
    const fonte = readFileSync(join(process.cwd(), "lib/logins/cartoes.ts"), "utf8");
    expect(fonte).not.toMatch(/from "(@\/db|react|next|drizzle-orm|pg)/);
    const imports = [...fonte.matchAll(/from "([^"]+)";$/gm)].map((casamento) => casamento[1]);
    expect(imports.length).toBeGreaterThan(0);
    for (const origem of imports) {
      expect(["@/lib/fornecedores/contato", "@/lib/rotas/gestao"]).toContain(origem);
    }
  });
});
