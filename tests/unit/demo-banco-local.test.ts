import { describe, expect, it } from "vitest";

import { destinoSemCredenciais, ehBancoLocal, hostDoBanco } from "@/scripts/demo/banco-local";

describe("guarda do semeador de demonstração (quick 261210-we2)", () => {
  it.each([
    "postgres://amassa:x@localhost:5433/amassa",
    "postgres://amassa:x@127.0.0.1:5433/amassa",
    "postgresql://amassa:x@[::1]:5433/amassa",
    "postgres://amassa:x@LOCALHOST/amassa",
  ])("aceita banco local: %s", (url) => {
    expect(ehBancoLocal(url)).toBe(true);
  });

  it.each([
    "postgres://amassa:x@postgres:5432/amassa",
    "postgres://amassa:x@10.0.0.5:5432/amassa",
    "postgres://amassa:x@amuleto.art.br:5432/amassa",
    "postgres://amassa:x@localhost.exemplo.com/amassa",
    "postgres://amassa:x@127.0.0.2/amassa",
    "http://localhost:5433/amassa",
    "isto não é url",
    "",
    undefined,
  ])("recusa o que não é local: %s", (url) => {
    expect(ehBancoLocal(url)).toBe(false);
  });

  it("lê o host sem colchetes e em minúsculas", () => {
    expect(hostDoBanco("postgres://u:p@[::1]:5433/db")).toBe("::1");
    expect(hostDoBanco("postgres://u:p@LocalHost/db")).toBe("localhost");
    expect(hostDoBanco(undefined)).toBeNull();
  });

  it("descreve o destino sem usuário nem senha", () => {
    const destino = destinoSemCredenciais("postgres://usuario:segredo@127.0.0.1:5433/amassa");
    expect(destino).toBe("127.0.0.1:5433/amassa");
    expect(destino).not.toContain("segredo");
    expect(destino).not.toContain("usuario");
  });
});
