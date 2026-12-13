import { describe, expect, it } from "vitest";
import {
  BYTES_QUE_DISPENSAM_REDUCAO,
  LADO_MAXIMO_NO_ENVIO,
  medidasNoEnvio,
} from "@/lib/fotos/reduzir-no-navegador";

describe("medidasNoEnvio — quando e quanto reduzir a foto antes do envio", () => {
  it("foto pequena em pixels e em bytes vai como está", () => {
    expect(medidasNoEnvio(1600, 1200, 500_000)).toBeNull();
    expect(medidasNoEnvio(LADO_MAXIMO_NO_ENVIO, 1800, BYTES_QUE_DISPENSAM_REDUCAO)).toBeNull();
  });

  it("foto de 50 MP deitada cai para 2400 px no lado maior, mantendo a proporção", () => {
    expect(medidasNoEnvio(8160, 6120, 25_000_000)).toEqual({ largura: 2400, altura: 1800 });
  });

  it("foto em pé reduz pela altura", () => {
    expect(medidasNoEnvio(3000, 4000, 6_000_000)).toEqual({ largura: 1800, altura: 2400 });
  });

  it("pequena em pixels mas pesada é reprocessada sem aumentar", () => {
    expect(medidasNoEnvio(2000, 1500, 9_000_000)).toEqual({ largura: 2000, altura: 1500 });
  });

  it("medidas inválidas não reduzem", () => {
    expect(medidasNoEnvio(0, 100, 30_000_000)).toBeNull();
    expect(medidasNoEnvio(Number.NaN, 100, 30_000_000)).toBeNull();
  });
});
