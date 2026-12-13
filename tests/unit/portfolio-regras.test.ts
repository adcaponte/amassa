import { describe, expect, it } from "vitest";

import {
  agruparFotosPorMes,
  albumApareceNoSite,
  albumComFotoMaisNova,
  capaDoAlbum,
  cartoesVisiveisDoPortfolio,
  ordenarAlbunsDaSecao,
  ordenarFotosDoAlbum,
  podeRemoverAlbum,
  ROTULO_DA_SECAO,
  SEGMENTO_DA_SECAO,
  tituloSugeridoDoEvento,
  turmasParaAlbum,
} from "../../lib/portfolio/regras";
import {
  hrefDaSecaoPublica,
  hrefDoAlbumPublico,
  hrefDoPortfolioPublico,
  PREFIXO_PUBLICO_DO_PORTFOLIO,
  urlDaFotoPublica,
} from "../../lib/portfolio/publico/rotas";

// Quick 261213-2vu — o portfólio em quatro galerias (desenho do Theo, 13/12/2026).

const ID_A = "0b9cbf59-13e4-4b1f-9c2a-8f7c9d6e5a10";

function foto(id: string, dataDaFoto: string, criadoEm: string) {
  return { id, dataDaFoto, criadoEm };
}

describe("ordenarFotosDoAlbum (D-07)", () => {
  it("data da foto, da mais nova para a mais antiga", () => {
    const fotos = [foto("a", "2026-10-01", "2026-12-01T10:00:00Z"), foto("b", "2026-12-05", "2026-12-01T09:00:00Z")];
    expect(ordenarFotosDoAlbum(fotos).map((f) => f.id)).toEqual(["b", "a"]);
  });

  it("mesma data: a enviada por último primeiro; mesmo instante: pelo id, decrescente", () => {
    const fotos = [
      foto("a", "2026-12-05", "2026-12-05T10:00:00Z"),
      foto("c", "2026-12-05", "2026-12-05T11:00:00Z"),
      foto("b", "2026-12-05", "2026-12-05T11:00:00Z"),
    ];
    expect(ordenarFotosDoAlbum(fotos).map((f) => f.id)).toEqual(["c", "b", "a"]);
  });

  it("não depende da ordem de entrada e não muda a lista recebida", () => {
    const fotos = [
      foto("a", "2026-11-01", "2026-12-01T10:00:00Z"),
      foto("b", "2026-12-01", "2026-12-01T10:00:00Z"),
      foto("c", "2026-12-01", "2026-12-02T10:00:00Z"),
    ];
    const esperado = ["c", "b", "a"];
    expect(ordenarFotosDoAlbum(fotos).map((f) => f.id)).toEqual(esperado);
    expect(ordenarFotosDoAlbum([...fotos].reverse()).map((f) => f.id)).toEqual(esperado);
    expect(fotos.map((f) => f.id)).toEqual(["a", "b", "c"]);
  });

  it("aceita Date no criadoEm", () => {
    const fotos = [
      { id: "a", dataDaFoto: "2026-12-01", criadoEm: new Date("2026-12-01T10:00:00Z") },
      { id: "b", dataDaFoto: "2026-12-01", criadoEm: new Date("2026-12-01T12:00:00Z") },
    ];
    expect(ordenarFotosDoAlbum(fotos).map((f) => f.id)).toEqual(["b", "a"]);
  });
});

describe("capaDoAlbum (D-05)", () => {
  const fotos = [foto("a", "2026-10-01", "2026-12-01T10:00:00Z"), foto("b", "2026-12-05", "2026-12-01T09:00:00Z")];

  it("a marcada, se ainda está entre as fotos", () => {
    expect(capaDoAlbum(fotos, "a")?.id).toBe("a");
  });

  it("sem marca, ou marca que saiu: a primeira da ordem do álbum", () => {
    expect(capaDoAlbum(fotos, null)?.id).toBe("b");
    expect(capaDoAlbum(fotos, "zzz")?.id).toBe("b");
  });

  it("sem foto, null", () => {
    expect(capaDoAlbum([], "a")).toBeNull();
    expect(capaDoAlbum([], null)).toBeNull();
  });
});

describe("agruparFotosPorMes (D-07)", () => {
  it("grupos na ordem das fotos, chave aaaa-mm e rótulo com o mês por extenso", () => {
    const grupos = agruparFotosPorMes([
      foto("a", "2026-12-10", "2026-12-10T10:00:00Z"),
      foto("b", "2026-12-01", "2026-12-01T10:00:00Z"),
      foto("c", "2026-11-30", "2026-11-30T10:00:00Z"),
    ]);
    expect(grupos.map((g) => [g.chave, g.rotulo, g.fotos.map((f) => f.id)])).toEqual([
      ["2026-12", "Dezembro de 2026", ["a", "b"]],
      ["2026-11", "Novembro de 2026", ["c"]],
    ]);
  });

  it("os doze meses com maiúscula; março com cedilha", () => {
    const rotulos = Array.from({ length: 12 }, (_, i) => {
      const mes = String(i + 1).padStart(2, "0");
      return agruparFotosPorMes([foto("x", `2026-${mes}-15`, "2026-01-01T00:00:00Z")])[0].rotulo;
    });
    expect(rotulos).toEqual([
      "Janeiro de 2026",
      "Fevereiro de 2026",
      "Março de 2026",
      "Abril de 2026",
      "Maio de 2026",
      "Junho de 2026",
      "Julho de 2026",
      "Agosto de 2026",
      "Setembro de 2026",
      "Outubro de 2026",
      "Novembro de 2026",
      "Dezembro de 2026",
    ]);
  });

  it("lista vazia, nenhum grupo", () => {
    expect(agruparFotosPorMes([])).toEqual([]);
  });
});

describe("albumApareceNoSite (D-11)", () => {
  it("só com Mostrar no site ligado E pelo menos uma foto", () => {
    expect(albumApareceNoSite({ noSite: true, quantidadeDeFotos: 1 })).toBe(true);
    expect(albumApareceNoSite({ noSite: true, quantidadeDeFotos: 0 })).toBe(false);
    expect(albumApareceNoSite({ noSite: false, quantidadeDeFotos: 5 })).toBe(false);
    expect(albumApareceNoSite({ noSite: false, quantidadeDeFotos: 0 })).toBe(false);
  });
});

describe("cartoesVisiveisDoPortfolio (D-11)", () => {
  it("na ordem fixa oficinas, aulas, pinturas, peças, só as seções com álbum visível", () => {
    expect(
      cartoesVisiveisDoPortfolio([
        { tipo: "pecas", noSite: true, quantidadeDeFotos: 2 },
        { tipo: "oficina", noSite: true, quantidadeDeFotos: 1 },
        { tipo: "oficina", noSite: true, quantidadeDeFotos: 3 },
      ]),
    ).toEqual(["oficina", "pecas"]);
  });

  it("nenhum álbum visível, nenhum cartão", () => {
    expect(cartoesVisiveisDoPortfolio([])).toEqual([]);
    expect(cartoesVisiveisDoPortfolio([{ tipo: "aula", noSite: false, quantidadeDeFotos: 4 }])).toEqual([]);
  });
});

describe("tituloSugeridoDoEvento (D-03)", () => {
  it("o título do evento, sem espaço nas pontas", () => {
    expect(tituloSugeridoDoEvento({ titulo: "  Oficina de azulejo ", tema: "Azul", data: "2026-12-05" })).toBe(
      "Oficina de azulejo",
    );
  });

  it("sem título, o tema; sem os dois, 'Oficina de dd/mm/aaaa'", () => {
    expect(tituloSugeridoDoEvento({ titulo: null, tema: "Mandalas", data: "2026-12-05" })).toBe("Mandalas");
    expect(tituloSugeridoDoEvento({ titulo: "  ", tema: " ", data: "2026-12-05" })).toBe("Oficina de 05/12/2026");
    expect(tituloSugeridoDoEvento({ titulo: null, tema: null, data: "2026-01-09" })).toBe("Oficina de 09/01/2026");
  });
});

describe("rótulos e endereços públicos (D-08)", () => {
  it("rótulos e segmentos das quatro seções", () => {
    expect(ROTULO_DA_SECAO).toEqual({ oficina: "Oficinas", aula: "Aulas", pinturas: "Pinturas", pecas: "Peças" });
    expect(SEGMENTO_DA_SECAO).toEqual({ oficina: "oficinas", aula: "aulas", pinturas: "pinturas", pecas: "pecas" });
  });

  it("o prefixo mora numa constante só, sob a prévia", () => {
    expect(PREFIXO_PUBLICO_DO_PORTFOLIO).toBe("/previa/portfolio");
    expect(hrefDoPortfolioPublico()).toBe("/previa/portfolio");
    expect(hrefDaSecaoPublica("aula")).toBe("/previa/portfolio/aulas");
  });

  it("álbum de oficina e de aula têm página própria; Pinturas e Peças são a própria seção", () => {
    expect(hrefDoAlbumPublico("oficina", ID_A)).toBe(`/previa/portfolio/oficinas/${ID_A}`);
    expect(hrefDoAlbumPublico("aula", ID_A)).toBe(`/previa/portfolio/aulas/${ID_A}`);
    expect(hrefDoAlbumPublico("pinturas", ID_A)).toBe("/previa/portfolio/pinturas");
    expect(hrefDoAlbumPublico("pecas", ID_A)).toBe("/previa/portfolio/pecas");
  });

  it("a foto pública sai fora de /gestao", () => {
    expect(urlDaFotoPublica(ID_A)).toBe(`/api/portfolio/fotos/${ID_A}`);
    expect(urlDaFotoPublica(ID_A)).not.toContain("/gestao");
  });
});

// Tarefa 2 da quick 261213-2vu: aulas por turma, Pinturas e Peças, remoção.
describe("agruparFotosPorMes com três meses (D-07)", () => {
  it("três grupos, do mais novo para o mais antigo; a foto do dia 31 às 23h fica no mês dela", () => {
    const grupos = agruparFotosPorMes(
      ordenarFotosDoAlbum([
        foto("out", "2026-10-31", "2026-11-01T02:30:00Z"),
        foto("dez", "2026-12-02", "2026-12-02T12:00:00Z"),
        foto("nov", "2026-11-15", "2026-11-15T12:00:00Z"),
      ]),
    );
    expect(grupos.map((g) => g.rotulo)).toEqual(["Dezembro de 2026", "Novembro de 2026", "Outubro de 2026"]);
    expect(grupos[2].fotos.map((f) => f.id)).toEqual(["out"]);
  });
});

describe("cartoesVisiveisDoPortfolio — Pinturas e Peças (D-11)", () => {
  it("Pinturas ligada sem foto fica fora; Peças com fotos e desligada fica fora", () => {
    expect(
      cartoesVisiveisDoPortfolio([
        { tipo: "pinturas", noSite: true, quantidadeDeFotos: 0 },
        { tipo: "pecas", noSite: false, quantidadeDeFotos: 3 },
        { tipo: "aula", noSite: true, quantidadeDeFotos: 1 },
      ]),
    ).toEqual(["aula"]);
  });
});

describe("podeRemoverAlbum (D-03)", () => {
  it("só o álbum de oficina se remove", () => {
    expect(podeRemoverAlbum("oficina")).toBe(true);
    expect(podeRemoverAlbum("aula")).toBe(false);
    expect(podeRemoverAlbum("pinturas")).toBe(false);
    expect(podeRemoverAlbum("pecas")).toBe(false);
  });
});

describe("turmasParaAlbum (D-03)", () => {
  const turmas = [
    { id: "t-b", nome: "Turma de quinta", ativa: true },
    { id: "t-a", nome: "Turma de terça", ativa: true },
    { id: "t-c", nome: "Turma antiga", ativa: false },
    { id: "t-d", nome: "Turma encerrada com fotos", ativa: false },
  ];
  const albuns = [
    { id: "a-1", turmaId: "t-a" },
    { id: "a-2", turmaId: "t-d" },
  ];

  it("toda turma ativa aparece uma vez, com o álbum se existir", () => {
    const linhas = turmasParaAlbum(turmas, albuns);
    expect(linhas.filter((linha) => linha.turma.id === "t-a")).toHaveLength(1);
    expect(linhas.find((linha) => linha.turma.id === "t-a")?.album?.id).toBe("a-1");
    expect(linhas.find((linha) => linha.turma.id === "t-b")?.album).toBeNull();
  });

  it("turma inativa só aparece se já tem álbum; ordem pelo nome", () => {
    const linhas = turmasParaAlbum(turmas, albuns);
    expect(linhas.map((linha) => linha.turma.id)).toEqual(["t-b", "t-a", "t-d"]);
  });

  it("sem turma, nenhuma linha", () => {
    expect(turmasParaAlbum([], [])).toEqual([]);
  });
});

describe("ordenarAlbunsDaSecao e albumComFotoMaisNova (D-08)", () => {
  it("oficinas pela data, da mais recente, sem data no fim; depois o título", () => {
    const albuns = [
      { tipo: "oficina" as const, titulo: "B", data: "2026-10-01" },
      { tipo: "oficina" as const, titulo: "Sem data", data: null },
      { tipo: "oficina" as const, titulo: "A", data: "2026-12-01" },
      { tipo: "oficina" as const, titulo: "C", data: "2026-12-01" },
    ];
    expect(ordenarAlbunsDaSecao(albuns).map((a) => a.titulo)).toEqual(["A", "C", "B", "Sem data"]);
  });

  it("aulas pelo título", () => {
    const albuns = [
      { tipo: "aula" as const, titulo: "Turma de terça", data: null },
      { tipo: "aula" as const, titulo: "Turma de quinta", data: null },
    ];
    expect(ordenarAlbunsDaSecao(albuns).map((a) => a.titulo)).toEqual(["Turma de quinta", "Turma de terça"]);
  });

  it("o álbum da foto mais nova; empate na data, o envio mais recente; vazio, null", () => {
    const albuns = [
      { id: "a", maisNova: { dataDaFoto: "2026-12-01", criadoEm: "2026-12-01T10:00:00.000Z" } },
      { id: "b", maisNova: { dataDaFoto: "2026-12-05", criadoEm: "2026-12-05T10:00:00.000Z" } },
      { id: "c", maisNova: { dataDaFoto: "2026-12-05", criadoEm: "2026-12-06T10:00:00.000Z" } },
    ];
    expect(albumComFotoMaisNova(albuns)?.id).toBe("c");
    expect(albumComFotoMaisNova([])).toBeNull();
  });
});
