import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  caminhoDaFotoDoPortfolio,
  diretorioDeFotosDoPortfolio,
} from "../../lib/portfolio/caminho-fotos";
import {
  criarEsquemaEnviarFoto,
  esquemaCriarAlbumDaTurma,
  esquemaCriarAlbumDeOficina,
  esquemaDefinirNoSite,
  esquemaEditarAlbum,
  esquemaFotoDoAlbum,
  esquemaGaleriaFixa,
  esquemaLegendaDaFoto,
  esquemaRemoverAlbum,
  LEGENDA_MAXIMO,
  TITULO_MAXIMO,
} from "../../lib/portfolio/esquemas";
import {
  FRASE_DATA_DA_FOTO_INVALIDA,
  FRASE_DATA_DA_FOTO_NO_FUTURO,
  FRASE_ID_INVALIDO,
  FRASE_LEGENDA_LONGA,
  FRASE_TITULO_LONGO,
  FRASE_TITULO_VAZIO,
} from "../../lib/portfolio/textos";
import { hrefDoAlbum, hrefDoPortfolio, urlDaFotoDoPortfolio } from "../../lib/portfolio/urls";

// Quick 261213-2vu — esquemas, caminho das fotos e endereços da gestão do portfólio.

const NOME_VALIDO = "0b9cbf59-13e4-4b1f-9c2a-8f7c9d6e5a10.jpg";
const ID = "0b9cbf59-13e4-4b1f-9c2a-8f7c9d6e5a10";
const HOJE = "2026-12-13";

describe("caminho das fotos do portfólio", () => {
  afterEach(() => {
    delete process.env.CAMINHO_FOTOS;
  });

  it("mora na subpasta portfolio/ da pasta das fotos (dentro do bind mount e do backup)", () => {
    delete process.env.CAMINHO_FOTOS;
    expect(diretorioDeFotosDoPortfolio()).toBe(path.join(process.cwd(), ".dados/fotos-orcamentos", "portfolio"));
    process.env.CAMINHO_FOTOS = "/dados/fotos-orcamentos";
    expect(caminhoDaFotoDoPortfolio(NOME_VALIDO)).toBe(path.join("/dados/fotos-orcamentos", "portfolio", NOME_VALIDO));
  });

  it("recusa travessia, barra e outra extensão", () => {
    expect(() => caminhoDaFotoDoPortfolio("../x.jpg")).toThrow();
    expect(() => caminhoDaFotoDoPortfolio(`../${NOME_VALIDO}`)).toThrow();
    expect(() => caminhoDaFotoDoPortfolio("a/b.jpg")).toThrow();
    expect(() => caminhoDaFotoDoPortfolio(NOME_VALIDO.replace(".jpg", ".png"))).toThrow();
  });
});

describe("esquemas do portfólio", () => {
  it("título aparado, de 1 a 120 letras", () => {
    expect(esquemaCriarAlbumDeOficina.parse({ titulo: "  Oficina de azulejo  " }).titulo).toBe("Oficina de azulejo");
    expect(esquemaCriarAlbumDeOficina.parse({ titulo: "é".repeat(TITULO_MAXIMO) }).titulo).toHaveLength(120);
    const vazio = esquemaCriarAlbumDeOficina.safeParse({ titulo: "   " });
    expect(vazio.error?.issues[0]?.message).toBe(FRASE_TITULO_VAZIO);
    const longo = esquemaCriarAlbumDeOficina.safeParse({ titulo: "x".repeat(121) });
    expect(longo.error?.issues[0]?.message).toBe(FRASE_TITULO_LONGO);
  });

  it("álbum de oficina: data e evento opcionais (vazio vira null); evento precisa ser uuid", () => {
    const sem = esquemaCriarAlbumDeOficina.parse({ titulo: "A", data: "", eventoId: "" });
    expect(sem.data).toBeNull();
    expect(sem.eventoId).toBeNull();
    const com = esquemaCriarAlbumDeOficina.parse({ titulo: "A", data: "2026-12-05", eventoId: ID });
    expect(com).toEqual({ titulo: "A", data: "2026-12-05", eventoId: ID });
    expect(esquemaCriarAlbumDeOficina.safeParse({ titulo: "A", eventoId: "x" }).error?.issues[0]?.message).toBe(
      FRASE_ID_INVALIDO,
    );
    expect(esquemaCriarAlbumDeOficina.safeParse({ titulo: "A", data: "2026-02-30" }).success).toBe(false);
  });

  it("legenda vazia vira null; até 300 letras", () => {
    const esquema = criarEsquemaEnviarFoto(HOJE);
    expect(esquema.parse({ albumId: ID, legenda: "   " }).legenda).toBeNull();
    expect(esquema.parse({ albumId: ID, legenda: null }).legenda).toBeNull();
    expect(esquema.parse({ albumId: ID, legenda: "é".repeat(LEGENDA_MAXIMO) }).legenda).toHaveLength(300);
    expect(esquema.safeParse({ albumId: ID, legenda: "x".repeat(301) }).error?.issues[0]?.message).toBe(
      FRASE_LEGENDA_LONGA,
    );
  });

  it("data da foto: ausente vira hoje; aaaa-mm-dd válida, de 2020 em diante e nunca depois de hoje", () => {
    const esquema = criarEsquemaEnviarFoto(HOJE);
    expect(esquema.parse({ albumId: ID }).dataDaFoto).toBe(HOJE);
    expect(esquema.parse({ albumId: ID, dataDaFoto: "" }).dataDaFoto).toBe(HOJE);
    expect(esquema.parse({ albumId: ID, dataDaFoto: "2020-01-01" }).dataDaFoto).toBe("2020-01-01");
    expect(esquema.parse({ albumId: ID, dataDaFoto: HOJE }).dataDaFoto).toBe(HOJE);
    expect(esquema.safeParse({ albumId: ID, dataDaFoto: "2019-12-31" }).error?.issues[0]?.message).toBe(
      FRASE_DATA_DA_FOTO_INVALIDA,
    );
    expect(esquema.safeParse({ albumId: ID, dataDaFoto: "2026-12-14" }).error?.issues[0]?.message).toBe(
      FRASE_DATA_DA_FOTO_NO_FUTURO,
    );
    expect(esquema.safeParse({ albumId: ID, dataDaFoto: "2026-02-30" }).error?.issues[0]?.message).toBe(
      FRASE_DATA_DA_FOTO_INVALIDA,
    );
    expect(esquema.safeParse({ albumId: ID, dataDaFoto: "13/12/2026" }).success).toBe(false);
  });

  it("o hoje vem de fora: o mesmo dia é aceito num esquema e recusado no do dia anterior", () => {
    expect(criarEsquemaEnviarFoto("2026-12-14").safeParse({ albumId: ID, dataDaFoto: "2026-12-14" }).success).toBe(
      true,
    );
    expect(criarEsquemaEnviarFoto("2026-12-13").safeParse({ albumId: ID, dataDaFoto: "2026-12-14" }).success).toBe(
      false,
    );
  });

  it("ids são uuid", () => {
    expect(criarEsquemaEnviarFoto(HOJE).safeParse({ albumId: "../x" }).error?.issues[0]?.message).toBe(
      FRASE_ID_INVALIDO,
    );
    expect(esquemaDefinirNoSite.safeParse({ albumId: "1", noSite: true }).success).toBe(false);
    expect(esquemaDefinirNoSite.parse({ albumId: ID, noSite: false })).toEqual({ albumId: ID, noSite: false });
  });

  it("galeria fixa só Pinturas ou Peças", () => {
    expect(esquemaGaleriaFixa.parse({ tipo: "pinturas" }).tipo).toBe("pinturas");
    expect(esquemaGaleriaFixa.parse({ tipo: "pecas" }).tipo).toBe("pecas");
    expect(esquemaGaleriaFixa.safeParse({ tipo: "oficina" }).success).toBe(false);
    expect(esquemaGaleriaFixa.safeParse({ tipo: "aula" }).success).toBe(false);
  });
});

describe("endereços da gestão do portfólio", () => {
  it("telas e foto sob /gestao", () => {
    expect(hrefDoPortfolio()).toBe("/gestao/portfolio");
    expect(hrefDoAlbum(ID)).toBe(`/gestao/portfolio/${ID}`);
    expect(urlDaFotoDoPortfolio(ID)).toBe(`/gestao/api/portfolio/fotos/${ID}`);
  });
});

// Tarefa 2 da quick 261213-2vu: edição, legenda, capa e remoções.
describe("esquemas da edição e das remoções", () => {
  it("álbum da turma e galeria fixa pedem ids e tipos válidos", () => {
    expect(esquemaCriarAlbumDaTurma.parse({ turmaId: ID })).toEqual({ turmaId: ID });
    expect(esquemaCriarAlbumDaTurma.safeParse({ turmaId: "x" }).success).toBe(false);
  });

  it("editar álbum: título obrigatório; data e evento opcionais", () => {
    expect(esquemaEditarAlbum.parse({ albumId: ID, titulo: " Turma de terça " })).toEqual({
      albumId: ID,
      titulo: "Turma de terça",
      data: null,
      eventoId: null,
    });
    expect(esquemaEditarAlbum.safeParse({ albumId: ID, titulo: "" }).error?.issues[0]?.message).toBe(FRASE_TITULO_VAZIO);
  });

  it("legenda da foto: vazia vira null, até 300", () => {
    expect(esquemaLegendaDaFoto.parse({ fotoId: ID, legenda: "  " }).legenda).toBeNull();
    expect(esquemaLegendaDaFoto.parse({ fotoId: ID, legenda: " Mesa posta " }).legenda).toBe("Mesa posta");
    expect(esquemaLegendaDaFoto.safeParse({ fotoId: ID, legenda: "x".repeat(301) }).error?.issues[0]?.message).toBe(
      FRASE_LEGENDA_LONGA,
    );
  });

  it("capa e remoção de foto pedem o id da foto; remover álbum, o do álbum", () => {
    expect(esquemaFotoDoAlbum.parse({ fotoId: ID })).toEqual({ fotoId: ID });
    expect(esquemaFotoDoAlbum.safeParse({ fotoId: "1" }).success).toBe(false);
    expect(esquemaRemoverAlbum.parse({ albumId: ID })).toEqual({ albumId: ID });
    expect(esquemaRemoverAlbum.safeParse({}).success).toBe(false);
  });
});
