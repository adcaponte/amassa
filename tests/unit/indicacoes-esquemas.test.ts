import { describe, expect, it } from "vitest";

import {
  esquemaDaEdicao,
  esquemaDaIndicacao,
  esquemaIdDaIndicacao,
  esquemaMover,
  esquemaNoSite,
} from "@/lib/indicacoes/esquemas";
import {
  FRASE_CUPOM_INVALIDO,
  FRASE_ESCOLHA_A_FOTO,
  FRASE_LINK_INVALIDO,
  FRASE_NOME_VAZIO,
} from "@/lib/indicacoes/textos";

// Quick 261215-0og (D-10): os esquemas das ações das indicações, com os campos do FormData como strings.

const UUID = "0d0d0d0d-0000-4000-8000-00000000000a";

function base(extra: Record<string, unknown> = {}) {
  return {
    url: "https://www.mercadolivre.com.br/exemplo",
    titulo: "Papel de exemplo",
    nota: null,
    tipo: "Aquarela",
    cupom: null,
    afiliado: null,
    fixada: null,
    mostrarNoSite: null,
    foto: null,
    arquivo: null,
    ...extra,
  };
}

function primeiraFrase(resultado: { success: boolean; error?: { issues: { message: string }[] } }) {
  return resultado.success ? null : resultado.error?.issues[0]?.message;
}

describe("esquemaDaIndicacao — link", () => {
  it("sem https:// recusa com a frase do protótipo", () => {
    for (const url of ["http://loja.example/x", "loja.example/x", "javascript:alert(1)", "https://semponto"]) {
      expect(primeiraFrase(esquemaDaIndicacao.safeParse(base({ url })))).toBe(FRASE_LINK_INVALIDO);
    }
  });
  it("2048 caracteres cabem; 2049 recusam", () => {
    const prefixo = "https://loja.example/";
    const de2048 = prefixo + "x".repeat(2048 - prefixo.length);
    expect(esquemaDaIndicacao.safeParse(base({ url: de2048 })).success).toBe(true);
    expect(esquemaDaIndicacao.safeParse(base({ url: `${de2048}x` })).success).toBe(false);
  });
  it("tira espaço das pontas", () => {
    const resultado = esquemaDaIndicacao.parse(base({ url: "  https://loja.example/x  " }));
    expect(resultado.url).toBe("https://loja.example/x");
  });
});

describe("esquemaDaIndicacao — nome, nota e tipo", () => {
  it("nome vazio → 'Dê um nome para a indicação.'; 71 recusa; 70 cabe", () => {
    expect(primeiraFrase(esquemaDaIndicacao.safeParse(base({ titulo: "   " })))).toBe(FRASE_NOME_VAZIO);
    expect(esquemaDaIndicacao.safeParse(base({ titulo: "x".repeat(71) })).success).toBe(false);
    expect(esquemaDaIndicacao.safeParse(base({ titulo: "x".repeat(70) })).success).toBe(true);
  });
  it("nota só de espaços → null; 301 recusa; 300 cabe", () => {
    expect(esquemaDaIndicacao.parse(base({ nota: "    " })).nota).toBeNull();
    expect(esquemaDaIndicacao.safeParse(base({ nota: "x".repeat(301) })).success).toBe(false);
    expect(esquemaDaIndicacao.safeParse(base({ nota: "x".repeat(300) })).success).toBe(true);
    expect(esquemaDaIndicacao.parse(base({ nota: " Uma frase. " })).nota).toBe("Uma frase.");
  });
  it("tipo vazio e de 31 recusam; espaços repetidos viram um", () => {
    expect(esquemaDaIndicacao.safeParse(base({ tipo: "  " })).success).toBe(false);
    expect(esquemaDaIndicacao.safeParse(base({ tipo: null })).success).toBe(false);
    expect(esquemaDaIndicacao.safeParse(base({ tipo: "x".repeat(31) })).success).toBe(false);
    expect(esquemaDaIndicacao.parse(base({ tipo: "  ferramentas   de corte " })).tipo).toBe("ferramentas de corte");
  });
});

describe("esquemaDaIndicacao — cupom", () => {
  it("guardado em maiúsculas, sem espaço nas pontas", () => {
    expect(esquemaDaIndicacao.parse(base({ cupom: " demo10 " })).cupom).toBe("DEMO10");
    expect(esquemaDaIndicacao.parse(base({ cupom: "" })).cupom).toBeNull();
  });
  it.each(["DEMO 10", "CAFÉ10", "A".repeat(25), "DEMO!"])("%s recusa com a frase do formato", (cupom) => {
    expect(primeiraFrase(esquemaDaIndicacao.safeParse(base({ cupom })))).toBe(FRASE_CUPOM_INVALIDO);
  });
  it("24 caracteres, hífen e sublinhado cabem", () => {
    expect(esquemaDaIndicacao.parse(base({ cupom: "A-B_C".padEnd(24, "9") })).cupom).toBe("A-B_C".padEnd(24, "9"));
  });
});

describe("esquemaDaIndicacao — interruptores", () => {
  it("'true'/'false' viram boolean", () => {
    const resultado = esquemaDaIndicacao.parse(base({ afiliado: "true", fixada: "true", mostrarNoSite: "false" }));
    expect(resultado).toMatchObject({ afiliado: true, fixada: true, mostrarNoSite: false });
  });
  it("ausentes: mostrar no site LIGADO; afiliado e fixada desligados", () => {
    expect(esquemaDaIndicacao.parse(base())).toMatchObject({ afiliado: false, fixada: false, mostrarNoSite: true });
    const semNada = esquemaDaIndicacao.parse({ url: "https://loja.example/x", titulo: "X", tipo: "Café" });
    expect(semNada).toMatchObject({ afiliado: false, fixada: false, mostrarNoSite: true, foto: "manter" });
  });
  it("outro valor recusa", () => {
    expect(esquemaDaIndicacao.safeParse(base({ afiliado: "sim" })).success).toBe(false);
  });
});

describe("esquemaDaEdicao e a foto", () => {
  it("exige id uuid", () => {
    expect(esquemaDaEdicao.safeParse(base({ id: "nao-e-uuid" })).success).toBe(false);
    expect(esquemaDaEdicao.safeParse(base()).success).toBe(false);
    expect(esquemaDaEdicao.safeParse(base({ id: UUID })).success).toBe(true);
  });
  it("foto só 'manter' | 'trocar' | 'tirar'", () => {
    expect(esquemaDaEdicao.safeParse(base({ id: UUID, foto: "apagar" })).success).toBe(false);
    expect(esquemaDaEdicao.parse(base({ id: UUID, foto: "tirar" })).foto).toBe("tirar");
  });
  it("'trocar' sem arquivo → frase humana; com arquivo, passa", () => {
    expect(primeiraFrase(esquemaDaEdicao.safeParse(base({ id: UUID, foto: "trocar" })))).toBe(FRASE_ESCOLHA_A_FOTO);
    const vazio = new File([], "vazio.jpg", { type: "image/jpeg" });
    expect(primeiraFrase(esquemaDaEdicao.safeParse(base({ id: UUID, foto: "trocar", arquivo: vazio })))).toBe(
      FRASE_ESCOLHA_A_FOTO,
    );
    const arquivo = new File([new Uint8Array([1, 2, 3])], "foto.jpg", { type: "image/jpeg" });
    expect(esquemaDaEdicao.safeParse(base({ id: UUID, foto: "trocar", arquivo })).success).toBe(true);
  });
});

describe("os esquemas pequenos", () => {
  it("id, mostrar no site e mover", () => {
    expect(esquemaIdDaIndicacao.safeParse({ id: "x" }).success).toBe(false);
    expect(esquemaIdDaIndicacao.safeParse({ id: UUID }).success).toBe(true);
    expect(esquemaNoSite.safeParse({ id: UUID, mostrarNoSite: "true" }).success).toBe(false);
    expect(esquemaNoSite.safeParse({ id: UUID, mostrarNoSite: false }).success).toBe(true);
    expect(esquemaMover.safeParse({ id: UUID, direcao: "subir" }).success).toBe(true);
    expect(esquemaMover.safeParse({ id: UUID, direcao: "lado" }).success).toBe(false);
  });
});
