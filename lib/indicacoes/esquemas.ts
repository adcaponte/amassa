// Validação das ações das INDICAÇÕES no SERVIDOR (CLAUDE.md §Validação; quick 261215-0og, D-10). Do celular
// chegam strings do FormData (o link, os textos, os interruptores "true"/"false", o que fazer com a foto) e ids;
// tudo passa por aqui antes de tocar o banco, e os checks da 0041 são a última linha de defesa.
import { z } from "zod";

import { CUPOM_MAXIMO, NOTA_MAXIMO, TIPO_MAXIMO, TITULO_MAXIMO, URL_MAXIMO } from "./regras";
import {
  FRASE_CUPOM_INVALIDO,
  FRASE_DIRECAO_INVALIDA,
  FRASE_ESCOLHA_A_FOTO,
  FRASE_FORMULARIO_INVALIDO,
  FRASE_FOTO_INVALIDA,
  FRASE_ID_INVALIDO,
  FRASE_LINK_INVALIDO,
  FRASE_LINK_LONGO,
  FRASE_NO_SITE_INVALIDO,
  FRASE_NOME_LONGO,
  FRASE_NOME_VAZIO,
  FRASE_NOTA_LONGA,
  FRASE_TIPO_LONGO,
  FRASE_TIPO_VAZIO,
} from "./textos";

// Conta em pontos de código, como o `char_length()` do Postgres nos checks da 0041.
function contar(texto: string): number {
  return [...texto].length;
}

const esquemaId = z.string({ error: FRASE_ID_INVALIDO }).uuid(FRASE_ID_INVALIDO);

// O link: `https://`, um endereço de verdade com ponto no host (nunca `javascript:` nem `data:` — o `href` da
// etiqueta é este texto), até 2048 caracteres.
const esquemaUrl = z.string({ error: FRASE_LINK_INVALIDO }).transform((valor, ctx) => {
  const texto = valor.trim();
  if (contar(texto) > URL_MAXIMO) {
    ctx.addIssue({ code: "custom", message: FRASE_LINK_LONGO });
    return z.NEVER;
  }
  let endereco: URL;
  try {
    endereco = new URL(texto);
  } catch {
    ctx.addIssue({ code: "custom", message: FRASE_LINK_INVALIDO });
    return z.NEVER;
  }
  if (!texto.toLowerCase().startsWith("https://") || endereco.protocol !== "https:" || !endereco.hostname.includes(".")) {
    ctx.addIssue({ code: "custom", message: FRASE_LINK_INVALIDO });
    return z.NEVER;
  }
  // O check do banco é `like 'https://%'` (sensível a maiúscula): grava o esquema em minúsculas.
  return `https://${texto.slice("https://".length)}`;
});

const esquemaTitulo = z.string({ error: FRASE_NOME_VAZIO }).transform((valor, ctx) => {
  const texto = valor.normalize("NFC").trim();
  if (texto === "") {
    ctx.addIssue({ code: "custom", message: FRASE_NOME_VAZIO });
    return z.NEVER;
  }
  if (contar(texto) > TITULO_MAXIMO) {
    ctx.addIssue({ code: "custom", message: FRASE_NOME_LONGO });
    return z.NEVER;
  }
  return texto;
});

// "Por que a gente indica": opcional; vazio ou só espaço vira `null` (o check do banco recusa cadeia vazia).
const esquemaNota = z
  .string()
  .nullish()
  .transform((valor, ctx) => {
    const texto = (valor ?? "").normalize("NFC").trim();
    if (texto === "") return null;
    if (contar(texto) > NOTA_MAXIMO) {
      ctx.addIssue({ code: "custom", message: FRASE_NOTA_LONGA });
      return z.NEVER;
    }
    return texto;
  });

// O tipo: espaços repetidos viram um. A grafia final (reaproveitar "Cerâmica" para "ceramica") é decidida na ação,
// contra os tipos já usados (`normalizarTipo`).
const esquemaTipo = z.string({ error: FRASE_TIPO_VAZIO }).transform((valor, ctx) => {
  const texto = valor.normalize("NFC").replace(/\s+/g, " ").trim();
  if (texto === "") {
    ctx.addIssue({ code: "custom", message: FRASE_TIPO_VAZIO });
    return z.NEVER;
  }
  if (contar(texto) > TIPO_MAXIMO) {
    ctx.addIssue({ code: "custom", message: FRASE_TIPO_LONGO });
    return z.NEVER;
  }
  return texto;
});

const FORMATO_DO_CUPOM = new RegExp(`^[A-Z0-9_-]{1,${CUPOM_MAXIMO}}$`);

// O cupom: opcional, guardado em MAIÚSCULAS; só letra sem acento, número, hífen e sublinhado.
const esquemaCupom = z
  .string()
  .nullish()
  .transform((valor, ctx) => {
    const texto = (valor ?? "").trim().toUpperCase();
    if (texto === "") return null;
    if (!FORMATO_DO_CUPOM.test(texto)) {
      ctx.addIssue({ code: "custom", message: FRASE_CUPOM_INVALIDO });
      return z.NEVER;
    }
    return texto;
  });

// Um interruptor do FormData: "true" ou "false"; ausente, o padrão.
function interruptor(padrao: boolean) {
  return z
    .enum(["true", "false"], { error: FRASE_FORMULARIO_INVALIDO })
    .nullish()
    .transform((valor) => (valor === null || valor === undefined ? padrao : valor === "true"));
}

// O que fazer com a foto: manter a que está (ou seguir sem), trocar pelo arquivo enviado, ou tirar.
export const ACOES_DA_FOTO = ["manter", "trocar", "tirar"] as const;
export type AcaoDaFoto = (typeof ACOES_DA_FOTO)[number];

const esquemaAcaoDaFoto = z
  .enum(ACOES_DA_FOTO, { error: FRASE_FOTO_INVALIDA })
  .nullish()
  .transform((valor) => valor ?? "manter");

function arquivoEscolhido(valor: unknown): valor is File {
  return typeof File !== "undefined" && valor instanceof File && valor.size > 0;
}

const camposDaIndicacao = {
  url: esquemaUrl,
  titulo: esquemaTitulo,
  nota: esquemaNota,
  tipo: esquemaTipo,
  cupom: esquemaCupom,
  afiliado: interruptor(false),
  fixada: interruptor(false),
  // §5 do briefing: "Mostrar no site" nasce LIGADO.
  mostrarNoSite: interruptor(true),
  foto: esquemaAcaoDaFoto,
  arquivo: z.unknown().optional(),
};

function conferirFoto(dados: { foto: AcaoDaFoto; arquivo?: unknown }, ctx: z.RefinementCtx): void {
  if (dados.foto === "trocar" && !arquivoEscolhido(dados.arquivo)) {
    ctx.addIssue({ code: "custom", message: FRASE_ESCOLHA_A_FOTO, path: ["arquivo"] });
  }
}

// Criar: os campos da folha (D-10). `arquivo` é o File quando `foto = "trocar"`.
export const esquemaDaIndicacao = z.object(camposDaIndicacao).superRefine(conferirFoto);

// Editar: os mesmos campos e o id.
export const esquemaDaEdicao = z.object({ id: esquemaId, ...camposDaIndicacao }).superRefine(conferirFoto);

export const esquemaIdDaIndicacao = z.object({ id: esquemaId });

export const esquemaNoSite = z.object({
  id: esquemaId,
  mostrarNoSite: z.boolean({ error: FRASE_NO_SITE_INVALIDO }),
});

export const esquemaMover = z.object({
  id: esquemaId,
  direcao: z.enum(["subir", "descer"], { error: FRASE_DIRECAO_INVALIDA }),
});

// Lê os campos de um FormData no formato que os esquemas esperam (o que não veio fica `null`).
export function camposDoFormulario(formData: FormData): Record<string, unknown> {
  const campos: Record<string, unknown> = {};
  for (const chave of ["id", "url", "titulo", "nota", "tipo", "cupom", "afiliado", "fixada", "mostrarNoSite", "foto"]) {
    campos[chave] = formData.get(chave);
  }
  campos.arquivo = formData.get("arquivo");
  return campos;
}

export function arquivoDaFoto(valor: unknown): File | null {
  return arquivoEscolhido(valor) ? valor : null;
}
