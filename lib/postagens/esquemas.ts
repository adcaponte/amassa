// Validação das ações das POSTAGENS no SERVIDOR (CLAUDE.md §Validação; quick 261223-2bh). Tudo que chega do aparelho
// passa por aqui antes de tocar o banco; os checks da 0044 são a última linha de defesa. O `path` de cada problema é
// o campo da folha — é por ele que o foco vai ao lugar certo.
import { z } from "zod";

import {
  contarCaracteres,
  dataNoIntervalo,
  FORMATOS,
  LEGENDA_MAXIMA,
  LINK_MAXIMO,
  SITUACOES,
  TITULO_MAXIMO,
} from "./regras";
import {
  FRASE_ASSUNTO_INVALIDO,
  FRASE_DIA_INVALIDO,
  FRASE_FORMULARIO_INVALIDO,
  FRASE_HORA_INVALIDA,
  FRASE_LEGENDA_LONGA,
  FRASE_LINK_INVALIDO,
  FRASE_LINK_LONGO,
  FRASE_RESPONSAVEL_INVALIDO,
  FRASE_TITULO_LONGO,
  FRASE_TITULO_VAZIO,
} from "./textos";

const esquemaTitulo = z.string({ error: FRASE_TITULO_VAZIO }).transform((valor, ctx) => {
  const texto = valor.normalize("NFC").replace(/\s+/g, " ").trim();
  if (texto === "") {
    ctx.addIssue({ code: "custom", message: FRASE_TITULO_VAZIO });
    return z.NEVER;
  }
  if (contarCaracteres(texto) > TITULO_MAXIMO) {
    ctx.addIssue({ code: "custom", message: FRASE_TITULO_LONGO });
    return z.NEVER;
  }
  return texto;
});

// A legenda guarda as quebras de linha (com `\n` só) e os espaços do meio; as pontas saem.
const esquemaLegenda = z.string({ error: FRASE_FORMULARIO_INVALIDO }).transform((valor, ctx) => {
  const texto = valor.normalize("NFC").replace(/\r\n?/g, "\n").trim();
  if (contarCaracteres(texto) > LEGENDA_MAXIMA) {
    ctx.addIssue({ code: "custom", message: FRASE_LEGENDA_LONGA });
    return z.NEVER;
  }
  return texto;
});

// O link: só `http`/`https` (nunca `javascript:` nem `data:`: nenhuma tela o usa como href hoje, mas ele já entra seguro
// para isso), com ponto no host. Vazio vira nulo. Guarda o texto normalizado pelo `URL` (sem espaço nem quebra de linha no meio).
const esquemaLink = z
  .string({ error: FRASE_LINK_INVALIDO })
  .nullish()
  .transform((valor, ctx) => {
    const texto = (valor ?? "").trim();
    if (texto === "") return null;
    let endereco: URL;
    try {
      endereco = new URL(texto);
    } catch {
      ctx.addIssue({ code: "custom", message: FRASE_LINK_INVALIDO });
      return z.NEVER;
    }
    if (!["http:", "https:"].includes(endereco.protocol) || !endereco.hostname.includes(".")) {
      ctx.addIssue({ code: "custom", message: FRASE_LINK_INVALIDO });
      return z.NEVER;
    }
    if (endereco.href.length > LINK_MAXIMO) {
      ctx.addIssue({ code: "custom", message: FRASE_LINK_LONGO });
      return z.NEVER;
    }
    return endereco.href;
  });

const FORMATO_DA_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const camposDaPostagem = {
  titulo: esquemaTitulo,
  formato: z.enum(FORMATOS, { error: FRASE_FORMULARIO_INVALIDO }),
  data: z.string({ error: FRASE_DIA_INVALIDO }).refine(dataNoIntervalo, FRASE_DIA_INVALIDO).nullable(),
  hora: z.string({ error: FRASE_HORA_INVALIDA }).regex(FORMATO_DA_HORA, FRASE_HORA_INVALIDA).nullable(),
  assuntoId: z.uuid(FRASE_ASSUNTO_INVALIDO),
  legenda: esquemaLegenda,
  responsavelId: z.uuid(FRASE_RESPONSAVEL_INVALIDO),
  situacao: z.enum(SITUACOES, { error: FRASE_FORMULARIO_INVALIDO }),
  link: esquemaLink,
};

// A hora só existe com dia: sem data (Ideias), ela some — aqui, no servidor, e não só na tela (§3 do briefing).
function semDataSemHora<T extends { data: string | null; hora: string | null }>(dados: T): T {
  return dados.data === null ? { ...dados, hora: null } : dados;
}

export const esquemaCriarPostagem = z
  .object({ ...camposDaPostagem, eventoId: z.uuid(FRASE_FORMULARIO_INVALIDO).nullable() })
  .transform(semDataSemHora);

// Editar leva também a situação que o aparelho tinha na tela (D-08): ver `editarPostagem`.
export const esquemaEditarPostagem = z
  .object({
    id: z.uuid(FRASE_FORMULARIO_INVALIDO),
    ...camposDaPostagem,
    situacaoNaTela: z.enum(SITUACOES, { error: FRASE_FORMULARIO_INVALIDO }),
  })
  .transform(semDataSemHora);

export const esquemaMudarSituacao = z.object({
  id: z.uuid(FRASE_FORMULARIO_INVALIDO),
  de: z.enum(SITUACOES, { error: FRASE_FORMULARIO_INVALIDO }),
  para: z.enum(SITUACOES, { error: FRASE_FORMULARIO_INVALIDO }),
});

export const esquemaIdDaPostagem = z.object({ id: z.uuid(FRASE_FORMULARIO_INVALIDO) });

export type EntradaCriarPostagem = z.input<typeof esquemaCriarPostagem>;
export type EntradaEditarPostagem = z.input<typeof esquemaEditarPostagem>;

// Os campos da folha que recebem foco quando a frase é deles.
export const CAMPOS_COM_ERRO = [
  "titulo",
  "data",
  "hora",
  "assuntoId",
  "legenda",
  "responsavelId",
  "link",
] as const;
export type CampoComErro = (typeof CAMPOS_COM_ERRO)[number];

export function campoDoProblema(caminho: readonly PropertyKey[]): CampoComErro | null {
  const campo = caminho[0];
  return (CAMPOS_COM_ERRO as readonly PropertyKey[]).includes(campo) ? (campo as CampoComErro) : null;
}
