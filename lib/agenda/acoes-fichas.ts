"use server";

// Ações das fichas de evento (quick 261211-fa2, entrega 1 de 4): salvar (criar ou atualizar), arquivar,
// desarquivar e apagar. Toda ação começa por `exigirUsuario()` (T-fa2-01) e valida com Zod no servidor
// (T-fa2-02). D-02: este arquivo só ESCREVE nas três tabelas da 0037 — `itens_catalogo` é só LIDO, para
// conferir que cada material existe e controla estoque; nada vai ao Estoque nem ao Financeiro (T-fa2-03).

import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { fichaEventoCustos, fichaEventoMateriais, fichasEvento, itensCatalogo } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { codigoDoErroPostgres } from "@/lib/erro/postgres";
import { rotaDeGestao } from "@/lib/rotas/gestao";

import type { ResultadoDeAcao, ResultadoDoLancamento } from "./acoes-comum";
import { errosDaFichaPorCampo, esquemaIdDaFichaEvento, esquemaSalvarFichaEvento } from "./esquemas-fichas";
import {
  FRASE_FALHA_AO_APAGAR_FICHA,
  FRASE_FALHA_AO_ARQUIVAR,
  FRASE_FALHA_AO_DESARQUIVAR,
  FRASE_FALHA_AO_SALVAR_FICHA,
  FRASE_FICHA_JA_USADA,
  FRASE_FICHA_NAO_EXISTE,
  FRASE_MATERIAL_FORA_DO_ESTOQUE,
} from "./textos-fichas";

// Uma recusa com frase pronta, lançada de dentro da transação para desfazê-la.
class RecusaDaFicha extends Error {}

// A ficha não aparece no site: só a Agenda (a aba Fichas) e a página da própria ficha.
function revalidarFichas(id?: string): void {
  revalidatePath(rotaDeGestao("/agenda"));
  if (id) {
    revalidatePath(rotaDeGestao(`/agenda/fichas/${id}`));
  }
}

// "Salvar ficha": sem id cria; com id trava a ficha (`for update`), atualiza o cabeçalho e substitui as
// linhas (material e outros custos) pelas do formulário, na ordem da tela. Tudo numa transação.
export async function salvarFichaEvento(entrada: unknown): Promise<ResultadoDoLancamento<{ id: string }>> {
  const usuario = await exigirUsuario();
  const validado = esquemaSalvarFichaEvento.safeParse(entrada);
  if (!validado.success) {
    const campos = errosDaFichaPorCampo(validado.error.issues);
    return { ok: false, erro: validado.error.issues[0]?.message ?? FRASE_FALHA_AO_SALVAR_FICHA, campos };
  }
  const dados = validado.data;

  try {
    const id = await db.transaction(async (tx) => {
      // Cada material existe e controla estoque (o seletor só mostra esses; a URL forjada não passa).
      const itemIds = [...new Set(dados.materiais.map((linha) => linha.itemId))];
      if (itemIds.length > 0) {
        const existentes = await tx
          .select({ id: itensCatalogo.id })
          .from(itensCatalogo)
          .where(and(inArray(itensCatalogo.id, itemIds), eq(itensCatalogo.controlaEstoque, true)));
        if (existentes.length !== itemIds.length) {
          throw new RecusaDaFicha(FRASE_MATERIAL_FORA_DO_ESTOQUE);
        }
      }

      const cabecalho = {
        nome: dados.nome,
        tipo: dados.tipo,
        vagas: dados.vagas,
        observacao: dados.observacao,
        modeloPreco: dados.preco.modelo,
        precoPessoaCentavos: dados.preco.modelo === "por_pessoa" ? dados.preco.precoPessoaCentavos : null,
        minimoPessoas: dados.preco.modelo === "por_pessoa" ? dados.preco.minimoPessoas : null,
        pacoteCentavos: dados.preco.modelo === "pacote" ? dados.preco.pacoteCentavos : null,
        pacoteAtePessoas: dados.preco.modelo === "pacote" ? dados.preco.pacoteAtePessoas : null,
        extraPessoaCentavos: dados.preco.modelo === "pacote" ? dados.preco.extraPessoaCentavos : null,
        meioEstimado: dados.meioEstimado,
      };

      let fichaId: string;
      if (dados.id === undefined) {
        const [criada] = await tx
          .insert(fichasEvento)
          .values({ ...cabecalho, criadoPor: usuario.id })
          .returning({ id: fichasEvento.id });
        fichaId = criada.id;
      } else {
        const [travada] = await tx
          .select({ id: fichasEvento.id })
          .from(fichasEvento)
          .where(eq(fichasEvento.id, dados.id))
          .for("update");
        if (!travada) {
          throw new RecusaDaFicha(FRASE_FICHA_NAO_EXISTE);
        }
        fichaId = travada.id;
        await tx.update(fichasEvento).set(cabecalho).where(eq(fichasEvento.id, fichaId));
        await tx.delete(fichaEventoMateriais).where(eq(fichaEventoMateriais.fichaEventoId, fichaId));
        await tx.delete(fichaEventoCustos).where(eq(fichaEventoCustos.fichaEventoId, fichaId));
      }

      if (dados.materiais.length > 0) {
        await tx.insert(fichaEventoMateriais).values(
          dados.materiais.map((linha, posicao) => ({
            fichaEventoId: fichaId,
            itemId: linha.itemId,
            quantidadeMilesimos: linha.quantidadeMilesimos,
            duravel: linha.duravel,
            usos: linha.duravel ? linha.usos : null,
            posicao,
          })),
        );
      }
      if (dados.custos.length > 0) {
        await tx.insert(fichaEventoCustos).values(
          dados.custos.map((custo, posicao) => ({
            fichaEventoId: fichaId,
            descricao: custo.descricao,
            valorCentavos: custo.valorCentavos,
            base: custo.base,
            posicao,
          })),
        );
      }
      return fichaId;
    });
    revalidarFichas(id);
    return { ok: true, dados: { id } };
  } catch (erro) {
    if (erro instanceof RecusaDaFicha) {
      return { ok: false, erro: erro.message };
    }
    console.error("Falha ao salvar a ficha de evento:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR_FICHA };
  }
}

// "Arquivar ficha": sai da lista principal e vai para "Arquivadas". Arquivar de novo não muda a data.
export async function arquivarFichaEvento(entrada: unknown): Promise<ResultadoDeAcao<null>> {
  await exigirUsuario();
  const validado = esquemaIdDaFichaEvento.safeParse(entrada);
  if (!validado.success) {
    return { ok: false, erro: FRASE_FICHA_NAO_EXISTE };
  }
  try {
    const [existe] = await db.select({ id: fichasEvento.id }).from(fichasEvento).where(eq(fichasEvento.id, validado.data.id));
    if (!existe) {
      return { ok: false, erro: FRASE_FICHA_NAO_EXISTE };
    }
    await db
      .update(fichasEvento)
      .set({ arquivadaEm: new Date() })
      .where(and(eq(fichasEvento.id, validado.data.id), isNull(fichasEvento.arquivadaEm)));
    revalidarFichas(validado.data.id);
    return { ok: true, dados: null };
  } catch (erro) {
    console.error("Falha ao arquivar a ficha de evento:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_ARQUIVAR };
  }
}

// "Desarquivar": volta à lista principal.
export async function desarquivarFichaEvento(entrada: unknown): Promise<ResultadoDeAcao<null>> {
  await exigirUsuario();
  const validado = esquemaIdDaFichaEvento.safeParse(entrada);
  if (!validado.success) {
    return { ok: false, erro: FRASE_FICHA_NAO_EXISTE };
  }
  try {
    const [existe] = await db.select({ id: fichasEvento.id }).from(fichasEvento).where(eq(fichasEvento.id, validado.data.id));
    if (!existe) {
      return { ok: false, erro: FRASE_FICHA_NAO_EXISTE };
    }
    await db
      .update(fichasEvento)
      .set({ arquivadaEm: null })
      .where(and(eq(fichasEvento.id, validado.data.id), isNotNull(fichasEvento.arquivadaEm)));
    revalidarFichas(validado.data.id);
    return { ok: true, dados: null };
  } catch (erro) {
    console.error("Falha ao desarquivar a ficha de evento:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_DESARQUIVAR };
  }
}

// "Apagar ficha" (depois da confirmação que diz o que some): a cascata leva o material e os outros custos.
// Quando a entrega 2 puser o evento apontando para a ficha (sem `on delete`), apagar uma ficha usada dá
// 23503 — e a frase pede para arquivar. O SQLSTATE do Drizzle mora em `erro.cause.code`.
export async function apagarFichaEvento(entrada: unknown): Promise<ResultadoDeAcao<null>> {
  await exigirUsuario();
  const validado = esquemaIdDaFichaEvento.safeParse(entrada);
  if (!validado.success) {
    return { ok: false, erro: FRASE_FICHA_NAO_EXISTE };
  }
  try {
    const apagadas = await db
      .delete(fichasEvento)
      .where(eq(fichasEvento.id, validado.data.id))
      .returning({ id: fichasEvento.id });
    if (apagadas.length === 0) {
      return { ok: false, erro: FRASE_FICHA_NAO_EXISTE };
    }
    revalidarFichas();
    return { ok: true, dados: null };
  } catch (erro) {
    if (codigoDoErroPostgres(erro) === "23503") {
      return { ok: false, erro: FRASE_FICHA_JA_USADA };
    }
    console.error("Falha ao apagar a ficha de evento:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_APAGAR_FICHA };
  }
}
