// Validação das ações das Combinações no SERVIDOR (CLAUDE.md §Validação). Do cliente chegam só ids e
// textos livres; a combinação (argila + esmalte) de uma foto nova é lida da LINHA DO PLANO no banco, sob a
// trava da ordem — nunca aceita daqui.
import { z } from "zod";

import {
  FRASE_ID_INVALIDO,
  FRASE_OBSERVACAO_LONGA,
  FRASE_OBSERVACOES_LONGAS,
} from "./textos";

export const OBSERVACAO_FOTO_MAXIMO = 500;
export const OBSERVACOES_GERAIS_MAXIMO = 2000;

const esquemaId = z.string({ error: FRASE_ID_INVALIDO }).uuid(FRASE_ID_INVALIDO);

// Conta em pontos de código, como o `length()` do Postgres nos checks da 0035.
function contar(texto: string): number {
  return [...texto].length;
}

// Ausente, vazio ou só espaço vira `null` (o check do banco recusa cadeia vazia).
function opcional(valor: string | null | undefined): string | null {
  if (valor === null || valor === undefined) return null;
  const normalizado = valor.normalize("NFC").trim();
  return normalizado === "" ? null : normalizado;
}

function textoOpcional(maximo: number, frase: string) {
  return z
    .string()
    .nullish()
    .transform((valor, ctx) => {
      const texto = opcional(valor);
      if (texto !== null && contar(texto) > maximo) {
        ctx.addIssue({ code: "custom", message: frase });
        return z.NEVER;
      }
      return texto;
    });
}

// O envio de uma foto: a ordem, a linha do plano e a observação (o arquivo vem à parte no FormData e é
// conferido pelos bytes, em `lib/orcamentos/fotos.ts`).
export const esquemaAnexarFotoDaLinha = z.object({
  ordemId: esquemaId,
  linhaId: esquemaId,
  observacao: textoOpcional(OBSERVACAO_FOTO_MAXIMO, FRASE_OBSERVACAO_LONGA),
});

export const esquemaObservacaoDaFoto = z.object({
  fotoId: esquemaId,
  observacao: textoOpcional(OBSERVACAO_FOTO_MAXIMO, FRASE_OBSERVACAO_LONGA),
});

export const esquemaRemoverFotoDeCombinacao = z.object({
  fotoId: esquemaId,
});

export const esquemaUsarComoCapa = z.object({
  combinacaoId: esquemaId,
  fotoId: esquemaId,
});

export const esquemaObservacoesDaCombinacao = z.object({
  combinacaoId: esquemaId,
  observacoes: textoOpcional(OBSERVACOES_GERAIS_MAXIMO, FRASE_OBSERVACOES_LONGAS),
});
