"use server";

// Ações das INDICAÇÕES (quick 261215-0og): criar, editar, ligar/desligar "Mostrar no site", subir/descer e remover.
// `exigirUsuario()` é a PRIMEIRA instrução de cada uma; toda entrada passa pelo Zod de `./esquemas.ts`; toda
// gravação revalida `/indicacoes` (a página pública é estática com ISR — D-03) e a lista da gestão.
//
// A foto (D-06) usa a pipeline das fotos de orçamento sem cópia (`lib/orcamentos/fotos.ts`: tipo real pelos
// bytes, 15 MB, reorientada, JPEG SEM METADADO) e depois o recorte quadrado (`./foto.ts`). Valida e trata FORA da
// transação; dentro dela grava a linha e só depois o arquivo (se o commit falhar, o arquivo é apagado). O arquivo
// ANTIGO sai do disco só depois do commit.

import { min } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { indicacoes } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";

import { camposDoFormulario, esquemaDaIndicacao } from "./esquemas";
import { CAMINHO_DAS_INDICACOES } from "./publico/rotas";
import { normalizarTipo, tiposParaEscolher } from "./regras";
import { FRASE_FALHA_AO_SALVAR, FRASE_FOTO_INVALIDA } from "./textos";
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

type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0];

// D-01: a grafia do tipo contra os de partida e os já usados (lidos na transação).
async function tipoNormalizado(tx: Transacao, tipo: string): Promise<string> {
  const usados = await tx.selectDistinct({ tipo: indicacoes.tipo }).from(indicacoes);
  return normalizarTipo(tipo, tiposParaEscolher(usados.map((linha) => linha.tipo)));
}

// Criar uma indicação (folha "Nova indicação"). Campos do FormData: url, titulo, nota, tipo, cupom, afiliado,
// fixada, mostrarNoSite, foto ("manter" | "trocar" | "tirar") e arquivo. Entra no TOPO da lista (D-11).
export async function criarIndicacao(formData: FormData): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaDaIndicacao.safeParse(camposDoFormulario(formData));
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { url, titulo, nota, tipo, cupom, afiliado, fixada, mostrarNoSite, foto } = resultado.data;
  if (foto !== "manter") return { ok: false, erro: FRASE_FOTO_INVALIDA };

  try {
    const id = await db.transaction(async (tx) => {
      // Dois cadastros no mesmo instante podem empatar na ordem — o desempate (a mais nova primeiro) resolve, e o
      // primeiro subir/descer renumera a lista inteira.
      const [{ menor }] = await tx.select({ menor: min(indicacoes.ordem) }).from(indicacoes);
      const [criada] = await tx
        .insert(indicacoes)
        .values({
          url,
          titulo,
          nota,
          tipo: await tipoNormalizado(tx, tipo),
          cupom,
          afiliado,
          fixada,
          mostrarNoSite,
          ordem: (menor ?? 1) - 1,
        })
        .returning({ id: indicacoes.id });
      return criada.id;
    });
    revalidarIndicacoes();
    return { ok: true, dados: { id } };
  } catch (erro) {
    if (erro instanceof RecusaDasIndicacoes) return { ok: false, erro: erro.frase };
    console.error("Falha ao criar a indicação:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

