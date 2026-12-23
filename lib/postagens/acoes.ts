"use server";

// Ações das POSTAGENS (quick 261223-2bh): criar, editar, mudar a situação (o círculo ✓) e apagar. `exigirUsuario()` é
// a PRIMEIRA instrução de cada uma; toda entrada passa pelo Zod de `./esquemas.ts`. Nada aqui escreve na Agenda, e
// nada é publicado no Instagram.
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { assuntosPostagem, eventos, postagens, usuarios } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";

import {
  campoDoProblema,
  esquemaCriarPostagem,
  esquemaEditarPostagem,
  esquemaIdDaPostagem,
  esquemaMudarSituacao,
  type CampoComErro,
} from "./esquemas";
import type { Situacao } from "./regras";
import {
  FRASE_ASSUNTO_INVALIDO,
  FRASE_FALHA_AO_APAGAR,
  FRASE_FALHA_AO_SALVAR,
  FRASE_FORMULARIO_INVALIDO,
  FRASE_MUDOU_EM_OUTRO_APARELHO,
  FRASE_NAO_EXISTE,
  FRASE_RESPONSAVEL_INVALIDO,
} from "./textos";
import { hrefDasPostagens } from "./urls";

type Recusa = { ok: false; erro: string; campo: CampoComErro | null };
export type ResultadoDeAcao<T> = { ok: true; dados: T } | Recusa;

function recusar(erro: string, campo: CampoComErro | null = null): Recusa {
  return { ok: false, erro, campo };
}

function recusarPeloZod(erro: { issues: { message: string; path: PropertyKey[] }[] }): Recusa {
  const [problema] = erro.issues;
  return recusar(problema?.message ?? FRASE_FORMULARIO_INVALIDO, campoDoProblema(problema?.path ?? []));
}

type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0];

// O assunto existe, e quem faz é uma pessoa ativa — ou a que o post já tinha (D-09).
async function conferirEscolhas(
  tx: Transacao,
  dados: { assuntoId: string; responsavelId: string },
  responsavelDeAntes: string | null,
): Promise<Recusa | null> {
  const [assunto] = await tx
    .select({ id: assuntosPostagem.id })
    .from(assuntosPostagem)
    .where(eq(assuntosPostagem.id, dados.assuntoId));
  if (!assunto) return recusar(FRASE_ASSUNTO_INVALIDO, "assuntoId");
  if (dados.responsavelId === responsavelDeAntes) return null;
  const [pessoa] = await tx
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.id, dados.responsavelId), eq(usuarios.ativo, true)));
  return pessoa ? null : recusar(FRASE_RESPONSAVEL_INVALIDO, "responsavelId");
}

// Criar um post (com ou sem data; com `eventoId`, a divulgação de um evento). Se o evento foi apagado da Agenda
// enquanto a pessoa escrevia, o post é salvo sem a ligação — o texto nunca se perde por causa dele.
export async function criarPostagem(entrada: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaCriarPostagem.safeParse(entrada);
  if (!resultado.success) return recusarPeloZod(resultado.error);
  const { eventoId, ...dados } = resultado.data;

  try {
    const resposta = await db.transaction(async (tx): Promise<ResultadoDeAcao<{ id: string }>> => {
      const recusa = await conferirEscolhas(tx, dados, null);
      if (recusa) return recusa;
      const [evento] = eventoId
        ? await tx.select({ id: eventos.id }).from(eventos).where(eq(eventos.id, eventoId)).for("key share")
        : [];
      const [criada] = await tx
        .insert(postagens)
        .values({ ...dados, eventoId: evento?.id ?? null })
        .returning({ id: postagens.id });
      return { ok: true, dados: { id: criada.id } };
    });
    if (resposta.ok) revalidatePath(hrefDasPostagens());
    return resposta;
  } catch (erro) {
    console.error("Falha ao criar a postagem:", erro);
    return recusar(FRASE_FALHA_AO_SALVAR);
  }
}

// Editar um post. O evento que ele divulga não muda por aqui. A situação só é gravada se a pessoa a MUDOU na folha
// (D-08): se o outro celular marcou "Postado" enquanto esta folha estava aberta, corrigir a legenda não desfaz isso.
export async function editarPostagem(entrada: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaEditarPostagem.safeParse(entrada);
  if (!resultado.success) return recusarPeloZod(resultado.error);
  const { id, situacaoNaTela, situacao, ...dados } = resultado.data;

  try {
    const resposta = await db.transaction(async (tx): Promise<ResultadoDeAcao<{ id: string }>> => {
      const [atual] = await tx
        .select({ responsavelId: postagens.responsavelId })
        .from(postagens)
        .where(eq(postagens.id, id))
        .for("update");
      if (!atual) return recusar(FRASE_NAO_EXISTE);
      const recusa = await conferirEscolhas(tx, dados, atual.responsavelId);
      if (recusa) return recusa;
      await tx
        .update(postagens)
        .set(situacao === situacaoNaTela ? dados : { ...dados, situacao })
        .where(eq(postagens.id, id));
      return { ok: true, dados: { id } };
    });
    revalidatePath(hrefDasPostagens());
    return resposta;
  } catch (erro) {
    console.error("Falha ao editar a postagem:", erro);
    return recusar(FRASE_FALHA_AO_SALVAR);
  }
}

// O círculo ✓ e o "Desfazer" dele (D-08). Grava só se o post ainda está na situação que a tela mostrava: com dois
// celulares, o segundo toque não atropela o primeiro em silêncio. Se já está na situação pedida, está feito.
export async function mudarSituacaoDaPostagem(entrada: unknown): Promise<ResultadoDeAcao<{ situacao: Situacao }>> {
  await exigirUsuario();

  const resultado = esquemaMudarSituacao.safeParse(entrada);
  if (!resultado.success) return recusarPeloZod(resultado.error);
  const { id, de, para } = resultado.data;

  try {
    const [mudada] = await db
      .update(postagens)
      .set({ situacao: para })
      .where(and(eq(postagens.id, id), eq(postagens.situacao, de)))
      .returning({ situacao: postagens.situacao });
    revalidatePath(hrefDasPostagens());
    if (mudada) return { ok: true, dados: mudada };
    const [atual] = await db
      .select({ situacao: postagens.situacao })
      .from(postagens)
      .where(eq(postagens.id, id));
    if (!atual) return recusar(FRASE_NAO_EXISTE);
    return atual.situacao === para ? { ok: true, dados: atual } : recusar(FRASE_MUDOU_EM_OUTRO_APARELHO);
  } catch (erro) {
    console.error("Falha ao mudar a situação da postagem:", erro);
    return recusar(FRASE_FALHA_AO_SALVAR);
  }
}

// Apaga um post. A tela confirma antes, dizendo o que se perde (CLAUDE.md), e só chama quando o aviso com "Desfazer"
// termina (D-07). Post que já não existe (o outro celular apagou) é o resultado pedido.
export async function apagarPostagem(entrada: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaIdDaPostagem.safeParse(entrada);
  if (!resultado.success) return recusarPeloZod(resultado.error);
  const { id } = resultado.data;

  try {
    await db.delete(postagens).where(eq(postagens.id, id));
    revalidatePath(hrefDasPostagens());
    return { ok: true, dados: { id } };
  } catch (erro) {
    console.error("Falha ao apagar a postagem:", erro);
    return recusar(FRASE_FALHA_AO_APAGAR);
  }
}
