"use server";

// Ações das Combinações (quick 261211-1tx, esmaltação — entrega 3): guardar a foto de uma linha do plano
// (que cria a ficha da combinação na primeira vez), a observação da foto, remover, usar como capa e a
// observação geral da ficha. `exigirUsuario()` é a PRIMEIRA instrução de cada uma; toda entrada passa pelo
// Zod de `./esquemas.ts`.
//
// A pipeline do arquivo é a das fotos de orçamento, reaproveitada sem cópia (`lib/orcamentos/fotos.ts`:
// tipo real pelos bytes, 15 MB, 1600 px, JPEG sem metadado) — e na mesma ordem de
// `anexarFotoDeOrcamento`: valida e trata FORA da transação; dentro dela trava, confere, grava a linha e
// só depois o arquivo (se a escrita falhar, a linha volta junto). Remover faz o inverso: a linha sai
// primeiro, o arquivo depois do commit (arquivo já ausente não impede nada).

import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { combinacaoFotos, combinacoes, ordemPecaLinhas, ordemPecas } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { tratarFotoDeOrcamento, validarTipoRealDaFoto } from "@/lib/orcamentos/fotos";
import { FRASE_FALHA_AO_ENVIAR_FOTO } from "@/lib/orcamentos/textos";
import { travarOrdem } from "@/lib/producao/gravacao";
import { rotaDeGestao } from "@/lib/rotas/gestao";

import { caminhoDaFotoDeCombinacao, diretorioDeFotosDeCombinacao } from "./caminho-fotos";
import {
  esquemaAnexarFotoDaLinha,
  esquemaObservacaoDaFoto,
  esquemaObservacoesDaCombinacao,
  esquemaRemoverFotoDeCombinacao,
  esquemaUsarComoCapa,
} from "./esquemas";
import {
  FRASE_COMBINACAO_NAO_EXISTE,
  FRASE_FALHA_AO_SALVAR,
  FRASE_FOTO_NAO_EXISTE,
  FRASE_LINHA_NAO_EXISTE,
  FRASE_LINHA_SEM_COMBINACAO,
  FRASE_ORDEM_CANCELADA,
  FRASE_ORDEM_NAO_EXISTE,
} from "./textos";

export type ResultadoDeAcao<T> = { ok: true; dados: T } | { ok: false; erro: string };

// Uma recusa decidida dentro da transação, com a frase que a tela mostra — nada foi gravado.
class RecusaDasCombinacoes extends Error {
  constructor(readonly frase: string) {
    super(frase);
    this.name = "RecusaDasCombinacoes";
  }
}

function primeiraMensagem(resultado: { error: { issues: { message: string }[] } }): string {
  return resultado.error.issues[0]?.message ?? "Não deu para validar os dados enviados.";
}

function revalidarCombinacao(combinacaoId: string, ordemId: string | null): void {
  revalidatePath(rotaDeGestao("/combinacoes"));
  revalidatePath(rotaDeGestao(`/combinacoes/${combinacaoId}`));
  if (ordemId) revalidatePath(rotaDeGestao(`/producao/${ordemId}`));
}

async function apagarArquivo(arquivo: string): Promise<void> {
  try {
    await fs.unlink(caminhoDaFotoDeCombinacao(arquivo));
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("Falha ao apagar arquivo de foto de combinação do disco:", erro);
    }
  }
}

export type FotoDaLinhaSalva = { id: string; combinacaoId: string };

// Guarda UMA foto de uma linha do plano (o celular manda uma por vez; a folha envia várias em sequência).
// A combinação é lida da LINHA, sob a trava da ordem — nunca do cliente. Primeira foto do par = a ficha
// nasce aqui (`on conflict do nothing` no par único: dois celulares ao mesmo tempo caem na mesma ficha).
export async function anexarFotoDaLinha(formData: FormData): Promise<ResultadoDeAcao<FotoDaLinhaSalva>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaAnexarFotoDaLinha.safeParse({
    ordemId: formData.get("ordemId"),
    linhaId: formData.get("linhaId"),
    observacao: formData.get("observacao"),
  });
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { ordemId, linhaId, observacao } = resultado.data;

  const arquivoEnviado = formData.get("arquivo");
  if (!(arquivoEnviado instanceof File)) {
    return { ok: false, erro: FRASE_FALHA_AO_ENVIAR_FOTO };
  }
  const bytesRecebidos = Buffer.from(await arquivoEnviado.arrayBuffer());

  const validacao = await validarTipoRealDaFoto(bytesRecebidos);
  if (!validacao.ok) {
    return { ok: false, erro: validacao.erro };
  }

  let tratada;
  try {
    tratada = await tratarFotoDeOrcamento(bytesRecebidos);
  } catch (erro) {
    console.error("Falha ao processar foto de combinação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_ENVIAR_FOTO };
  }

  let arquivoGravado: string | null = null;
  try {
    const salva = await db.transaction(async (tx) => {
      const ordem = await travarOrdem(tx, ordemId);
      if (!ordem) throw new RecusaDasCombinacoes(FRASE_ORDEM_NAO_EXISTE);
      if (ordem.status === "cancelada") throw new RecusaDasCombinacoes(FRASE_ORDEM_CANCELADA);

      const [linha] = await tx
        .select({
          id: ordemPecaLinhas.id,
          argilaItemId: ordemPecaLinhas.argilaItemId,
          esmalteItemId: ordemPecaLinhas.esmalteItemId,
          descricao: ordemPecas.descricao,
        })
        .from(ordemPecaLinhas)
        .innerJoin(ordemPecas, eq(ordemPecas.id, ordemPecaLinhas.ordemPecaId))
        .where(and(eq(ordemPecaLinhas.id, linhaId), eq(ordemPecas.ordemId, ordemId)));
      if (!linha) throw new RecusaDasCombinacoes(FRASE_LINHA_NAO_EXISTE);
      if (linha.argilaItemId === null || linha.esmalteItemId === null) {
        throw new RecusaDasCombinacoes(FRASE_LINHA_SEM_COMBINACAO);
      }

      await tx
        .insert(combinacoes)
        .values({ argilaItemId: linha.argilaItemId, esmalteItemId: linha.esmalteItemId })
        .onConflictDoNothing({ target: [combinacoes.argilaItemId, combinacoes.esmalteItemId] });
      const [ficha] = await tx
        .select({ id: combinacoes.id })
        .from(combinacoes)
        .where(
          and(eq(combinacoes.argilaItemId, linha.argilaItemId), eq(combinacoes.esmalteItemId, linha.esmalteItemId)),
        );

      // Nome gerado pelo servidor — nunca o que veio do celular.
      const arquivo = `${randomUUID()}.jpg`;
      const [foto] = await tx
        .insert(combinacaoFotos)
        .values({
          combinacaoId: ficha.id,
          ordemId,
          ordemPecaLinhaId: linha.id,
          descricaoPeca: linha.descricao,
          arquivo,
          bytes: tratada.bytes,
          larguraPx: tratada.larguraPx,
          alturaPx: tratada.alturaPx,
          observacao,
          anexadoPor: usuario.id,
        })
        .returning({ id: combinacaoFotos.id });

      await fs.mkdir(diretorioDeFotosDeCombinacao(), { recursive: true });
      await fs.writeFile(caminhoDaFotoDeCombinacao(arquivo), tratada.buffer);
      arquivoGravado = arquivo;

      return { id: foto.id, combinacaoId: ficha.id };
    });

    revalidarCombinacao(salva.combinacaoId, ordemId);
    return { ok: true, dados: salva };
  } catch (erro) {
    // A transação voltou: se o arquivo chegou a ser gravado (falha no commit), ele não fica órfão.
    if (arquivoGravado) await apagarArquivo(arquivoGravado);
    if (erro instanceof RecusaDasCombinacoes) {
      return { ok: false, erro: erro.frase };
    }
    console.error("Falha ao guardar foto de combinação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_ENVIAR_FOTO };
  }
}

// A observação de uma foto (como saiu da queima, demãos, reagente por cima…). Vazia = sem observação.
export async function definirObservacaoDaFoto(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaObservacaoDaFoto.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { fotoId, observacao } = resultado.data;

  try {
    const [foto] = await db
      .update(combinacaoFotos)
      .set({ observacao })
      .where(eq(combinacaoFotos.id, fotoId))
      .returning({ combinacaoId: combinacaoFotos.combinacaoId, ordemId: combinacaoFotos.ordemId });
    if (!foto) {
      return { ok: false, erro: FRASE_FOTO_NAO_EXISTE };
    }
    revalidarCombinacao(foto.combinacaoId, foto.ordemId);
    return { ok: true, dados: { id: fotoId } };
  } catch (erro) {
    console.error("Falha ao salvar a observação da foto de combinação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// Remove uma foto (a tela confirmou antes, dizendo o que se perde). Se era a capa, a chave estrangeira
// (`on delete set null`) devolve a capa ao padrão — a mais recente. A ficha fica, mesmo sem foto: a
// observação geral não some em silêncio.
export async function removerFotoDeCombinacao(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaRemoverFotoDeCombinacao.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { fotoId } = resultado.data;

  try {
    const [removida] = await db
      .delete(combinacaoFotos)
      .where(eq(combinacaoFotos.id, fotoId))
      .returning({
        arquivo: combinacaoFotos.arquivo,
        combinacaoId: combinacaoFotos.combinacaoId,
        ordemId: combinacaoFotos.ordemId,
      });
    if (!removida) {
      return { ok: false, erro: FRASE_FOTO_NAO_EXISTE };
    }
    await apagarArquivo(removida.arquivo);
    revalidarCombinacao(removida.combinacaoId, removida.ordemId);
    return { ok: true, dados: { id: fotoId } };
  } catch (erro) {
    console.error("Falha ao remover foto de combinação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// "Usar como capa": a foto precisa ser DESTA combinação (conferido na mesma transação, com a foto travada).
export async function usarFotoComoCapa(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaUsarComoCapa.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { combinacaoId, fotoId } = resultado.data;

  try {
    const atualizada = await db.transaction(async (tx) => {
      const [foto] = await tx
        .select({ id: combinacaoFotos.id })
        .from(combinacaoFotos)
        .where(and(eq(combinacaoFotos.id, fotoId), eq(combinacaoFotos.combinacaoId, combinacaoId)))
        .for("key share"); // a foto não sai entre a conferência e o update
      if (!foto) throw new RecusaDasCombinacoes(FRASE_FOTO_NAO_EXISTE);
      const [ficha] = await tx
        .update(combinacoes)
        .set({ capaFotoId: fotoId })
        .where(eq(combinacoes.id, combinacaoId))
        .returning({ id: combinacoes.id });
      if (!ficha) throw new RecusaDasCombinacoes(FRASE_COMBINACAO_NAO_EXISTE);
      return ficha.id;
    });
    revalidarCombinacao(atualizada, null);
    return { ok: true, dados: { id: fotoId } };
  } catch (erro) {
    if (erro instanceof RecusaDasCombinacoes) {
      return { ok: false, erro: erro.frase };
    }
    console.error("Falha ao trocar a capa da combinação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// A observação geral da ficha ("com Laguna R40 por cima fica azulado"). Vazia = sem observação.
export async function salvarObservacoesDaCombinacao(
  entradaBruta: unknown,
): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaObservacoesDaCombinacao.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { combinacaoId, observacoes } = resultado.data;

  try {
    const [ficha] = await db
      .update(combinacoes)
      .set({ observacoes })
      .where(eq(combinacoes.id, combinacaoId))
      .returning({ id: combinacoes.id });
    if (!ficha) {
      return { ok: false, erro: FRASE_COMBINACAO_NAO_EXISTE };
    }
    revalidarCombinacao(ficha.id, null);
    return { ok: true, dados: { id: ficha.id } };
  } catch (erro) {
    console.error("Falha ao salvar as observações da combinação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}
