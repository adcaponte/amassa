import { describe, expect, it } from "vitest";

import {
  CAMINHOS_DE_ORDEM,
  ETAPAS_DO_CAMINHO,
  caminhoPassaPor,
  etapasIniciais,
  type CaminhoOrdem,
} from "@/lib/producao/etapas";
import { esquemaCriarOrdem } from "@/lib/producao/esquemas";
import { linhasDaFolhaDaOrdem, type OrdemParaAFolha } from "@/lib/producao/folhas";
import { esperandoOForno } from "@/lib/producao/forno";
import { etapaAtual, previsaoDaNovaOrdem, type OrdemParaLeitura } from "@/lib/producao/leitura";
import { materialPrevisto } from "@/lib/producao/material";
import { colunasDoQuadro } from "@/lib/producao/quadro";
import {
  ROTULO_CAMINHO_COMECA_NO_BISCOITO,
  textoSubtituloDaOrdem,
} from "@/lib/producao/textos";
import { planejarAjusteDePrevisto, planejarDesfazer, planejarTerminar } from "@/lib/producao/transicoes";

// Quick 261211-0fm (esmaltação — entrega 1): o caminho que COMEÇA no biscoito — a peça comprada já
// queimada passa só pela esmaltação, pela queima de esmalte e pela entrega. As regras genéricas
// (transições, leitura, quadro, forno, folha) leem `ETAPAS_DO_CAMINHO`; estes casos provam que o
// caminho novo anda por elas sem caso especial, e que a argila sai do previsto.

const CAMINHO: CaminhoOrdem = "comeca_no_biscoito";

function ordem(
  parcial: Partial<OrdemParaLeitura> & { feitas?: Record<string, string> } = {},
): OrdemParaLeitura & { id: string; nome: string } {
  const { feitas = {}, ...resto } = parcial;
  const caminho = resto.caminho ?? CAMINHO;
  return {
    id: "ordem-a",
    nome: "Biscoito comprado",
    tipo: "casa",
    caminho,
    status: "ativa",
    entregaPrometida: null,
    inicio: "2026-12-01",
    etapas: etapasIniciais(caminho).map((etapa) => ({
      ...etapa,
      feitaEm: feitas[etapa.etapa] ?? null,
      passaram: null,
    })),
    ...resto,
  };
}

const UMA_PECA = { total: 1 };

describe("o caminho e as etapas", () => {
  it("é o terceiro caminho, depois do completo e do que termina no biscoito", () => {
    expect(CAMINHOS_DE_ORDEM).toEqual(["completo", "biscoito", "comeca_no_biscoito"]);
  });

  it("esmaltação, queima de esmalte e entrega — subsequência do completo que fecha na entrega", () => {
    expect(ETAPAS_DO_CAMINHO.comeca_no_biscoito).toEqual(["esmaltacao", "queima2", "entrega"]);
    let proximo = 0;
    for (const etapa of ETAPAS_DO_CAMINHO.comeca_no_biscoito) {
      const indice = ETAPAS_DO_CAMINHO.completo.indexOf(etapa, proximo);
      expect(indice).toBeGreaterThanOrEqual(proximo);
      proximo = indice + 1;
    }
  });

  it("nasce com três etapas, posições 0..2 e os previstos padrão (4 + 1 + 6)", () => {
    expect(etapasIniciais(CAMINHO)).toEqual([
      { etapa: "esmaltacao", posicao: 0, diasPrevistos: 4 },
      { etapa: "queima2", posicao: 1, diasPrevistos: 1 },
      { etapa: "entrega", posicao: 2, diasPrevistos: 6 },
    ]);
  });

  it("caminhoPassaPor: não passa pela produção nem pela queima de biscoito; passa pela esmaltação", () => {
    expect(caminhoPassaPor(CAMINHO, "producao")).toBe(false);
    expect(caminhoPassaPor(CAMINHO, "queima1")).toBe(false);
    expect(caminhoPassaPor(CAMINHO, "esmaltacao")).toBe(true);
    expect(caminhoPassaPor("biscoito", "esmaltacao")).toBe(false);
    expect(caminhoPassaPor("completo", "producao")).toBe(true);
  });

  it("a previsão da ordem nova soma 11 dias", () => {
    const previsao = previsaoDaNovaOrdem({ caminho: CAMINHO, hoje: "2026-12-11", entregaPrometida: null });
    expect(previsao.diasDasEtapas).toBe(11);
  });
});

describe("material previsto", () => {
  const ficha = { argilaMiligramas: 350_000, esmalteMiligramas: 40_000 };

  it("argila zero (a peça chega queimada), esmalte pela ficha × feitas", () => {
    expect(materialPrevisto([{ quantidade: 10, aMais: 2, ficha }], CAMINHO)).toEqual({
      argilaMg: 0,
      esmalteMg: 480_000,
      pecasSemFicha: 0,
    });
  });

  it("os outros dois caminhos não mudam", () => {
    expect(materialPrevisto([{ quantidade: 10, aMais: 2, ficha }], "completo")).toEqual({
      argilaMg: 4_200_000,
      esmalteMg: 480_000,
      pecasSemFicha: 0,
    });
    expect(materialPrevisto([{ quantidade: 10, aMais: 2, ficha }], "biscoito")).toEqual({
      argilaMg: 4_200_000,
      esmalteMg: 0,
      pecasSemFicha: 0,
    });
  });

  it("peça sem ficha (biscoito comprado) fica fora do previsto e é contada", () => {
    expect(materialPrevisto([{ quantidade: 73, aMais: 0, ficha: null }], CAMINHO)).toEqual({
      argilaMg: 0,
      esmalteMg: 0,
      pecasSemFicha: 73,
    });
  });
});

describe("transições, quadro e forno", () => {
  it("a ordem recém-liberada está na esmaltação — e cai na coluna Esmaltação do quadro", () => {
    const nova = ordem();
    expect(etapaAtual(nova)?.etapa).toBe("esmaltacao");
    const colunas = colunasDoQuadro([nova]);
    expect(colunas.find((coluna) => coluna.etapa === "esmaltacao")?.ordens).toHaveLength(1);
    expect(colunas.filter((coluna) => coluna.ordens.length > 0)).toHaveLength(1);
  });

  it("Terminei na esmaltação → a próxima é a queima de esmalte; depois dela, a entrega", () => {
    expect(planejarTerminar(ordem(), "esmaltacao", "2026-12-04", UMA_PECA)).toMatchObject({
      tipo: "ok",
      etapa: "esmaltacao",
      proxima: "queima2",
    });
    const naQueima = ordem({ feitas: { esmaltacao: "2026-12-04" } });
    expect(planejarTerminar(naQueima, "queima2", "2026-12-05", UMA_PECA)).toMatchObject({
      tipo: "ok",
      etapa: "queima2",
      proxima: "entrega",
    });
  });

  it("na queima de esmalte, a ordem entra na fila do forno", () => {
    const naQueima = ordem({ feitas: { esmaltacao: "2026-12-04" } });
    expect(esperandoOForno([naQueima]).map((o) => o.id)).toEqual(["ordem-a"]);
  });

  it("desfazer na entrega desfaz a queima de esmalte; sem feita, nada a desfazer", () => {
    const naEntrega = ordem({ feitas: { esmaltacao: "2026-12-04", queima2: "2026-12-05" } });
    expect(planejarDesfazer(naEntrega, "queima2")).toEqual({
      tipo: "ok",
      etapa: "queima2",
      limparParciais: true,
    });
    expect(planejarDesfazer(ordem(), "esmaltacao")).toEqual({ tipo: "recusa", motivo: "nada-a-desfazer" });
  });

  it("etapa fora do caminho (produção) não se ajusta", () => {
    expect(planejarAjusteDePrevisto(ordem(), "producao", 1)).toEqual({
      tipo: "recusa",
      motivo: "nao-futura",
    });
  });
});

describe("folha da ordem e textos", () => {
  function paraAFolha(): OrdemParaAFolha {
    return {
      ...ordem({ feitas: { esmaltacao: "2026-12-04" } }),
      numero: 31,
      nome: "Biscoito comprado — lote de dezembro",
      clienteNome: null,
      orcamentoNumero: null,
      fotos: [],
      pecas: [
        {
          posicao: 0,
          descricao: "Caneca",
          quantidade: 10,
          aMais: 0,
          cor: null,
          personalizacao: null,
          ficha: {
            argilaMiligramas: 350_000,
            esmalteMiligramas: 40_000,
            larguraMm: 95,
            profundidadeMm: 80,
            alturaMm: 105,
          },
        },
      ],
    };
  }

  it("três etapas na régua; argila some do material previsto e da linha da peça; esmalte fica", () => {
    const folha = linhasDaFolhaDaOrdem(paraAFolha());
    expect(folha.etapas.map((etapa) => etapa.etapa)).toEqual(["esmaltacao", "queima2", "entrega"]);
    expect(folha.etapas.at(-1)?.rotulo).toBe("Guardar no estoque");
    expect(folha.material).toEqual({
      tipo: "previsto",
      argila: null,
      esmalte: "400 g",
      pecasSemFicha: 0,
    });
    expect(folha.pecas[0].argila).toBe("—");
  });

  it("o subtítulo da ordem diz “começa no biscoito”; o rótulo do seletor é “Começa no biscoito”", () => {
    const subtitulo = textoSubtituloDaOrdem({
      clienteNome: null,
      ehDaCasa: true,
      numero: 31,
      caminho: CAMINHO,
      inicioDiaMes: "01/12",
      entregaDiaMes: null,
    });
    expect(subtitulo).toContain("começa no biscoito");
    expect(ROTULO_CAMINHO_COMECA_NO_BISCOITO).toBe("Começa no biscoito");
    expect(
      textoSubtituloDaOrdem({
        clienteNome: null,
        ehDaCasa: true,
        numero: 3,
        caminho: "biscoito",
        inicioDiaMes: null,
        entregaDiaMes: null,
      }),
    ).toContain("termina no biscoito");
  });

  it("o esquema da Nova ordem aceita o caminho novo", () => {
    const resultado = esquemaCriarOrdem.safeParse({
      nome: "[teste] Biscoito comprado",
      tipo: "encomenda",
      caminho: CAMINHO,
      clienteNome: "[teste] Fulana",
      entregaPrometida: "",
      pecas: [{ origem: "livre", descricao: "Caneca em biscoito", quantidadeTexto: "73" }],
    });
    expect(resultado.success).toBe(true);
  });
});
