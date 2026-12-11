// Módulo puro da Produção (Fase 06.1) — as etapas, os três caminhos e os dias previstos padrão.
// Zero imports: nenhuma linha alcança React, Next, drizzle-orm, pg ou `@/db` (grep de aceite do
// plano 06.1-01). As uniões abaixo são REDECLARADAS à mão, espelhando os enums da migração 0024
// (`etapa_producao`, `caminho_ordem`, `tipo_ordem`, `status_ordem`) — nenhum import de
// `@/db/schema` é permitido aqui; `tests/unit/producao-etapas.test.ts` compara as listas com os
// `enumValues` de `db/schema.ts`.

export type EtapaProducao = "producao" | "secagem" | "queima1" | "esmaltacao" | "queima2" | "entrega";
// `biscoito` = TERMINA no biscoito; `comeca_no_biscoito` (quick 261211-0fm, migração 0033) = a peça
// comprada já em biscoito, que só passa pela esmaltação, pela queima de esmalte e pela entrega.
export type CaminhoOrdem = "completo" | "biscoito" | "comeca_no_biscoito";
export type TipoOrdem = "encomenda" | "casa";
export type StatusOrdem = "aguardando_sinal" | "ativa" | "concluida" | "cancelada";

// As seis colunas do quadro, em ordem fixa — as mesmas seis etapas, na ordem do caminho completo.
export const ORDEM_DAS_COLUNAS: readonly EtapaProducao[] = [
  "producao",
  "secagem",
  "queima1",
  "esmaltacao",
  "queima2",
  "entrega",
];

export const CAMINHOS_DE_ORDEM: readonly CaminhoOrdem[] = ["completo", "biscoito", "comeca_no_biscoito"];
export const TIPOS_DE_ORDEM: readonly TipoOrdem[] = ["encomenda", "casa"];
export const STATUS_DE_ORDEM: readonly StatusOrdem[] = [
  "aguardando_sinal",
  "ativa",
  "concluida",
  "cancelada",
];

// Os caminhos (PRD-04): o que termina no biscoito e o que começa nele são subsequências do completo,
// e a entrega fecha todos. O que começa no biscoito (quick 261211-0fm) pula produção, secagem e queima de
// biscoito — a peça chega comprada, já queimada.
export const ETAPAS_DO_CAMINHO: Readonly<Record<CaminhoOrdem, readonly EtapaProducao[]>> = {
  completo: ORDEM_DAS_COLUNAS,
  biscoito: ["producao", "secagem", "queima1", "entrega"],
  comeca_no_biscoito: ["esmaltacao", "queima2", "entrega"],
};

// Verdadeiro se o caminho passa pela etapa — a argila só é gasta onde há produção, o esmalte só onde
// há esmaltação.
export function caminhoPassaPor(caminho: CaminhoOrdem, etapa: EtapaProducao): boolean {
  return ETAPAS_DO_CAMINHO[caminho].includes(etapa);
}

// D-10 (dono, 30/09/2026): os `DIAS_PADRAO` da 04.1 com a espera SOMADA à etapa seguinte —
// 32 dias no caminho completo (o mesmo total prometido até então) e 27 no que termina no
// biscoito. Corrigido pelo dono em 01/10/2026, na caminhada da Parte 2: esmaltação 4 e queima de
// esmalte 1 (o par era 1 e 4; ele diz ter marcado errado na pergunta). Os totais não mudam.
// Esta é a ÚNICA fonte dos previstos de uma ordem nova. O bloco (b) do D-02 em
// `db/migrations/0024_producao.sql` gravou o par ANTIGO (1/4) — é histórico: aplicada em
// 30/09/2026, converteu 0 ordens em produção, e migração aplicada não se edita.
export const DIAS_PREVISTOS_PADRAO: Readonly<Record<EtapaProducao, number>> = {
  producao: 5,
  secagem: 15,
  queima1: 1,
  esmaltacao: 4,
  queima2: 1,
  entrega: 6,
};

// As etapas que esperam o forno (a fila do forno, plano 08).
export const ETAPAS_DE_QUEIMA: readonly EtapaProducao[] = ["queima1", "queima2"];

export type EtapaInicial = { etapa: EtapaProducao; posicao: number; diasPrevistos: number };

// As linhas de `ordem_etapas` com que uma ordem nasce: uma por etapa do caminho, posição = índice
// no caminho, os previstos padrão, nenhuma feita.
export function etapasIniciais(caminho: CaminhoOrdem): EtapaInicial[] {
  return ETAPAS_DO_CAMINHO[caminho].map((etapa, posicao) => ({
    etapa,
    posicao,
    diasPrevistos: DIAS_PREVISTOS_PADRAO[etapa],
  }));
}

const ROTULO_DA_ETAPA: Readonly<Record<EtapaProducao, string>> = {
  producao: "Produção",
  secagem: "Secagem",
  queima1: "Queima de biscoito",
  esmaltacao: "Esmaltação",
  queima2: "Queima de esmalte",
  entrega: "Entrega",
};

// O nome da etapa como a tela escreve (UI-SPEC §Vocabulário): a última é "Entrega" na encomenda e
// "Guardar no estoque" na produção da casa.
export function rotuloDaEtapa(etapa: EtapaProducao, tipo: TipoOrdem): string {
  if (etapa === "entrega" && tipo === "casa") {
    return "Guardar no estoque";
  }
  return ROTULO_DA_ETAPA[etapa];
}

// O nome da coluna do quadro (e da seção da folha geral): a última junta os dois tipos.
export function rotuloDaColuna(etapa: EtapaProducao): string {
  return etapa === "entrega" ? "Entrega / estoque" : ROTULO_DA_ETAPA[etapa];
}

// Verdadeiro para um texto que é uma das seis etapas — a borda (URL, formulário) usa antes de
// confiar num valor vindo de fora.
export function ehEtapaProducao(valor: string): valor is EtapaProducao {
  return (ORDEM_DAS_COLUNAS as readonly string[]).includes(valor);
}
