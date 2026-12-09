"use server";

// As ações dos logins avulsos do Início (quick 261209-fxm, 09/12/2026). Toda ação exportada começa por
// `exigirUsuario()` na primeira linha (cobrado por `npm run verificar-acoes`) e valida a entrada com o
// Zod de `./esquemas` — o MESMO que espelha os checks `logins_avulsos_*` da 0032. A tela nunca decide
// autoria nem momentos: quem criou e quem mudou é o usuário da sessão; as datas são do banco.
//
// Nenhuma senha: o esquema só conhece Nome, Site e Login. Login avulso se apaga de verdade (decisão do
// Theo), com confirmação na tela.
//
// Este arquivo só exporta as três ações e tipos (cada função exportada vira endpoint): frases em
// `./textos`, esquemas em `./esquemas`, leituras em `./consultas`.
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { loginsAvulsos } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { codigoDoErroPostgres } from "@/lib/erro/postgres";
import { rotaDeGestao } from "@/lib/rotas/gestao";

import {
  esquemaEditarLoginAvulso,
  esquemaLoginAvulso,
  esquemaRemoverLoginAvulso,
  type CampoDoLogin,
} from "./esquemas";
import { FRASE_FALHA_AO_REMOVER, FRASE_FALHA_AO_SALVAR, FRASE_LOGIN_NAO_EXISTE } from "./textos";

// O envelope — molde de `ResultadoDoFornecedor`: além do `erro` (a primeira frase), o erro de CADA
// campo, para a folha mostrar embaixo do campo.
export type ResultadoDoLogin<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: string; campos?: Partial<Record<CampoDoLogin, string>> };

const CAMPOS_DO_LOGIN: readonly CampoDoLogin[] = ["nome", "site", "login"];

function ehCampoDoLogin(valor: unknown): valor is CampoDoLogin {
  return typeof valor === "string" && (CAMPOS_DO_LOGIN as readonly string[]).includes(valor);
}

type ProblemaDeValidacao = { path: PropertyKey[]; message: string };

// NÃO exportada (uma exportação deste arquivo vira endpoint).
function recusaDeValidacao(problemas: readonly ProblemaDeValidacao[]): {
  ok: false;
  erro: string;
  campos: Partial<Record<CampoDoLogin, string>>;
} {
  const campos: Partial<Record<CampoDoLogin, string>> = {};
  for (const problema of problemas) {
    const campo = problema.path[0];
    if (ehCampoDoLogin(campo) && campos[campo] === undefined) {
      campos[campo] = problema.message;
    }
  }
  return { ok: false, erro: problemas[0]?.message ?? FRASE_FALHA_AO_SALVAR, campos };
}

// Os cartões vivem no Início.
function revalidarInicio() {
  revalidatePath(rotaDeGestao("/"));
}

export async function criarLoginAvulso(entrada: unknown): Promise<ResultadoDoLogin<{ id: string }>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaLoginAvulso.safeParse(entrada);
  if (!resultado.success) {
    return recusaDeValidacao(resultado.error.issues);
  }

  try {
    const [criado] = await db
      .insert(loginsAvulsos)
      .values({ ...resultado.data, criadoPor: usuario.id, atualizadoPor: usuario.id })
      .returning({ id: loginsAvulsos.id });
    revalidarInicio();
    return { ok: true, dados: { id: criado.id } };
  } catch (erro) {
    console.error("Falha ao adicionar o login avulso:", codigoDoErroPostgres(erro), erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

export async function editarLoginAvulso(entrada: unknown): Promise<ResultadoDoLogin<{ id: string }>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaEditarLoginAvulso.safeParse(entrada);
  if (!resultado.success) {
    // Um id que não é uuid só chega por envio forjado: a frase do "não está mais na lista".
    if (resultado.error.issues.some((problema) => problema.path[0] === "id")) {
      return { ok: false, erro: FRASE_LOGIN_NAO_EXISTE };
    }
    return recusaDeValidacao(resultado.error.issues);
  }
  const { id, ...campos } = resultado.data;

  try {
    const atualizados = await db
      .update(loginsAvulsos)
      .set({ ...campos, atualizadoPor: usuario.id })
      .where(eq(loginsAvulsos.id, id))
      .returning({ id: loginsAvulsos.id });
    if (atualizados.length === 0) {
      revalidarInicio();
      return { ok: false, erro: FRASE_LOGIN_NAO_EXISTE };
    }
    revalidarInicio();
    return { ok: true, dados: { id } };
  } catch (erro) {
    console.error("Falha ao editar o login avulso:", codigoDoErroPostgres(erro), erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// Remover é idempotente: se o login já sumiu (outra aba, toque duplo), o estado pedido já vale — `ok`.
export async function removerLoginAvulso(entrada: unknown): Promise<ResultadoDoLogin<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaRemoverLoginAvulso.safeParse(entrada);
  if (!resultado.success) {
    return { ok: false, erro: FRASE_FALHA_AO_REMOVER };
  }
  const { id } = resultado.data;

  try {
    await db.delete(loginsAvulsos).where(eq(loginsAvulsos.id, id)).returning({ id: loginsAvulsos.id });
    revalidarInicio();
    return { ok: true, dados: { id } };
  } catch (erro) {
    console.error("Falha ao remover o login avulso:", codigoDoErroPostgres(erro), erro);
    return { ok: false, erro: FRASE_FALHA_AO_REMOVER };
  }
}
