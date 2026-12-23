import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  anosParaEscolher,
  chaveDoAssuntoDaDivulgacao,
  contadoresDoMes,
  contarCaracteres,
  dataNoIntervalo,
  diaCurto,
  diaDaDivulgacao,
  diaSugeridoNaSemana,
  diaSugeridoNoMes,
  divulgacaoDoEvento,
  horaCurta,
  ordenarNoDia,
  osQuePassaramDoDia,
  passouDoDia,
  semanasDoMes,
  tituloDaDivulgacao,
  ultimoDiaDoMes,
  type Formato,
  type Situacao,
} from "@/lib/postagens/regras";
import {
  abaDasPostagensDaUrl,
  enderecoDasPostagensCom,
  mesDasPostagensDaUrl,
  vistaDasPostagensDaUrl,
} from "@/lib/postagens/urls";

type Post = { id: string; data: string | null; hora: string | null; formato: Formato; situacao: Situacao };

function post(id: string, campos: Partial<Post> = {}): Post {
  return { id, data: "2027-01-05", hora: null, formato: "foto", situacao: "planejado", ...campos };
}

describe("contadores do mês", () => {
  it("feed, stories e postados (de qualquer formato); ideia e mês vizinho não contam", () => {
    const posts = [
      post("a", { formato: "foto", situacao: "postado" }),
      post("b", { formato: "carrossel" }),
      post("c", { formato: "reels", data: "2027-01-31" }),
      post("d", { formato: "story", situacao: "postado" }),
      post("e", { formato: "repost" }),
      post("f", { data: "2027-02-01" }),
      post("g", { data: null }),
    ];
    expect(contadoresDoMes(posts, "2027-01")).toEqual({ feed: 3, stories: 2, postados: 2, total: 5 });
    expect(contadoresDoMes(posts, "2028-01")).toEqual({ feed: 0, stories: 0, postados: 0, total: 0 });
  });
});

describe("passou do dia", () => {
  const hoje = "2026-12-23";
  it("só com data anterior a hoje e sem estar Postado", () => {
    expect(passouDoDia(post("a", { data: "2026-12-22" }), hoje)).toBe(true);
    expect(passouDoDia(post("a", { data: "2026-12-22", situacao: "pronto" }), hoje)).toBe(true);
    expect(passouDoDia(post("a", { data: "2026-12-22", situacao: "postado" }), hoje)).toBe(false);
    expect(passouDoDia(post("a", { data: hoje }), hoje)).toBe(false);
    expect(passouDoDia(post("a", { data: null }), hoje)).toBe(false);
  });

  it("vem do mais antigo para o mais novo", () => {
    const posts = [
      post("novo", { data: "2026-12-20" }),
      post("sem-hora", { data: "2025-01-02" }),
      post("com-hora", { data: "2025-01-02", hora: "08:00" }),
      post("futuro", { data: "2027-01-01" }),
    ];
    expect(osQuePassaramDoDia(posts, hoje).map((p) => p.id)).toEqual(["com-hora", "sem-hora", "novo"]);
  });
});

describe("ordem no dia", () => {
  it("por hora; os sem hora depois; sem hora, feed antes de story; no resto, a ordem de criação", () => {
    const posts = [
      post("story-sem-hora", { formato: "story" }),
      post("foto-sem-hora-1"),
      post("noite", { hora: "18:00" }),
      post("story-manha", { hora: "08:30", formato: "story" }),
      post("foto-sem-hora-2"),
    ];
    expect(ordenarNoDia(posts).map((p) => p.id)).toEqual([
      "story-manha",
      "noite",
      "foto-sem-hora-1",
      "foto-sem-hora-2",
      "story-sem-hora",
    ]);
    expect(posts[0].id).toBe("story-sem-hora");
  });
});

describe("dia sugerido", () => {
  const hoje = "2027-01-04";
  it("o primeiro a partir de hoje sem feed no mês; story não ocupa o dia", () => {
    const posts = [post("a", { data: "2027-01-04" }), post("b", { data: "2027-01-05", formato: "story" })];
    expect(diaSugeridoNoMes(posts, "2027-01", hoje)).toBe("2027-01-05");
    expect(diaSugeridoNoMes(posts, "2027-02", hoje)).toBe("2027-02-01");
  });

  it("mês que já passou sugere hoje; todos os dias com feed, o começo", () => {
    expect(diaSugeridoNoMes([], "2026-11", hoje)).toBe(hoje);
    const cheia = Array.from({ length: 7 }, (_, i) => post(String(i), { data: `2027-01-${String(11 + i)}` }));
    expect(diaSugeridoNaSemana(cheia, "2027-01-11", hoje)).toBe("2027-01-11");
  });

  it("na semana de hoje, nunca antes de hoje", () => {
    expect(diaSugeridoNaSemana([], "2027-01-04", "2027-01-07")).toBe("2027-01-07");
  });
});

describe("semanas e datas", () => {
  it("semanas de segunda a domingo que tocam o mês", () => {
    expect(semanasDoMes("2027-01")).toEqual(["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
    // Fevereiro de 2027 começa numa segunda e tem 28 dias: quatro semanas exatas.
    expect(semanasDoMes("2027-02")).toEqual(["2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22"]);
    // Maio de 2027 começa num sábado: seis.
    expect(semanasDoMes("2027-05")).toHaveLength(6);
  });

  it("o último dia do mês, inclusive em ano bissexto e em dezembro", () => {
    expect(ultimoDiaDoMes("2027-02")).toBe("2027-02-28");
    expect(ultimoDiaDoMes("2028-02")).toBe("2028-02-29");
    expect(ultimoDiaDoMes("2027-12")).toBe("2027-12-31");
  });

  it("dia e hora como a tela escreve", () => {
    expect(diaCurto("2027-01-09")).toBe("9/01");
    expect(horaCurta("18:00")).toBe("18h");
    expect(horaCurta("08:30")).toBe("8h30");
    expect(horaCurta("00:05:00")).toBe("0h05");
  });

  it("recusa data que não existe e ano digitado pela metade", () => {
    expect(dataNoIntervalo("2028-02-29")).toBe(true);
    expect(dataNoIntervalo("2027-02-29")).toBe(false);
    expect(dataNoIntervalo("0027-01-05")).toBe(false);
    expect(dataNoIntervalo("2100-01-01")).toBe(false);
  });

  it("os anos: de 2026 até cinco à frente, esticando para o ano que estiver na tela", () => {
    expect(anosParaEscolher(2027, "2026-12-23")).toEqual([2026, 2027, 2028, 2029, 2030, 2031]);
    expect(anosParaEscolher(2025, "2026-12-23")[0]).toBe(2025);
    expect(anosParaEscolher(2033, "2026-12-23").at(-1)).toBe(2033);
  });
});

describe("divulgação de um evento", () => {
  it("sete dias antes, ou hoje se faltar menos", () => {
    expect(diaDaDivulgacao("2027-01-09", "2026-12-23")).toBe("2027-01-02");
    expect(diaDaDivulgacao("2026-12-30", "2026-12-23")).toBe("2026-12-23");
    expect(diaDaDivulgacao("2026-12-25", "2026-12-23")).toBe("2026-12-23");
    expect(diaDaDivulgacao("2026-12-23", "2026-12-23")).toBe("2026-12-23");
  });

  it("o título do briefing, e o nome comprido cortado sem perder o dia nem passar de 120", () => {
    expect(tituloDaDivulgacao({ titulo: "Oficina de torno", data: "2027-01-09", inicio: "14:00" })).toBe(
      "Divulgar: Oficina de torno (9/01, 14h)",
    );
    const longo = tituloDaDivulgacao({ titulo: "ã".repeat(120), data: "2027-12-19", inicio: "08:30" });
    expect(contarCaracteres(longo)).toBe(120);
    expect(longo.endsWith("… (19/12, 8h30)")).toBe(true);
  });

  it("nasce em Aquarela quando o nome diz; senão, em Aulas e oficinas", () => {
    expect(chaveDoAssuntoDaDivulgacao("Aula de Aquarela")).toBe("aquarela");
    expect(chaveDoAssuntoDaDivulgacao("Oficina de torno")).toBe("aulas");
  });

  it("acha o post do evento; com mais de um, o que tem o dia mais cedo", () => {
    const posts = [
      { id: "ideia", eventoId: "e1", data: null },
      { id: "tarde", eventoId: "e1", data: "2027-01-05" },
      { id: "cedo", eventoId: "e1", data: "2027-01-02" },
    ];
    expect(divulgacaoDoEvento(posts, "e1")?.id).toBe("cedo");
    expect(divulgacaoDoEvento(posts, "e2")).toBeNull();
  });
});

describe("a URL", () => {
  it("parâmetro estranho cai no padrão", () => {
    expect(mesDasPostagensDaUrl("2027-13", "2026-12-23")).toBe("2026-12");
    expect(mesDasPostagensDaUrl("0001-01", "2026-12-23")).toBe("2026-12");
    expect(mesDasPostagensDaUrl("2027-03", "2026-12-23")).toBe("2027-03");
    expect(vistaDasPostagensDaUrl("outra")).toBeNull();
    expect(vistaDasPostagensDaUrl("lista")).toBe("lista");
    expect(abaDasPostagensDaUrl(null)).toBe("calendario");
  });

  it("troca só o que foi pedido", () => {
    expect(enderecoDasPostagensCom(new URLSearchParams("vista=lista&mes=2027-01"), { mes: "2027-02" })).toBe(
      "/gestao/postagens?vista=lista&mes=2027-02",
    );
  });
});

it("os módulos puros não alcançam React, Next nem o banco", () => {
  for (const arquivo of ["regras", "datas-especiais", "textos", "urls"]) {
    const fonte = readFileSync(join(process.cwd(), `lib/postagens/${arquivo}.ts`), "utf8");
    expect(fonte).not.toMatch(/from "(react|next|drizzle-orm|pg|@\/db)/);
    expect(fonte).not.toMatch(/new Date\(|toISOString/);
  }
});
