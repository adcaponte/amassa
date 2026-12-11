import { describe, expect, it } from "vitest";

import { ordenarPorAreaENome } from "@/lib/cadastros/ordem-das-categorias";

const ROTULO: Record<string, string> = { geral: "Geral", pecas: "Peças", cafeteria: "Cafeteria" };

describe("ordenarPorAreaENome", () => {
  it("agrupa pela área e, dentro dela, ordena pelo nome", () => {
    const categorias = [
      { id: "1", nome: "Aluguel", area: "geral" },
      { id: "2", nome: "Esmalte", area: "pecas" },
      { id: "3", nome: "Insumos da cafeteria", area: "cafeteria" },
      { id: "4", nome: "Argila", area: "pecas" },
      { id: "5", nome: "Água e luz", area: "geral" },
    ];
    const ordenadas = ordenarPorAreaENome(categorias, (area) => ROTULO[area]);
    expect(ordenadas.map((c) => `${ROTULO[c.area]} · ${c.nome}`)).toEqual([
      "Cafeteria · Insumos da cafeteria",
      "Geral · Água e luz",
      "Geral · Aluguel",
      "Peças · Argila",
      "Peças · Esmalte",
    ]);
  });

  it("não altera a lista recebida", () => {
    const categorias = [
      { nome: "B", area: "pecas" },
      { nome: "A", area: "geral" },
    ];
    ordenarPorAreaENome(categorias, (area) => ROTULO[area]);
    expect(categorias[0].nome).toBe("B");
  });
});
