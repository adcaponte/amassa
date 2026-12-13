// Validação das ações do Portfólio no SERVIDOR (CLAUDE.md §Validação; quick 261213-2vu). Do cliente chegam
// ids, textos livres e datas; o álbum de uma foto, a turma de um álbum de aula e o evento de uma oficina são
// conferidos no banco, dentro da transação — nunca aceitos daqui sem conferir.
//
// O "hoje" da data da foto entra como PARÂMETRO (`criarEsquemaEnviarFoto(hoje)`): nenhum esquema lê o relógio.
import { z } from "zod";

import {
  FRASE_DATA_DA_FOTO_INVALIDA,
  FRASE_DATA_DA_FOTO_NO_FUTURO,
  FRASE_DATA_INVALIDA,
  FRASE_ID_INVALIDO,
  FRASE_LEGENDA_LONGA,
  FRASE_TIPO_INVALIDO,
  FRASE_TITULO_LONGO,
  FRASE_TITULO_VAZIO,
} from "./textos";

export const TITULO_MAXIMO = 120;
export const LEGENDA_MAXIMO = 300;
// O mesmo piso do check `portfolio_fotos_data_minima` (0040).
export const DATA_MINIMA = "2020-01-01";

const esquemaId = z.string({ error: FRASE_ID_INVALIDO }).uuid(FRASE_ID_INVALIDO);

// Conta em pontos de código, como o `length()` do Postgres nos checks da 0040.
function contar(texto: string): number {
  return [...texto].length;
}

// Ausente, vazio ou só espaço vira `null` (o check do banco recusa cadeia vazia).
function opcional(valor: string | null | undefined): string | null {
  if (valor === null || valor === undefined) return null;
  const normalizado = valor.normalize("NFC").trim();
  return normalizado === "" ? null : normalizado;
}

// "aaaa-mm-dd" que existe no calendário (2026-02-30 não).
export function ehDataValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

const esquemaTitulo = z
  .string({ error: FRASE_TITULO_VAZIO })
  .transform((valor, ctx) => {
    const texto = valor.normalize("NFC").trim();
    if (texto === "") {
      ctx.addIssue({ code: "custom", message: FRASE_TITULO_VAZIO });
      return z.NEVER;
    }
    if (contar(texto) > TITULO_MAXIMO) {
      ctx.addIssue({ code: "custom", message: FRASE_TITULO_LONGO });
      return z.NEVER;
    }
    return texto;
  });

const esquemaLegenda = z
  .string()
  .nullish()
  .transform((valor, ctx) => {
    const texto = opcional(valor);
    if (texto !== null && contar(texto) > LEGENDA_MAXIMO) {
      ctx.addIssue({ code: "custom", message: FRASE_LEGENDA_LONGA });
      return z.NEVER;
    }
    return texto;
  });

// A data do álbum de oficina: opcional (vazia = sem data), válida e de 2020 em diante.
const esquemaDataOpcional = z
  .string()
  .nullish()
  .transform((valor, ctx) => {
    const texto = opcional(valor);
    if (texto === null) return null;
    if (!ehDataValida(texto) || texto < DATA_MINIMA) {
      ctx.addIssue({ code: "custom", message: FRASE_DATA_INVALIDA });
      return z.NEVER;
    }
    return texto;
  });

const esquemaIdOpcional = z
  .string()
  .nullish()
  .transform((valor, ctx) => {
    const texto = opcional(valor);
    if (texto === null) return null;
    if (!z.string().uuid().safeParse(texto).success) {
      ctx.addIssue({ code: "custom", message: FRASE_ID_INVALIDO });
      return z.NEVER;
    }
    return texto;
  });

// D-03: o álbum de oficina — título obrigatório; data e evento da Agenda opcionais.
export const esquemaCriarAlbumDeOficina = z.object({
  titulo: esquemaTitulo,
  data: esquemaDataOpcional,
  eventoId: esquemaIdOpcional,
});

// D-06: uma foto — o álbum, a data em que foi tirada (ausente = hoje no ateliê; de 2020 até hoje) e a legenda.
// O arquivo vem à parte no FormData e é conferido pelos bytes, em `lib/orcamentos/fotos.ts`.
export function criarEsquemaEnviarFoto(hoje: string) {
  return z.object({
    albumId: esquemaId,
    dataDaFoto: z
      .string()
      .nullish()
      .transform((valor, ctx) => {
        const texto = opcional(valor);
        if (texto === null) return hoje;
        if (!ehDataValida(texto) || texto < DATA_MINIMA) {
          ctx.addIssue({ code: "custom", message: FRASE_DATA_DA_FOTO_INVALIDA });
          return z.NEVER;
        }
        if (texto > hoje) {
          ctx.addIssue({ code: "custom", message: FRASE_DATA_DA_FOTO_NO_FUTURO });
          return z.NEVER;
        }
        return texto;
      }),
    legenda: esquemaLegenda,
  });
}

// D-04: liga ou desliga "Mostrar no site".
export const esquemaDefinirNoSite = z.object({
  albumId: esquemaId,
  noSite: z.boolean({ error: FRASE_ID_INVALIDO }),
});

// D-03: Pinturas e Peças — um álbum fixo cada.
export const esquemaGaleriaFixa = z.object({
  tipo: z.enum(["pinturas", "pecas"], { error: FRASE_TIPO_INVALIDO }),
});

// D-03: o álbum de uma turma (um por turma; título = nome da turma, editável depois).
export const esquemaCriarAlbumDaTurma = z.object({
  turmaId: esquemaId,
});

// Editar um álbum: o título vale para oficina e aula; data e evento só para oficina (a ação confere o tipo).
// Pinturas e Peças não mudam de título.
export const esquemaEditarAlbum = z.object({
  albumId: esquemaId,
  titulo: esquemaTitulo,
  data: esquemaDataOpcional,
  eventoId: esquemaIdOpcional,
});

// D-06: a legenda de uma foto já enviada. Vazia = sem legenda.
export const esquemaLegendaDaFoto = z.object({
  fotoId: esquemaId,
  legenda: esquemaLegenda,
});

// D-05/D-06: "Usar como capa" e "Remover" de uma foto — o álbum vem da FOTO, lida no banco, nunca do cliente.
export const esquemaFotoDoAlbum = z.object({
  fotoId: esquemaId,
});

// D-03: remover um álbum (só oficina — a ação confere o tipo).
export const esquemaRemoverAlbum = z.object({
  albumId: esquemaId,
});
