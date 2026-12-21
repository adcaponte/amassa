import { promises as fs } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { caminhoDaFotoDoMaterial, diretorioDeFotosDosMateriais } from "@/lib/estoque/caminho-fotos";
import { esquemaDefinirFoto } from "@/lib/estoque/esquemas";
import { prepararFotoDoMaterial } from "@/lib/estoque/foto-do-material";
import { FRASE_ESCOLHA_UMA_FOTO, FRASE_MATERIAL_NAO_EXISTE_MAIS } from "@/lib/estoque/textos";
import { urlDaFotoDoMaterial } from "@/lib/estoque/urls";
import { diretorioDeFotos } from "@/lib/orcamentos/caminho-fotos";
import { LADO_MAXIMO_PX } from "@/lib/orcamentos/fotos";
import { FRASE_ARQUIVO_NAO_E_IMAGEM } from "@/lib/orcamentos/textos";

// Quick 261221-mri: a foto opcional de um material (aba Esmaltes) — o caminho no disco, a URL da gestão, o
// tratamento e a entrada da ação que a grava. Nenhuma foto real: a fixture com GPS é a dos orçamentos.

const UUID = "0d0d0d0d-0000-4000-8000-00000000000a";
const ITEM_ID = "3f2c6a1e-8b4d-4c2a-9e1f-0a1b2c3d4e5f";
const FOTO_COM_GPS = path.join(process.cwd(), "tests/fixtures/orcamentos-foto-com-gps.jpg");

function arquivo(conteudo: Buffer | string, nome = "foto.jpg"): File {
  const bytes = typeof conteudo === "string" ? Buffer.from(conteudo) : conteudo;
  return new File([new Uint8Array(bytes)], nome, { type: "image/jpeg" });
}

describe("caminho e URL da foto do material", () => {
  it("recusa travessia e nome sem uuid; o válido fica em <fotos>/esmaltes", () => {
    expect(() => caminhoDaFotoDoMaterial("../x.jpg")).toThrow();
    expect(() => caminhoDaFotoDoMaterial(`../${UUID}.jpg`)).toThrow();
    expect(() => caminhoDaFotoDoMaterial("esmalte.jpg")).toThrow();
    expect(() => caminhoDaFotoDoMaterial(`${UUID}.png`)).toThrow();
    const caminho = caminhoDaFotoDoMaterial(`${UUID}.jpg`);
    expect(caminho).toBe(path.join(diretorioDeFotos(), "esmaltes", `${UUID}.jpg`));
    expect(caminho.startsWith(diretorioDeFotosDosMateriais())).toBe(true);
  });

  it("a URL fica dentro da gestão; com mini, termina em ?mini=1", () => {
    expect(urlDaFotoDoMaterial(UUID)).toBe(`/gestao/api/estoque/fotos/${UUID}`);
    expect(urlDaFotoDoMaterial(UUID, { mini: true })).toBe(`/gestao/api/estoque/fotos/${UUID}?mini=1`);
  });
});

describe("prepararFotoDoMaterial", () => {
  it("JPEG com GPS sai JPEG sem metadado e com o lado maior até 1600", async () => {
    const entrada = await fs.readFile(FOTO_COM_GPS);
    expect((await sharp(entrada).metadata()).exif).toBeDefined();
    const resultado = await prepararFotoDoMaterial(arquivo(entrada));
    if (!resultado.ok) throw new Error(resultado.erro);
    const meta = await sharp(resultado.buffer).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(LADO_MAXIMO_PX);
  });

  it("uma foto de 2000 × 1000 é reduzida sem recorte", async () => {
    const grande = await sharp({
      create: { width: 2000, height: 1000, channels: 3, background: { r: 60, g: 130, b: 120 } },
    })
      .jpeg()
      .toBuffer();
    const resultado = await prepararFotoDoMaterial(arquivo(grande));
    if (!resultado.ok) throw new Error(resultado.erro);
    const meta = await sharp(resultado.buffer).metadata();
    expect([meta.width, meta.height]).toEqual([1600, 800]);
  });

  it("texto renomeado para .jpg volta recusa com a frase, sem lançar", async () => {
    expect(await prepararFotoDoMaterial(arquivo("isto não é uma imagem"))).toEqual({
      ok: false,
      erro: FRASE_ARQUIVO_NAO_E_IMAGEM,
    });
  });

  it("arquivo ausente ou de 0 byte → “Escolha uma foto.”", async () => {
    expect(FRASE_ESCOLHA_UMA_FOTO).toBe("Escolha uma foto.");
    for (const vazio of [null, undefined, "texto", arquivo("")]) {
      expect(await prepararFotoDoMaterial(vazio)).toEqual({ ok: false, erro: FRASE_ESCOLHA_UMA_FOTO });
    }
  });
});

describe("esquemaDefinirFoto", () => {
  function frase(entrada: unknown): string | undefined {
    const resultado = esquemaDefinirFoto.safeParse(entrada);
    return resultado.success ? undefined : resultado.error.issues[0]?.message;
  }

  it("itemId uuid e um arquivo com conteúdo → passa", () => {
    expect(frase({ itemId: ITEM_ID, arquivo: arquivo("x") })).toBeUndefined();
  });

  it("itemId que não é uuid (ou ausente) → recusa", () => {
    expect(frase({ itemId: "x", arquivo: arquivo("x") })).toBe(FRASE_MATERIAL_NAO_EXISTE_MAIS);
    expect(frase({ itemId: null, arquivo: arquivo("x") })).toBe(FRASE_MATERIAL_NAO_EXISTE_MAIS);
  });

  it("sem arquivo → recusa", () => {
    expect(frase({ itemId: ITEM_ID, arquivo: null })).toBe(FRASE_ESCOLHA_UMA_FOTO);
    expect(frase({ itemId: ITEM_ID, arquivo: arquivo("") })).toBe(FRASE_ESCOLHA_UMA_FOTO);
  });
});
