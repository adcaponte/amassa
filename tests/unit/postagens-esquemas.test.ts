import { describe, expect, it } from "vitest";

import {
  campoDoProblema,
  esquemaCriarPostagem,
  esquemaEditarPostagem,
  esquemaMudarSituacao,
} from "@/lib/postagens/esquemas";
import {
  FRASE_ASSUNTO_INVALIDO,
  FRASE_DIA_INVALIDO,
  FRASE_HORA_INVALIDA,
  FRASE_LEGENDA_LONGA,
  FRASE_LINK_INVALIDO,
  FRASE_LINK_LONGO,
  FRASE_TITULO_LONGO,
  FRASE_TITULO_VAZIO,
} from "@/lib/postagens/textos";

const ID = "0e0e0e0e-0000-4000-8000-000000000001";
const BASE = {
  titulo: "Do barro à peça",
  formato: "carrossel" as const,
  data: "2027-01-05",
  hora: "18:00",
  assuntoId: ID,
  legenda: "",
  responsavelId: ID,
  situacao: "planejado" as const,
  link: null,
  eventoId: null,
};

function problema(campos: Record<string, unknown>) {
  const resultado = esquemaCriarPostagem.safeParse({ ...BASE, ...campos });
  if (resultado.success) return null;
  const [primeiro] = resultado.error.issues;
  return { frase: primeiro.message, campo: campoDoProblema(primeiro.path) };
}

describe("esquemaCriarPostagem", () => {
  it("aceita o post completo e apara o título", () => {
    expect(esquemaCriarPostagem.parse({ ...BASE, titulo: "  Do   barro à peça " }).titulo).toBe("Do barro à peça");
  });

  it("sem data, a hora some (Ideias)", () => {
    expect(esquemaCriarPostagem.parse({ ...BASE, data: null }).hora).toBeNull();
    expect(esquemaCriarPostagem.parse({ ...BASE, hora: null }).data).toBe("2027-01-05");
  });

  it.each([
    [{ titulo: "   " }, FRASE_TITULO_VAZIO, "titulo"],
    [{ titulo: "x".repeat(121) }, FRASE_TITULO_LONGO, "titulo"],
    [{ data: "2027-02-30" }, FRASE_DIA_INVALIDO, "data"],
    [{ data: "" }, FRASE_DIA_INVALIDO, "data"],
    [{ hora: "24:00" }, FRASE_HORA_INVALIDA, "hora"],
    [{ hora: "8h30" }, FRASE_HORA_INVALIDA, "hora"],
    [{ assuntoId: "ceramica" }, FRASE_ASSUNTO_INVALIDO, "assuntoId"],
    [{ legenda: "x".repeat(5001) }, FRASE_LEGENDA_LONGA, "legenda"],
    [{ link: "javascript:alert(1)" }, FRASE_LINK_INVALIDO, "link"],
    [{ link: "data:text/html,x" }, FRASE_LINK_INVALIDO, "link"],
    [{ link: "instagram.com/p/abc" }, FRASE_LINK_INVALIDO, "link"],
    [{ link: `https://exemplo.test/${"x".repeat(2048)}` }, FRASE_LINK_LONGO, "link"],
  ])("recusa %j com a frase e o campo certos", (campos, frase, campo) => {
    expect(problema(campos)).toEqual({ frase, campo });
  });

  it("título de 120 emojis e legenda acima de 2.200 (até 5.000) passam; é rascunho", () => {
    expect(problema({ titulo: "🌱".repeat(120), legenda: "x".repeat(5000) })).toBeNull();
  });

  it("a legenda mantém as quebras de linha; o link vazio vira nulo; http também vale", () => {
    const dados = esquemaCriarPostagem.parse({ ...BASE, legenda: "um\r\n\r\ndois\n", link: "  " });
    expect(dados.legenda).toBe("um\n\ndois");
    expect(dados.link).toBeNull();
    expect(esquemaCriarPostagem.parse({ ...BASE, link: "HTTP://instagram.com/p/a" }).link).toBe(
      "http://instagram.com/p/a",
    );
  });

  it("formato e situação fora da lista são recusados", () => {
    expect(problema({ formato: "igtv" })?.campo).toBeNull();
    expect(problema({ situacao: "atrasado" })?.campo).toBeNull();
  });
});

describe("editar e mudar a situação", () => {
  it("editar exige o id e a situação que estava na tela", () => {
    const { eventoId: _evento, ...campos } = BASE;
    expect(esquemaEditarPostagem.safeParse(campos).success).toBe(false);
    expect(esquemaEditarPostagem.safeParse({ ...campos, id: ID, situacaoNaTela: "pronto" }).success).toBe(true);
  });

  it("mudar a situação exige de e para válidos", () => {
    expect(esquemaMudarSituacao.safeParse({ id: ID, de: "pronto", para: "postado" }).success).toBe(true);
    expect(esquemaMudarSituacao.safeParse({ id: ID, para: "postado" }).success).toBe(false);
  });
});
