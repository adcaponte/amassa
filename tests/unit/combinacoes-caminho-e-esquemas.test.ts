import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  caminhoDaFotoDeCombinacao,
  diretorioDeFotosDeCombinacao,
} from "../../lib/combinacoes/caminho-fotos";
import {
  esquemaAnexarFotoDaLinha,
  esquemaObservacaoDaFoto,
  esquemaObservacoesDaCombinacao,
  esquemaUsarComoCapa,
} from "../../lib/combinacoes/esquemas";
import { FRASE_OBSERVACAO_LONGA, FRASE_OBSERVACOES_LONGAS } from "../../lib/combinacoes/textos";

const NOME_VALIDO = "0b9cbf59-13e4-4b1f-9c2a-8f7c9d6e5a10.jpg";
const ID = "0b9cbf59-13e4-4b1f-9c2a-8f7c9d6e5a10";

describe("caminho das fotos de combinação", () => {
  afterEach(() => {
    delete process.env.CAMINHO_FOTOS;
  });

  it("mora na subpasta combinacoes/ da pasta das fotos (dentro do bind mount e do backup)", () => {
    delete process.env.CAMINHO_FOTOS;
    expect(diretorioDeFotosDeCombinacao()).toBe(path.join(process.cwd(), ".dados/fotos-orcamentos", "combinacoes"));
    process.env.CAMINHO_FOTOS = "/dados/fotos-orcamentos";
    expect(diretorioDeFotosDeCombinacao()).toBe(path.join("/dados/fotos-orcamentos", "combinacoes"));
    expect(caminhoDaFotoDeCombinacao(NOME_VALIDO)).toBe(path.join("/dados/fotos-orcamentos", "combinacoes", NOME_VALIDO));
  });

  it("recusa travessia, barra e outra extensão", () => {
    expect(() => caminhoDaFotoDeCombinacao("../.env")).toThrow();
    expect(() => caminhoDaFotoDeCombinacao(`../${NOME_VALIDO}`)).toThrow();
    expect(() => caminhoDaFotoDeCombinacao("a/b.jpg")).toThrow();
    expect(() => caminhoDaFotoDeCombinacao(NOME_VALIDO.replace(".jpg", ".png"))).toThrow();
  });
});

describe("esquemas das combinações", () => {
  it("observação vazia ou só espaço vira null; ausente também", () => {
    expect(esquemaAnexarFotoDaLinha.parse({ ordemId: ID, linhaId: ID, observacao: "   " }).observacao).toBeNull();
    expect(esquemaAnexarFotoDaLinha.parse({ ordemId: ID, linhaId: ID, observacao: null }).observacao).toBeNull();
    expect(esquemaObservacaoDaFoto.parse({ fotoId: ID }).observacao).toBeNull();
  });

  it("observação da foto até 500 letras (contadas como o Postgres conta)", () => {
    expect(esquemaObservacaoDaFoto.parse({ fotoId: ID, observacao: "é".repeat(500) }).observacao).toHaveLength(500);
    const longa = esquemaObservacaoDaFoto.safeParse({ fotoId: ID, observacao: "x".repeat(501) });
    expect(longa.success).toBe(false);
    expect(longa.error?.issues[0]?.message).toBe(FRASE_OBSERVACAO_LONGA);
  });

  it("observação geral até 2000 letras, sem espaço nas pontas", () => {
    expect(
      esquemaObservacoesDaCombinacao.parse({ combinacaoId: ID, observacoes: "  com R40 por cima fica azulado " })
        .observacoes,
    ).toBe("com R40 por cima fica azulado");
    const longa = esquemaObservacoesDaCombinacao.safeParse({ combinacaoId: ID, observacoes: "x".repeat(2001) });
    expect(longa.error?.issues[0]?.message).toBe(FRASE_OBSERVACOES_LONGAS);
  });

  it("ids precisam ter forma de uuid", () => {
    expect(esquemaUsarComoCapa.safeParse({ combinacaoId: "1", fotoId: ID }).success).toBe(false);
    expect(esquemaAnexarFotoDaLinha.safeParse({ ordemId: ID, linhaId: "../x" }).success).toBe(false);
  });
});
