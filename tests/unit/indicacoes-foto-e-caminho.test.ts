import { promises as fs } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { caminhoDaFotoDaIndicacao, diretorioDeFotosDasIndicacoes } from "@/lib/indicacoes/caminho-fotos";
import { LADO_DA_FOTO_DA_INDICACAO, quadrarFotoDaIndicacao } from "@/lib/indicacoes/foto";
import { urlDaFotoPublica } from "@/lib/indicacoes/publico/rotas";
import { fotoIdDoCaminho } from "@/lib/indicacoes/regras";
import { urlDaFotoNaGestao } from "@/lib/indicacoes/urls";
import { diretorioDeFotos } from "@/lib/orcamentos/caminho-fotos";
import { tratarFotoDeOrcamento } from "@/lib/orcamentos/fotos";

// Quick 261215-0og (D-06): a foto da indicação — quadrada, sem metadado — e o caminho dela no disco.

const UUID = "0d0d0d0d-0000-4000-8000-00000000000a";
const CAMINHO_FOTO_COM_GPS = path.join(process.cwd(), "tests/fixtures/orcamentos-foto-com-gps.jpg");

async function jpegLiso(largura: number, altura: number): Promise<Buffer> {
  return sharp({
    create: { width: largura, height: altura, channels: 3, background: { r: 180, g: 90, b: 40 } },
  })
    .jpeg()
    .toBuffer();
}

describe("quadrarFotoDaIndicacao", () => {
  it("800 × 400 → 480 × 480 JPEG", async () => {
    const saida = await quadrarFotoDaIndicacao(await jpegLiso(800, 400));
    const meta = await sharp(saida).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([LADO_DA_FOTO_DA_INDICACAO, LADO_DA_FOTO_DA_INDICACAO, "jpeg"]);
  });

  it("300 × 300 → 480 × 480 (a foto pequena é ampliada para o lado fixo — decisão do D-06)", async () => {
    const meta = await sharp(await quadrarFotoDaIndicacao(await jpegLiso(300, 300))).metadata();
    expect([meta.width, meta.height]).toEqual([480, 480]);
  });

  it("depois de tratarFotoDeOrcamento, a foto com GPS sai SEM metadado nenhum", async () => {
    const entrada = await fs.readFile(CAMINHO_FOTO_COM_GPS);
    expect((await sharp(entrada).metadata()).exif).toBeDefined();
    const { buffer } = await tratarFotoDeOrcamento(entrada);
    const saida = await quadrarFotoDaIndicacao(buffer);
    const meta = await sharp(saida).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(saida.includes(Buffer.from("Exif"))).toBe(false);
  });

  it("buffer que não é imagem → lança", async () => {
    await expect(quadrarFotoDaIndicacao(Buffer.from("isto não é imagem"))).rejects.toThrow();
  });
});

describe("caminho e URLs da foto", () => {
  it("caminhoDaFotoDaIndicacao recusa travessia e devolve o caminho dentro de <fotos>/indicacoes", () => {
    expect(() => caminhoDaFotoDaIndicacao("../x.jpg")).toThrow();
    expect(() => caminhoDaFotoDaIndicacao(`${UUID}.png`)).toThrow();
    const caminho = caminhoDaFotoDaIndicacao(`${UUID}.jpg`);
    expect(caminho).toBe(path.join(diretorioDeFotos(), "indicacoes", `${UUID}.jpg`));
    expect(caminho.startsWith(diretorioDeFotosDasIndicacoes())).toBe(true);
  });

  it("a URL pública fica fora de /gestao; a da gestão, dentro", () => {
    expect(urlDaFotoPublica(UUID)).toBe(`/api/indicacoes/fotos/${UUID}`);
    expect(urlDaFotoPublica(UUID)).not.toContain("/gestao");
    expect(urlDaFotoNaGestao(UUID).startsWith("/gestao/api/indicacoes/fotos/")).toBe(true);
  });

  it("fotoIdDoCaminho tira o .jpg; null → null", () => {
    expect(fotoIdDoCaminho(`${UUID}.jpg`)).toBe(UUID);
    expect(fotoIdDoCaminho(null)).toBeNull();
  });
});
