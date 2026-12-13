"use server";

// Ações do Portfólio (quick 261213-2vu): criar álbum (oficina, aula pela turma, Pinturas e Peças sob demanda),
// enviar foto, ligar/desligar "Mostrar no site", editar o álbum, a legenda e a capa, remover foto e álbum de oficina.
// `exigirUsuario()` é a PRIMEIRA instrução de cada uma; toda entrada passa pelo Zod de `./esquemas.ts`.
//
// A pipeline do arquivo é a das fotos de orçamento e das combinações, reaproveitada sem cópia
// (`lib/orcamentos/fotos.ts`: tipo real pelos bytes, 15 MB, 1600 px, reorientada, JPEG SEM METADADO — o GPS
// nunca vai ao site), na mesma ordem de `anexarFotoDaLinha`: valida e trata FORA da transação; dentro dela
// trava o álbum, grava a linha e só depois o arquivo (se a escrita falhar, a linha volta junto; se o commit
// falhar, o arquivo é apagado). Remover faz o inverso: a linha sai primeiro, o arquivo depois do commit.
//
// Toda ação que muda o que é público revalida o layout de `/previa/portfolio` (`revalidarPortfolio`) — as
// páginas do site são estáticas com ISR (5 min) e passam a refletir a mudança na próxima visita.

import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { eventos, portfolioAlbuns, portfolioFotos, turmas } from "@/db/schema";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { codigoDoErroPostgres } from "@/lib/erro/postgres";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { tratarFotoDeOrcamento, validarTipoRealDaFoto } from "@/lib/orcamentos/fotos";
import { FRASE_FALHA_AO_ENVIAR_FOTO } from "@/lib/orcamentos/textos";

import { caminhoDaFotoDoPortfolio, diretorioDeFotosDoPortfolio } from "./caminho-fotos";
import {
  criarEsquemaEnviarFoto,
  esquemaCriarAlbumDaTurma,
  esquemaCriarAlbumDeOficina,
  esquemaDefinirNoSite,
  esquemaEditarAlbum,
  esquemaFotoDoAlbum,
  esquemaGaleriaFixa,
  esquemaLegendaDaFoto,
  esquemaRemoverAlbum,
} from "./esquemas";
import { PREFIXO_PUBLICO_DO_PORTFOLIO } from "./publico/rotas";
import {
  FRASE_ALBUM_NAO_EXISTE,
  FRASE_EVENTO_JA_TEM_ALBUM,
  FRASE_EVENTO_NAO_SERVE,
  FRASE_FALHA_AO_SALVAR,
  FRASE_FOTO_NAO_EXISTE,
  FRASE_GALERIA_FIXA_NAO_MUDA,
  FRASE_SO_OFICINA_SE_REMOVE,
  FRASE_TURMA_NAO_EXISTE,
} from "./textos";
import { podeRemoverAlbum, ROTULO_DA_SECAO } from "./regras";
import { hrefDoAlbum, hrefDoPortfolio } from "./urls";

export type ResultadoDeAcao<T> = { ok: true; dados: T } | { ok: false; erro: string };

// Uma recusa decidida dentro da transação, com a frase que a tela mostra — nada foi gravado.
class RecusaDoPortfolio extends Error {
  constructor(readonly frase: string) {
    super(frase);
    this.name = "RecusaDoPortfolio";
  }
}

function primeiraMensagem(resultado: { error: { issues: { message: string }[] } }): string {
  return resultado.error.issues[0]?.message ?? "Não deu para validar os dados enviados.";
}

// O Drizzle embrulha o erro do `pg`: o nome da restrição mora em `cause.constraint`.
function restricaoDoErro(erro: unknown): string | undefined {
  const direto = (erro as { constraint?: unknown } | null)?.constraint;
  if (typeof direto === "string") return direto;
  const causa = (erro as { cause?: { constraint?: unknown } } | null)?.cause?.constraint;
  return typeof causa === "string" ? causa : undefined;
}

function ehEventoJaUsado(erro: unknown): boolean {
  return codigoDoErroPostgres(erro) === "23505" && restricaoDoErro(erro) === "portfolio_albuns_evento_uk";
}

function revalidarPortfolio(albumId?: string): void {
  revalidatePath(hrefDoPortfolio());
  if (albumId) revalidatePath(hrefDoAlbum(albumId));
  revalidatePath(PREFIXO_PUBLICO_DO_PORTFOLIO, "layout");
}

async function apagarArquivo(arquivo: string): Promise<void> {
  try {
    await fs.unlink(caminhoDaFotoDoPortfolio(arquivo));
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("Falha ao apagar arquivo de foto do portfólio do disco:", erro);
    }
  }
}

type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0];

// O evento escolhido para um álbum de oficina precisa existir, ser oficina avulsa e não estar cancelado
// (D-03). Conferido na transação; a única `portfolio_albuns_evento_uk` garante um álbum por evento.
async function conferirEventoDaOficina(tx: Transacao, eventoId: string): Promise<void> {
  const [evento] = await tx
    .select({ tipo: eventos.tipo, canceladoEm: eventos.canceladoEm })
    .from(eventos)
    .where(eq(eventos.id, eventoId))
    .for("key share");
  if (!evento || evento.tipo !== "avulsa" || evento.canceladoEm !== null) {
    throw new RecusaDoPortfolio(FRASE_EVENTO_NAO_SERVE);
  }
}

// D-03: o álbum de oficina — título; data e evento da Agenda opcionais. Nasce com "Mostrar no site"
// DESLIGADO (o padrão do banco, D-04).
export async function criarAlbumDeOficina(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaCriarAlbumDeOficina.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { titulo, data, eventoId } = resultado.data;

  try {
    const id = await db.transaction(async (tx) => {
      if (eventoId) await conferirEventoDaOficina(tx, eventoId);
      const [album] = await tx
        .insert(portfolioAlbuns)
        .values({ tipo: "oficina", titulo, data, eventoId, criadoPor: usuario.id })
        .returning({ id: portfolioAlbuns.id });
      return album.id;
    });
    revalidarPortfolio(id);
    return { ok: true, dados: { id } };
  } catch (erro) {
    if (erro instanceof RecusaDoPortfolio) return { ok: false, erro: erro.frase };
    if (ehEventoJaUsado(erro)) return { ok: false, erro: FRASE_EVENTO_JA_TEM_ALBUM };
    console.error("Falha ao criar o álbum de oficina:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

export type FotoDoPortfolioSalva = { id: string; albumId: string };

// D-06: guarda UMA foto num álbum (o celular manda uma por vez; a tela envia várias em sequência). Campos:
// albumId, dataDaFoto (opcional — padrão hoje no ateliê), legenda (opcional) e o arquivo.
export async function enviarFotoDoPortfolio(formData: FormData): Promise<ResultadoDeAcao<FotoDoPortfolioSalva>> {
  const usuario = await exigirUsuario();

  const resultado = criarEsquemaEnviarFoto(hojeEmBrasilia(new Date())).safeParse({
    albumId: formData.get("albumId"),
    dataDaFoto: formData.get("dataDaFoto"),
    legenda: formData.get("legenda"),
  });
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { albumId, dataDaFoto, legenda } = resultado.data;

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
    console.error("Falha ao processar foto do portfólio:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_ENVIAR_FOTO };
  }

  let arquivoGravado: string | null = null;
  try {
    const salva = await db.transaction(async (tx) => {
      // O álbum travado: não some (remoção da oficina) entre a conferência e o insert.
      const [album] = await tx
        .select({ id: portfolioAlbuns.id })
        .from(portfolioAlbuns)
        .where(eq(portfolioAlbuns.id, albumId))
        .for("update");
      if (!album) throw new RecusaDoPortfolio(FRASE_ALBUM_NAO_EXISTE);

      // Nome gerado pelo servidor — nunca o que veio do celular.
      const arquivo = `${randomUUID()}.jpg`;
      const [foto] = await tx
        .insert(portfolioFotos)
        .values({
          albumId,
          arquivo,
          bytes: tratada.bytes,
          larguraPx: tratada.larguraPx,
          alturaPx: tratada.alturaPx,
          legenda,
          dataDaFoto,
          anexadoPor: usuario.id,
        })
        .returning({ id: portfolioFotos.id });

      await fs.mkdir(diretorioDeFotosDoPortfolio(), { recursive: true });
      await fs.writeFile(caminhoDaFotoDoPortfolio(arquivo), tratada.buffer);
      arquivoGravado = arquivo;

      return { id: foto.id, albumId };
    });

    revalidarPortfolio(salva.albumId);
    return { ok: true, dados: salva };
  } catch (erro) {
    // A transação voltou: se o arquivo chegou a ser gravado (falha no commit), ele não fica órfão.
    if (arquivoGravado) await apagarArquivo(arquivoGravado);
    if (erro instanceof RecusaDoPortfolio) return { ok: false, erro: erro.frase };
    console.error("Falha ao guardar foto do portfólio:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_ENVIAR_FOTO };
  }
}

// D-04: liga ou desliga "Mostrar no site". Ligado e vazio não aparece (D-11) — a regra mora na leitura.
export async function definirAlbumNoSite(entradaBruta: unknown): Promise<ResultadoDeAcao<{ noSite: boolean }>> {
  await exigirUsuario();

  const resultado = esquemaDefinirNoSite.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { albumId, noSite } = resultado.data;

  try {
    const [album] = await db
      .update(portfolioAlbuns)
      .set({ noSite })
      .where(eq(portfolioAlbuns.id, albumId))
      .returning({ noSite: portfolioAlbuns.noSite });
    if (!album) return { ok: false, erro: FRASE_ALBUM_NAO_EXISTE };
    revalidarPortfolio(albumId);
    return { ok: true, dados: { noSite: album.noSite } };
  } catch (erro) {
    console.error("Falha ao ligar ou desligar o álbum no site:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// D-03: o álbum de uma turma — um por turma (única `portfolio_albuns_turma_uk`), título = nome da turma.
// `on conflict do nothing` e depois a leitura pela turma: dois toques ao mesmo tempo caem no mesmo álbum.
export async function criarAlbumDaTurma(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaCriarAlbumDaTurma.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { turmaId } = resultado.data;

  try {
    const id = await db.transaction(async (tx) => {
      const [turma] = await tx
        .select({ nome: turmas.nome })
        .from(turmas)
        .where(eq(turmas.id, turmaId))
        .for("key share");
      if (!turma) throw new RecusaDoPortfolio(FRASE_TURMA_NAO_EXISTE);
      await tx
        .insert(portfolioAlbuns)
        .values({ tipo: "aula", titulo: turma.nome.trim(), turmaId, criadoPor: usuario.id })
        .onConflictDoNothing({ target: portfolioAlbuns.turmaId });
      const [album] = await tx
        .select({ id: portfolioAlbuns.id })
        .from(portfolioAlbuns)
        .where(eq(portfolioAlbuns.turmaId, turmaId));
      return album.id;
    });
    revalidarPortfolio(id);
    return { ok: true, dados: { id } };
  } catch (erro) {
    if (erro instanceof RecusaDoPortfolio) return { ok: false, erro: erro.frase };
    console.error("Falha ao criar o álbum da turma:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// D-03: Pinturas e Peças — um álbum cada, criado na primeira vez que se abre (índice único parcial
// `portfolio_albuns_galeria_fixa_uk`; `on conflict do nothing` e a leitura pelo tipo).
export async function abrirGaleriaFixa(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  const usuario = await exigirUsuario();

  const resultado = esquemaGaleriaFixa.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { tipo } = resultado.data;

  try {
    const id = await db.transaction(async (tx) => {
      await tx
        .insert(portfolioAlbuns)
        .values({ tipo, titulo: ROTULO_DA_SECAO[tipo], criadoPor: usuario.id })
        .onConflictDoNothing();
      const [album] = await tx
        .select({ id: portfolioAlbuns.id })
        .from(portfolioAlbuns)
        .where(eq(portfolioAlbuns.tipo, tipo));
      return album.id;
    });
    revalidatePath(hrefDoPortfolio());
    return { ok: true, dados: { id } };
  } catch (erro) {
    console.error("Falha ao abrir a galeria fixa do portfólio:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// Editar o álbum: título para oficina e aula; data e evento só para oficina (o evento com as conferências do
// D-03). Pinturas e Peças não mudam de título.
export async function editarAlbum(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaEditarAlbum.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { albumId, titulo, data, eventoId } = resultado.data;

  try {
    await db.transaction(async (tx) => {
      const [album] = await tx
        .select({ tipo: portfolioAlbuns.tipo, eventoId: portfolioAlbuns.eventoId })
        .from(portfolioAlbuns)
        .where(eq(portfolioAlbuns.id, albumId))
        .for("update");
      if (!album) throw new RecusaDoPortfolio(FRASE_ALBUM_NAO_EXISTE);
      if (album.tipo === "pinturas" || album.tipo === "pecas") {
        throw new RecusaDoPortfolio(FRASE_GALERIA_FIXA_NAO_MUDA);
      }
      if (album.tipo === "oficina") {
        if (eventoId && eventoId !== album.eventoId) await conferirEventoDaOficina(tx, eventoId);
        await tx.update(portfolioAlbuns).set({ titulo, data, eventoId }).where(eq(portfolioAlbuns.id, albumId));
      } else {
        await tx.update(portfolioAlbuns).set({ titulo }).where(eq(portfolioAlbuns.id, albumId));
      }
    });
    revalidarPortfolio(albumId);
    return { ok: true, dados: { id: albumId } };
  } catch (erro) {
    if (erro instanceof RecusaDoPortfolio) return { ok: false, erro: erro.frase };
    if (ehEventoJaUsado(erro)) return { ok: false, erro: FRASE_EVENTO_JA_TEM_ALBUM };
    console.error("Falha ao editar o álbum do portfólio:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// D-06: a legenda de uma foto já enviada. Vazia = sem legenda.
export async function editarLegendaDaFoto(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaLegendaDaFoto.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { fotoId, legenda } = resultado.data;

  try {
    const [foto] = await db
      .update(portfolioFotos)
      .set({ legenda })
      .where(eq(portfolioFotos.id, fotoId))
      .returning({ albumId: portfolioFotos.albumId });
    if (!foto) return { ok: false, erro: FRASE_FOTO_NAO_EXISTE };
    revalidarPortfolio(foto.albumId);
    return { ok: true, dados: { id: fotoId } };
  } catch (erro) {
    console.error("Falha ao salvar a legenda da foto do portfólio:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// D-05: "Usar como capa" — no molde de `usarFotoComoCapa` das combinações: a foto, TRAVADA na transação,
// define o álbum (nunca o cliente).
export async function usarFotoComoCapaDoAlbum(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaFotoDoAlbum.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { fotoId } = resultado.data;

  try {
    const albumId = await db.transaction(async (tx) => {
      const [foto] = await tx
        .select({ albumId: portfolioFotos.albumId })
        .from(portfolioFotos)
        .where(eq(portfolioFotos.id, fotoId))
        .for("key share"); // a foto não sai entre a conferência e o update
      if (!foto) throw new RecusaDoPortfolio(FRASE_FOTO_NAO_EXISTE);
      const [album] = await tx
        .update(portfolioAlbuns)
        .set({ capaFotoId: fotoId })
        .where(eq(portfolioAlbuns.id, foto.albumId))
        .returning({ id: portfolioAlbuns.id });
      if (!album) throw new RecusaDoPortfolio(FRASE_ALBUM_NAO_EXISTE);
      return album.id;
    });
    revalidarPortfolio(albumId);
    return { ok: true, dados: { id: fotoId } };
  } catch (erro) {
    if (erro instanceof RecusaDoPortfolio) return { ok: false, erro: erro.frase };
    console.error("Falha ao trocar a capa do álbum do portfólio:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// D-06: remove uma foto (a tela confirmou antes, dizendo o que se perde). Se era a capa, a chave estrangeira
// (`on delete set null`) devolve a capa ao padrão — a mais recente. A linha sai primeiro; o arquivo depois.
export async function removerFotoDoPortfolio(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaFotoDoAlbum.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { fotoId } = resultado.data;

  try {
    const [removida] = await db
      .delete(portfolioFotos)
      .where(eq(portfolioFotos.id, fotoId))
      .returning({ arquivo: portfolioFotos.arquivo, albumId: portfolioFotos.albumId });
    if (!removida) return { ok: false, erro: FRASE_FOTO_NAO_EXISTE };
    await apagarArquivo(removida.arquivo);
    revalidarPortfolio(removida.albumId);
    return { ok: true, dados: { id: fotoId } };
  } catch (erro) {
    console.error("Falha ao remover foto do portfólio:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}

// D-03: remove um álbum de OFICINA e as fotos dele (a tela confirmou, dizendo quantas fotos saem). Numa
// transação com o álbum travado: zera a capa, apaga as fotos e o álbum; depois do commit, os arquivos.
export async function removerAlbumDeOficina(entradaBruta: unknown): Promise<ResultadoDeAcao<{ id: string }>> {
  await exigirUsuario();

  const resultado = esquemaRemoverAlbum.safeParse(entradaBruta);
  if (!resultado.success) {
    return { ok: false, erro: primeiraMensagem(resultado) };
  }
  const { albumId } = resultado.data;

  try {
    const arquivos = await db.transaction(async (tx) => {
      const [album] = await tx
        .select({ tipo: portfolioAlbuns.tipo })
        .from(portfolioAlbuns)
        .where(eq(portfolioAlbuns.id, albumId))
        .for("update");
      if (!album) throw new RecusaDoPortfolio(FRASE_ALBUM_NAO_EXISTE);
      if (!podeRemoverAlbum(album.tipo)) throw new RecusaDoPortfolio(FRASE_SO_OFICINA_SE_REMOVE);
      await tx.update(portfolioAlbuns).set({ capaFotoId: null }).where(eq(portfolioAlbuns.id, albumId));
      const fotos = await tx
        .delete(portfolioFotos)
        .where(eq(portfolioFotos.albumId, albumId))
        .returning({ arquivo: portfolioFotos.arquivo });
      await tx
        .delete(portfolioAlbuns)
        .where(and(eq(portfolioAlbuns.id, albumId), eq(portfolioAlbuns.tipo, "oficina")));
      return fotos.map((foto) => foto.arquivo);
    });
    for (const arquivo of arquivos) await apagarArquivo(arquivo);
    revalidatePath(hrefDoPortfolio());
    revalidatePath(PREFIXO_PUBLICO_DO_PORTFOLIO, "layout");
    return { ok: true, dados: { id: albumId } };
  } catch (erro) {
    if (erro instanceof RecusaDoPortfolio) return { ok: false, erro: erro.frase };
    console.error("Falha ao remover o álbum de oficina:", erro);
    return { ok: false, erro: FRASE_FALHA_AO_SALVAR };
  }
}
