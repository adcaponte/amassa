import { describe, expect, it } from "vitest";

import {
  esquemaEditarLoginAvulso,
  esquemaLoginAvulso,
  esquemaRemoverLoginAvulso,
} from "@/lib/logins/esquemas";

// Quick 261209-fxm (09/12/2026): os logins avulsos do Início — Nome, Site, Login e nada mais (nenhuma
// senha). Os tetos são os MESMOS dos checks `logins_avulsos_*` da 0032, que o `test:migracoes` prova
// no banco (`conferirLoginsAvulsos`).

const ID_VALIDO = "3f1c2a4b-8d6e-4f7a-9b1c-2d3e4f5a6b7c";
const FRASE_SITE_OU_LOGIN = "Preencha o site ou o login — um dos dois basta.";

function primeira(resultado: { success: boolean; error?: { issues: { message: string; path: PropertyKey[] }[] } }) {
  return resultado.error?.issues[0];
}

describe("esquemaLoginAvulso — o nome", () => {
  it("apara o nome; site e login aparados", () => {
    const resultado = esquemaLoginAvulso.safeParse({ nome: "  Correios  ", site: " correios.com.br ", login: " cnpj " });
    expect(resultado.success).toBe(true);
    expect(resultado.data).toEqual({ nome: "Correios", site: "correios.com.br", login: "cnpj" });
  });

  it.each([[""], ["   "], [null], [undefined]])("nome %j → “Diga o nome do site.”", (nome) => {
    const resultado = esquemaLoginAvulso.safeParse({ nome, login: "cnpj" });
    expect(resultado.success).toBe(false);
    expect(primeira(resultado)?.message).toBe("Diga o nome do site.");
    expect(primeira(resultado)?.path).toEqual(["nome"]);
  });

  it("120 caracteres aceito; 121 recusado", () => {
    expect(esquemaLoginAvulso.safeParse({ nome: "x".repeat(120), login: "a" }).success).toBe(true);
    const acima = esquemaLoginAvulso.safeParse({ nome: "x".repeat(121), login: "a" });
    expect(acima.success).toBe(false);
    expect(primeira(acima)?.message).toBe("O nome pode ter até 120 caracteres.");
    expect(primeira(acima)?.path).toEqual(["nome"]);
  });
});

describe("esquemaLoginAvulso — site e login", () => {
  it("site 300 aceito, 301 recusado", () => {
    expect(esquemaLoginAvulso.safeParse({ nome: "A", site: "s".repeat(300) }).success).toBe(true);
    const acima = esquemaLoginAvulso.safeParse({ nome: "A", site: "s".repeat(301) });
    expect(acima.success).toBe(false);
    expect(primeira(acima)?.message).toBe("O site pode ter até 300 caracteres.");
    expect(primeira(acima)?.path).toEqual(["site"]);
  });

  it("login 160 aceito, 161 recusado", () => {
    expect(esquemaLoginAvulso.safeParse({ nome: "A", login: "l".repeat(160) }).success).toBe(true);
    const acima = esquemaLoginAvulso.safeParse({ nome: "A", login: "l".repeat(161) });
    expect(acima.success).toBe(false);
    expect(primeira(acima)?.message).toBe("O login pode ter até 160 caracteres.");
    expect(primeira(acima)?.path).toEqual(["login"]);
  });

  it.each([
    ["só o site", { site: "example.com" }, { site: "example.com", login: null }],
    ["só o login", { login: "email" }, { site: null, login: "email" }],
    ["site vazio e login", { site: "   ", login: "cnpj" }, { site: null, login: "cnpj" }],
  ])("%s → aceito, vazio vira null", (_descricao, campos, esperado) => {
    const resultado = esquemaLoginAvulso.safeParse({ nome: "A", ...campos });
    expect(resultado.success).toBe(true);
    expect(resultado.data).toEqual({ nome: "A", ...esperado });
  });

  it.each([
    ["os dois ausentes", {}],
    ["os dois vazios", { site: "", login: "" }],
    ["os dois só com espaços", { site: "  ", login: "\t" }],
    ["os dois nulos", { site: null, login: null }],
  ])("%s → “site ou login” no campo site", (_descricao, campos) => {
    const resultado = esquemaLoginAvulso.safeParse({ nome: "A", ...campos });
    expect(resultado.success).toBe(false);
    expect(primeira(resultado)?.message).toBe(FRASE_SITE_OU_LOGIN);
    expect(primeira(resultado)?.path).toEqual(["site"]);
  });

  it("nenhum campo de senha passa adiante (o campo extra é descartado)", () => {
    const resultado = esquemaLoginAvulso.safeParse({ nome: "A", login: "cnpj", senha: "segredo" });
    expect(resultado.success).toBe(true);
    expect(resultado.data).not.toHaveProperty("senha");
  });
});

describe("esquemaEditarLoginAvulso", () => {
  it("os mesmos campos, mais o id", () => {
    const resultado = esquemaEditarLoginAvulso.safeParse({ id: ID_VALIDO, nome: " A ", login: "cnpj" });
    expect(resultado.success).toBe(true);
    expect(resultado.data).toEqual({ id: ID_VALIDO, nome: "A", site: null, login: "cnpj" });
  });

  it("a regra do site ou login vale também no editar", () => {
    const resultado = esquemaEditarLoginAvulso.safeParse({ id: ID_VALIDO, nome: "A" });
    expect(resultado.success).toBe(false);
    expect(primeira(resultado)?.message).toBe(FRASE_SITE_OU_LOGIN);
    expect(primeira(resultado)?.path).toEqual(["site"]);
  });

  it.each([["não é uuid", "abc"], ["vazio", ""], ["ausente", undefined]])("id %s → recusado", (_descricao, id) => {
    const resultado = esquemaEditarLoginAvulso.safeParse({ id, nome: "A", login: "cnpj" });
    expect(resultado.success).toBe(false);
    expect(primeira(resultado)?.path).toEqual(["id"]);
  });
});

describe("esquemaRemoverLoginAvulso", () => {
  it("só o id uuid", () => {
    expect(esquemaRemoverLoginAvulso.safeParse({ id: ID_VALIDO }).data).toEqual({ id: ID_VALIDO });
    expect(esquemaRemoverLoginAvulso.safeParse({ id: "abc" }).success).toBe(false);
    expect(esquemaRemoverLoginAvulso.safeParse({}).success).toBe(false);
  });
});
