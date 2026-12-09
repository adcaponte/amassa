import { describe, expect, it } from "vitest";

import { MARCA } from "@/conteudo/marca";
import { linhasDaEmpresa, textoParaCopiarTudo } from "@/lib/inicio/dados-da-empresa";

// Quick 261209-fxm (09/12/2026): a coluna "Dados da empresa" da seção "Informações e logins" do
// Início. Sete linhas, cada uma com um copiar que leva SÓ o valor; o "Copiar tudo" leva as sete como
// aparecem, uma por linha. Os valores vêm de `MARCA` — nenhum literal da marca neste teste.

describe("linhasDaEmpresa", () => {
  const linhas = linhasDaEmpresa(MARCA);

  it("sete linhas, nesta ordem", () => {
    expect(linhas.map((linha) => linha.chave)).toEqual([
      "nome",
      "razaoSocial",
      "cnpj",
      "ie",
      "email",
      "endereco",
      "cepECidade",
    ]);
    expect(linhas.map((linha) => linha.rotulo)).toEqual([
      "nome",
      "razão social",
      "CNPJ",
      "IE",
      "e-mail",
      "endereço",
      "CEP e cidade",
    ]);
  });

  it("os valores vêm de MARCA", () => {
    expect(linhas.map((linha) => linha.valor)).toEqual([
      MARCA.nomeEmFrase,
      MARCA.empresa.razaoSocial,
      MARCA.empresa.cnpj,
      MARCA.empresa.inscricaoEstadual,
      MARCA.email,
      MARCA.empresa.endereco,
      MARCA.empresa.cepECidade,
    ]);
  });

  it("CNPJ e IE mostram o prefixo e copiam só o número", () => {
    const cnpj = linhas.find((linha) => linha.chave === "cnpj");
    const ie = linhas.find((linha) => linha.chave === "ie");
    expect(cnpj?.texto).toBe(`CNPJ - ${MARCA.empresa.cnpj}`);
    expect(cnpj?.valor).toBe(MARCA.empresa.cnpj);
    expect(ie?.texto).toBe(`IE - ${MARCA.empresa.inscricaoEstadual}`);
    expect(ie?.valor).toBe(MARCA.empresa.inscricaoEstadual);
  });

  it("as outras linhas mostram e copiam o mesmo valor", () => {
    for (const linha of linhas.filter((item) => item.chave !== "cnpj" && item.chave !== "ie")) {
      expect(linha.texto).toBe(linha.valor);
    }
  });

  it("um objeto qualquer no formato da marca serve (a função é pura)", () => {
    const outra = linhasDaEmpresa({
      nomeEmFrase: "Loja de Prova",
      email: "contato@example.com",
      empresa: {
        razaoSocial: "Fulana de Tal",
        cnpj: "00.000.000/0001-00",
        inscricaoEstadual: "00.000.000-0",
        endereco: "Rua da Prova, 1",
        cepECidade: "00000-000 Cidade - UF",
      },
    });
    expect(outra[0]?.valor).toBe("Loja de Prova");
    expect(outra[2]?.texto).toBe("CNPJ - 00.000.000/0001-00");
  });
});

describe("textoParaCopiarTudo", () => {
  it("as sete linhas como aparecem, uma por linha, sem linha vazia", () => {
    const linhas = linhasDaEmpresa(MARCA);
    const texto = textoParaCopiarTudo(linhas);
    expect(texto.split("\n")).toEqual(linhas.map((linha) => linha.texto));
    expect(texto).not.toMatch(/\n\n|^\n|\n$/);
    expect(texto.split("\n")).toHaveLength(7);
  });
});
