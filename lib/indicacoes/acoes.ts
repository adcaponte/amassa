"use server";

// Ações das INDICAÇÕES (quick 261215-0og): criar, editar, ligar/desligar "Mostrar no site", subir/descer e remover.
// `exigirUsuario()` é a PRIMEIRA instrução de cada uma; toda entrada passa pelo Zod de `./esquemas.ts`; toda
// gravação revalida `/indicacoes` (a página pública é estática com ISR — D-03) e a lista da gestão.
//
// A foto (D-06) usa a pipeline das fotos de orçamento sem cópia (`lib/orcamentos/fotos.ts`: tipo real pelos
// bytes, 15 MB, reorientada, JPEG SEM METADADO) e depois o recorte quadrado (`./foto.ts`). Valida e trata FORA da
// transação; dentro dela grava o arquivo e a linha (se a transação falhar, o arquivo novo é apagado). O arquivo
// ANTIGO (trocar ou tirar a foto, remover a indicação) sai do disco só DEPOIS do commit.

import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";

import { asc, desc, eq, min } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { indicacoes } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { tratarFotoDeOrcamento, validarTipoRealDaFoto } from "@/lib/orcamentos/fotos";

import { caminhoDaFotoDaIndicacao, diretorioDeFotosDasIndicacoes } from "./caminho-fotos";
import {
  arquivoDaFoto,
  camposDoFormulario,
  esquemaDaEdicao,
  esquemaDaIndicacao,
  esquemaIdDaIndicacao,
  esquemaMover,
  esquemaNoSite,
  type AcaoDaFoto,
} from "./esquemas";
import { quadrarFotoDaIndicacao } from "./foto";
import { CAMINHO_DAS_INDICACOES } from "./publico/rotas";
import { moverNaLista, normalizarTipo, tiposParaEscolher } from "./regras";
import {
  FRASE_ESCOLHA_A_FOTO,
  FRASE_FALHA_AO_REMOVER,
  FRASE_FALHA_AO_SALVAR,
  FRASE_FOTO_NAO_PROCESSOU,
  FRASE_NAO_EXISTE,
} from "./textos";
import { hrefDasIndicacoesNaGestao } from "./urls";

export type ResultadoDeAcao<T> = { ok: true; dados: T } | { ok: false; erro: string };

// Uma recusa decidida dentro da transação, com a frase que a tela mostra — nada foi gravado.
class RecusaDasIndicacoes extends Error {
  constructor(readonly frase: string) {
    super(frase);
    this.name = "RecusaDasIndicacoes";
  }
}

function primeiraMensagem(resultado: { error: { issues: { message: string }[] } }): string {
  return resultado.error.issues[0]?.message ?? "Não deu para validar os dados enviados.";
}

function revalidarIndicacoes(): void {
  revalidatePath(CAMINHO_DAS_INDICACOES);
  revalidatePath(hrefDasIndicacoesNaGestao());
}

async function apagarArquivo(arquivo: string): Promise<void> {
  try {
    await fs.unlink(caminhoDaFotoDaIndicacao(arquivo));
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("Falha ao apagar arquivo de foto de indicação do disco:", erro);
    }
  }
}

type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0];

// D-01: a grafia do tipo contra os de partida e os já usados (lidos na transação).
async function tipoNormalizado(tx: Transacao, tipo: string): Promise<string> {
  const usados = await tx.selectDistinct({ tipo: indicacoes.tipo }).from(indicacoes);
  return normalizarTipo(tipo, tiposParaEscolher(usados.map((linha) => linha.tipo)));
}

// A foto nova, pronta para gravar — tipo real e tamanho ANTES de tudo, depois tratada (sem metadado) e quadrada —,
// ou a frase da recusa. Só faz algo com `foto = "trocar"`.
async function prepararFoto(
  acao: AcaoDaFoto,
  arquivo: unknown,
): Promise<{ ok: true; buffer: Buffer | null } | { ok: false; erro: string }> {
  if (acao !== "trocar") return { ok: true, buffer: null };
  const enviado = arquivoDaFoto(arquivo);
  if (!enviado) return { ok: false, erro: FRASE_ESCOLHA_A_FOTO };
  const bytes = Buffer.from(await enviado.arrayBuffer());
  const validacao = await validarTipoRealDaFoto(bytes);
  if (!validacao.ok) return { ok: false, erro: validacao.erro };
  try {
    const tratada = await tratarFotoDeOrcamento(bytes);
    return { ok: true, buffer: await quadrarFotoDaIndicacao(tratada.buffer) };
  } catch (erro) {
    console.error("Falha ao preparar foto de indicação:", erro);
    return { ok: false, erro: FRASE_FOTO_NAO_PROCESSOU };
  }
}

// Grava o arquivo novo (nome gerado pelo servidor — nunca o do celular) e devolve o nome.
async function gravarArquivo(buffer: Buffer): Promise<string> {
  const arquivo = `${randomUUID()}.jpg`;
  await fs.mkdir(diretorioDeFotosDasIndicacoes(), { recursive: true });
  await fs.writeFile(caminhoDaFotoDaIndicacao(arquivo), buffer);
  return arquivo;
}

// Criar uma indicação (folha "Nova indicação"). Campos do FormData: url, titulo, nota, tipo, cupom, afiliado,
// fixada, mostrarNoSite, foto ("manter" | "trocar" | "tirar") e arquivo. Entra no TOPO da lista (D-11).
export async function criarIndicacao(formData: FormData): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaDaIndicacao.safeParse(camposDoFormulario(formData));
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { url, titulo, nota, tipo, cupom, afiliado, fixada, mostrarNoSite, foto, arquivo } = resultado.data;

  const preparada = await prepararFoto(foto, arquivo);
  if (!preparada.ok) return { ok: false, erro: preparada.erro };

  let arquivoGravado: string | null = null;
  try {
    const id = await db.transaction(async (tx) => {
      // Dois cadastros no mesmo instante podem empatar na ordem — o desempate (a mais nova primeiro) resolve, e o
      // primeiro subir/descer renumera a lista inteira.
      const [{ menor }] = await tx.select({ menor: min(indicacoes.ordem) }).from(indicacoes);
      const tipoFinal = await tipoNormalizado(tx, tipo);
      if (preparada.buffer) arquivoGravado = await gravarArquivo(preparada.buffer);
      const [criada] = await tx
        .insert(indicacoes)
        .values({
          url,
          titulo,
          nota,
          tipo: tipoFinal,
          cupom,
          afiliado,
          fixada,
          mostrarNoSite,
          fotoCaminho: arquivoGravado,
          ordem: (menor ?? 1) - 1,
        })
        .returning({ id: indicacoes.id });
      return criada.id;
    });
    revalidarIndicacoes();
    return { ok: true, dados: { id } };
  } catch (erro) {
    if (arquivoGravado) await apagarArquivo(arquivoGravado);
    if (erro instanceof RecusaDasIndicacoes) return { ok: false, erro: erro.frase };
    console.error("Falha ao criar a indicação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// Editar uma indicação (folha "Editar indicação"): os mesmos campos, o id e o que fazer com a foto — "manter",
// "trocar" (com o arquivo) ou "tirar". O arquivo antigo sai do disco só depois do commit.
export async function editarIndicacao(formData: FormData): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaDaEdicao.safeParse(camposDoFormulario(formData));
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { id, url, titulo, nota, tipo, cupom, afiliado, fixada, mostrarNoSite, foto, arquivo } = resultado.data;

  const preparada = await prepararFoto(foto, arquivo);
  if (!preparada.ok) return { ok: false, erro: preparada.erro };

  let arquivoGravado: string | null = null;
  try {
    const arquivoAntigo = await db.transaction(async (tx) => {
      const [atual] = await tx
        .select({ fotoCaminho: indicacoes.fotoCaminho })
        .from(indicacoes)
        .where(eq(indicacoes.id, id))
        .for("update");
      if (!atual) throw new RecusaDasIndicacoes(FRASE_NAO_EXISTE);

      const tipoFinal = await tipoNormalizado(tx, tipo);
      let fotoCaminho = atual.fotoCaminho;
      if (foto === "tirar") fotoCaminho = null;
      if (foto === "trocar" && preparada.buffer) {
        arquivoGravado = await gravarArquivo(preparada.buffer);
        fotoCaminho = arquivoGravado;
      }
      await tx
        .update(indicacoes)
        .set({ url, titulo, nota, tipo: tipoFinal, cupom, afiliado, fixada, mostrarNoSite, fotoCaminho })
        .where(eq(indicacoes.id, id));
      return fotoCaminho !== atual.fotoCaminho ? atual.fotoCaminho : null;
    });
    if (arquivoAntigo) await apagarArquivo(arquivoAntigo);
    revalidarIndicacoes();
    return { ok: true, dados: { id } };
  } catch (erro) {
    if (arquivoGravado) await apagarArquivo(arquivoGravado);
    if (erro instanceof RecusaDasIndicacoes) return { ok: false, erro: erro.frase };
    console.error("Falha ao editar a indicação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// Liga ou desliga "Mostrar no site" (o interruptor da linha e o "Desfazer" dele).
export async function definirIndicacaoNoSite(
  entradaBruta: unknown,
): Promise<ResultadoDeAcao<{ mostrarNoSite: boolean }>> {
  await exigirUsuario();

  const resultado = esquemaNoSite.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { id, mostrarNoSite } = resultado.data;

  try {
    const [linha] = await db
      .update(indicacoes)
      .set({ mostrarNoSite })
      .where(eq(indicacoes.id, id))
      .returning({ mostrarNoSite: indicacoes.mostrarNoSite });
    if (!linha) return { ok: false, erro: FRASE_NAO_EXISTE };
    revalidarIndicacoes();
    return { ok: true, dados: { mostrarNoSite: linha.mostrarNoSite } };
  } catch (erro) {
    console.error("Falha ao ligar ou desligar a indicação no site:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// Subir/descer (D-11): numa transação, com as linhas TRAVADAS (`for update`), troca com a vizinha na lista
// inteira (a ordem da gestão) e renumera 0..n-1 — só regrava as que mudaram. Na ponta, não faz nada.
export async function moverIndicacao(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaMover.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { id, direcao } = resultado.data;

  try {
    await db.transaction(async (tx) => {
      const linhas = await tx
        .select({ id: indicacoes.id, ordem: indicacoes.ordem })
        .from(indicacoes)
        .orderBy(asc(indicacoes.ordem), desc(indicacoes.criadoEm), asc(indicacoes.id))
        .for("update");
      if (!linhas.some((linha) => linha.id === id)) throw new RecusaDasIndicacoes(FRASE_NAO_EXISTE);
      const nova = moverNaLista(
        linhas.map((linha) => linha.id),
        id,
        direcao,
      );
      const ordemAtual = new Map(linhas.map((linha) => [linha.id, linha.ordem]));
      for (const [indice, idDaLinha] of nova.entries()) {
        if (ordemAtual.get(idDaLinha) !== indice) {
          await tx.update(indicacoes).set({ ordem: indice }).where(eq(indicacoes.id, idDaLinha));
        }
      }
    });
    revalidarIndicacoes();
    return { ok: true, dados: { id } };
  } catch (erro) {
    if (erro instanceof RecusaDasIndicacoes) return { ok: false, erro: erro.frase };
    console.error("Falha ao mover a indicação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// Remove uma indicação. A tela confirma antes, dizendo o que se perde (CLAUDE.md), e só chama quando o aviso com
// "Desfazer" termina (D-08). O `on delete cascade` leva os cliques; o arquivo da foto sai depois do commit.
export async function removerIndicacao(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaIdDaIndicacao.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { id } = resultado.data;

  try {
    const [removida] = await db
      .delete(indicacoes)
      .where(eq(indicacoes.id, id))
      .returning({ fotoCaminho: indicacoes.fotoCaminho });
    if (!removida) return { ok: false, erro: FRASE_NAO_EXISTE };
    if (removida.fotoCaminho) await apagarArquivo(removida.fotoCaminho);
    revalidarIndicacoes();
    return { ok: true, dados: { id } };
  } catch (erro) {
    console.error("Falha ao remover a indicação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_REMOVER };
  }
}
