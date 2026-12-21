"use server";

// As ações da FOTO de um material pela aba Esmaltes (quick 261221-mri). `exigirUsuario()` é a PRIMEIRA instrução de
// cada uma e toda entrada passa pelo Zod de `./esquemas.ts`. O caminho pelas folhas de material (novo e editar) é
// outro: a foto vai no mesmo envio do material (`./acoes.ts`).
//
// A foto é validada e tratada FORA da transação; dentro dela trava a linha, grava o arquivo e a coluna — se algo
// falhar, o arquivo novo é apagado. O arquivo ANTIGO só sai do disco depois do commit.

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { categorias, itensCatalogo } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { codigoDoErroPostgres } from "@/lib/erro/postgres";
import { fotoIdDoCaminho } from "@/lib/indicacoes/regras";
import { rotaDeGestao } from "@/lib/rotas/gestao";

import { categoriaDeMaterialDaChave } from "./categoria-de-material";
import { esquemaDefinirFoto, esquemaTirarFoto } from "./esquemas";
import { apagarFotoDoDisco, gravarFotoNoDisco, prepararFotoDoMaterial } from "./foto-do-material";
import {
  FRASE_FALHA_AO_SALVAR_FOTO,
  FRASE_FALHA_AO_TIRAR_FOTO,
  FRASE_FOTO_SO_DE_ESMALTE,
  FRASE_MATERIAL_NAO_EXISTE_MAIS,
} from "./textos";

export type ResultadoDaFoto = { ok: true; dados: { fotoId: string | null } } | { ok: false; erro: string };

// Uma recusa decidida dentro da transação, com a frase que a tela mostra — nada foi gravado.
class RecusaDaFoto extends Error {
  constructor(readonly frase: string) {
    super(frase);
    this.name = "RecusaDaFoto";
  }
}

// Adiciona ou troca a foto de um esmalte. Campos do FormData: `itemId` e `arquivo`.
export async function definirFotoDoMaterial(formData: FormData): Promise<ResultadoDaFoto> {
  await exigirUsuario();

  const resultado = esquemaDefinirFoto.safeParse({
    itemId: formData.get("itemId"),
    arquivo: formData.get("arquivo"),
  });
  if (!resultado.success) {
    return { ok: false, erro: resultado.error.issues[0]?.message ?? FRASE_FALHA_AO_SALVAR_FOTO };
  }
  const { itemId, arquivo } = resultado.data;

  const preparada = await prepararFotoDoMaterial(arquivo);
  if (!preparada.ok) return { ok: false, erro: preparada.erro };

  let arquivoNovo: string | null = null;
  let arquivoAntigo: string | null;
  try {
    arquivoAntigo = await db.transaction(async (tx) => {
      const [item] = await tx
        .select({
          controlaEstoque: itensCatalogo.controlaEstoque,
          categoriaCompraId: itensCatalogo.categoriaCompraId,
          fotoArquivo: itensCatalogo.fotoArquivo,
        })
        .from(itensCatalogo)
        .where(eq(itensCatalogo.id, itemId))
        .for("update");
      if (!item || !item.controlaEstoque || item.categoriaCompraId === null) {
        throw new RecusaDaFoto(FRASE_MATERIAL_NAO_EXISTE_MAIS);
      }
      // Em separado: `for update` com `leftJoin` é recusado pelo Postgres, e só a linha do item precisa da trava.
      const [categoria] = await tx
        .select({ chave: categorias.chaveDoSistema })
        .from(categorias)
        .where(eq(categorias.id, item.categoriaCompraId));
      if (categoriaDeMaterialDaChave(categoria?.chave) !== "esmalte") {
        throw new RecusaDaFoto(FRASE_FOTO_SO_DE_ESMALTE);
      }

      arquivoNovo = await gravarFotoNoDisco(preparada.buffer);
      await tx.update(itensCatalogo).set({ fotoArquivo: arquivoNovo }).where(eq(itensCatalogo.id, itemId));
      return item.fotoArquivo;
    });
  } catch (erro) {
    if (arquivoNovo) await apagarFotoDoDisco(arquivoNovo);
    if (erro instanceof RecusaDaFoto) return { ok: false, erro: erro.frase };
    console.error(
      `Falha ao salvar a foto do material (SQLSTATE: ${codigoDoErroPostgres(erro) ?? "desconhecido"}):`,
      erro,
    );
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR_FOTO };
  }

  // Fora do `try`: a foto nova já está gravada.
  if (arquivoAntigo) await apagarFotoDoDisco(arquivoAntigo);
  revalidatePath(rotaDeGestao("/estoque"));
  return { ok: true, dados: { fotoId: fotoIdDoCaminho(arquivoNovo) } };
}

// Tira a foto de um material: a coluna vira nula e, depois do commit, o arquivo sai do disco. Material sem foto
// responde ok (tocar duas vezes não é erro). Vale em qualquer categoria: quem saiu de Esmalte guarda a foto, e
// poder tirá-la não depende de voltar.
export async function tirarFotoDoMaterial(entrada: unknown): Promise<ResultadoDaFoto> {
  await exigirUsuario();

  const resultado = esquemaTirarFoto.safeParse(entrada);
  if (!resultado.success) {
    return { ok: false, erro: resultado.error.issues[0]?.message ?? FRASE_FALHA_AO_TIRAR_FOTO };
  }
  const { itemId } = resultado.data;

  let arquivoAntigo: string | null;
  try {
    arquivoAntigo = await db.transaction(async (tx) => {
      const [item] = await tx
        .select({ fotoArquivo: itensCatalogo.fotoArquivo })
        .from(itensCatalogo)
        .where(eq(itensCatalogo.id, itemId))
        .for("update");
      if (!item) throw new RecusaDaFoto(FRASE_MATERIAL_NAO_EXISTE_MAIS);
      if (item.fotoArquivo !== null) {
        await tx.update(itensCatalogo).set({ fotoArquivo: null }).where(eq(itensCatalogo.id, itemId));
      }
      return item.fotoArquivo;
    });
  } catch (erro) {
    if (erro instanceof RecusaDaFoto) return { ok: false, erro: erro.frase };
    console.error(
      `Falha ao tirar a foto do material (SQLSTATE: ${codigoDoErroPostgres(erro) ?? "desconhecido"}):`,
      erro,
    );
    return { ok: false, erro: FRASE_FALHA_AO_TIRAR_FOTO };
  }

  if (arquivoAntigo) await apagarFotoDoDisco(arquivoAntigo);
  revalidatePath(rotaDeGestao("/estoque"));
  return { ok: true, dados: { fotoId: null } };
}
