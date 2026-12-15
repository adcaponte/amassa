import { describe, expect, it } from "vitest";

import { CAMINHO_DAS_INDICACOES } from "../../lib/indicacoes/publico/rotas";
import {
  CAMINHO_CANONICO_DAS_INDICACOES,
  destinoDasIndicacoes,
  VARIANTES_DAS_INDICACOES,
} from "../../lib/rotas/redirecionamento-das-indicacoes";

// Quick 261215-0og (D-02): os endereços com acento e com maiúscula da página das indicações.

function variantesCalculadas(): string[] {
  const base = "/indicações";
  const formas = [base.normalize("NFC"), base.normalize("NFD"), base.normalize("NFD").replace(/[̀-ͯ]/g, "")];
  const caixas = (texto: string) => [
    texto.toLowerCase(),
    `/${texto.charAt(1).toUpperCase()}${texto.slice(2).toLowerCase()}`,
    texto.toUpperCase(),
  ];
  const todas = new Set(formas.flatMap(caixas).map((forma) => encodeURI(forma)));
  todas.delete("/indicacoes");
  return [...todas].sort();
}

describe("VARIANTES_DAS_INDICACOES", () => {
  it("são exatamente as oito formas {NFC, NFD, sem acento} × {minúsculas, Capitalizada, MAIÚSCULAS}, menos a canônica", () => {
    expect([...VARIANTES_DAS_INDICACOES].sort()).toEqual(variantesCalculadas());
    expect(VARIANTES_DAS_INDICACOES).toHaveLength(8);
  });

  it("nenhuma é coringa nem tem sintaxe de padrão (*, :, parêntese)", () => {
    for (const variante of VARIANTES_DAS_INDICACOES) {
      expect(variante).not.toMatch(/[*:()]/);
      expect(variante).toMatch(/^[\x20-\x7e]+$/);
    }
  });

  it("o caminho canônico é o mesmo das rotas públicas das indicações", () => {
    expect(CAMINHO_CANONICO_DAS_INDICACOES).toBe(CAMINHO_DAS_INDICACOES);
  });
});

describe("destinoDasIndicacoes", () => {
  it.each(VARIANTES_DAS_INDICACOES)("%s → /indicacoes", (variante) => {
    expect(destinoDasIndicacoes(variante)).toBe("/indicacoes");
  });

  it("com uma barra no fim também redireciona", () => {
    expect(destinoDasIndicacoes("/indicacoes/")).toBe("/indicacoes");
    expect(destinoDasIndicacoes("/indica%C3%A7%C3%B5es/")).toBe("/indicacoes");
  });

  it.each(["/indicacoes", "/indicacoes/x", "/indicacoesx", "/gestao", "/", "/previa", "/indicacoes//"])(
    "%s → null",
    (caminho) => {
      expect(destinoDasIndicacoes(caminho)).toBeNull();
    },
  );

  it("percent-encoding malformado → null, sem lançar", () => {
    expect(() => destinoDasIndicacoes("/indica%E0%A4%A")).not.toThrow();
    expect(destinoDasIndicacoes("/indica%E0%A4%A")).toBeNull();
  });
});
