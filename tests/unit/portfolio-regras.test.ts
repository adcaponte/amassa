import { describe, expect, it } from "vitest";

import {
  agruparFotosPorMes,
  albumApareceNoSite,
  capaDoAlbum,
  cartoesVisiveisDoPortfolio,
  ordenarFotosDoAlbum,
  ROTULO_DA_SECAO,
  SEGMENTO_DA_SECAO,
  tituloSugeridoDoEvento,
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
