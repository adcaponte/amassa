import { describe, expect, it } from "vitest";

import {
  datasEspeciaisDoAno,
  datasEspeciaisDoDia,
  diaDasMaes,
  domingoDePascoa,
} from "@/lib/postagens/datas-especiais";

describe("datas especiais das Postagens (briefing §4)", () => {
  it("2027 bate com o briefing: Carnaval 09/02, Páscoa 28/03, Mães 09/05; Cavalhadas de 16 a 18/05 (o Theo, 23/12/2026)", () => {
    expect(datasEspeciaisDoAno(2027)).toEqual([
      { data: "2027-01-01", nome: "Ano-novo" },
      { data: "2027-02-09", nome: "Carnaval" },
      { data: "2027-03-28", nome: "Páscoa" },
      { data: "2027-05-09", nome: "Dia das Mães" },
      { data: "2027-05-16", nome: "Cavalhadas" },
      { data: "2027-05-17", nome: "Cavalhadas" },
      { data: "2027-05-18", nome: "Cavalhadas" },
      { data: "2027-05-24", nome: "Dia Nacional do Café" },
      { data: "2027-06-12", nome: "Dia dos Namorados" },
      { data: "2027-10-01", nome: "Dia Internacional do Café" },
      { data: "2027-10-12", nome: "Dia das Crianças" },
      { data: "2027-12-25", nome: "Natal" },
    ]);
  });

  // Páscoas publicadas, com os extremos do calendário (22/03 e 25/04) e os anos em que contas simplificadas erram.
  it.each([
    [2024, "2024-03-31"],
    [2025, "2025-04-20"],
    [2026, "2026-04-05"],
    [2028, "2028-04-16"],
    [2029, "2029-04-01"],
    [2030, "2030-04-21"],
    [2031, "2031-04-13"],
    [2038, "2038-04-25"],
    [2049, "2049-04-18"],
    [2076, "2076-04-19"],
    [1818, "1818-03-22"],
  ])("Páscoa de %i é %s", (ano, data) => {
    expect(domingoDePascoa(ano)).toBe(data);
  });

  it("o Dia das Mães é o segundo domingo de maio, também quando maio começa num domingo", () => {
    expect(diaDasMaes(2026)).toBe("2026-05-10");
    expect(diaDasMaes(2028)).toBe("2028-05-14");
    // 01/05/2033 é domingo: o segundo é o dia 8.
    expect(diaDasMaes(2033)).toBe("2033-05-08");
  });

  it("duas datas no mesmo dia aparecem as duas (24/05/2026: Cavalhadas e Dia Nacional do Café)", () => {
    expect([...datasEspeciaisDoDia("2026-05-24")].sort()).toEqual(["Cavalhadas", "Dia Nacional do Café"]);
    expect(datasEspeciaisDoDia("2027-03-28")).toEqual(["Páscoa"]);
    expect(datasEspeciaisDoDia("2027-03-29")).toEqual([]);
  });
});
