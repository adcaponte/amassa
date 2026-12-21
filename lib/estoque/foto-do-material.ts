// A foto de um material no SERVIDOR (quick 261221-mri): preparar, gravar e apagar o arquivo. Sem a diretiva de
// ação, de propósito — um arquivo de ações só exporta função assíncrona chamável do navegador, e nada daqui pode
// ser. Quem chama são as ações (`./acoes-foto.ts`, `./acoes.ts`), que já autorizaram.
//
// A ordem que mantém o disco e o banco de acordo (as ações a seguem): prepara a foto FORA da transação → grava o
// arquivo novo → grava a linha; se a linha falhar, apaga o arquivo novo; o arquivo ANTIGO só sai depois do commit.
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";

import { tratarFotoDeOrcamento, validarTipoRealDaFoto } from "@/lib/orcamentos/fotos";

import { caminhoDaFotoDoMaterial, diretorioDeFotosDosMateriais } from "./caminho-fotos";
import { arquivoDeFoto } from "./esquemas";
import { FRASE_ESCOLHA_UMA_FOTO, FRASE_FOTO_NAO_PROCESSOU } from "./textos";

export type FotoPreparada = { ok: true; buffer: Buffer } | { ok: false; erro: string };

// A foto pronta para gravar, ou a frase da recusa — nunca lança. A pipeline é a das fotos de orçamento, sem cópia:
// tipo real pelos bytes, 15 MB, reorientada, até 1600 px, JPEG SEM METADADO. Sem recorte: o círculo é da tela, e
// ampliar mostra a foto inteira.
export async function prepararFotoDoMaterial(arquivo: unknown): Promise<FotoPreparada> {
  const enviado = arquivoDeFoto(arquivo);
  if (!enviado) return { ok: false, erro: FRASE_ESCOLHA_UMA_FOTO };
  try {
    const bytes = Buffer.from(await enviado.arrayBuffer());
    const validacao = await validarTipoRealDaFoto(bytes);
    if (!validacao.ok) return { ok: false, erro: validacao.erro };
    const { buffer } = await tratarFotoDeOrcamento(bytes);
    return { ok: true, buffer };
  } catch (erro) {
    console.error("Falha ao preparar foto de material:", erro);
    return { ok: false, erro: FRASE_FOTO_NAO_PROCESSOU };
  }
}

// Grava o arquivo novo (nome gerado pelo servidor — nunca o do celular) e devolve o nome.
export async function gravarFotoNoDisco(buffer: Buffer): Promise<string> {
  const arquivo = `${randomUUID()}.jpg`;
  await fs.mkdir(diretorioDeFotosDosMateriais(), { recursive: true });
  try {
    await fs.writeFile(caminhoDaFotoDoMaterial(arquivo), buffer);
  } catch (erro) {
    // Disco cheio no meio: o pedaço gravado não fica para trás.
    await apagarFotoDoDisco(arquivo);
    throw erro;
  }
  return arquivo;
}

// Apaga um arquivo. Já não existir não é erro; qualquer outra falha só vai ao log — sobra um arquivo invisível, e
// quem chama já terminou (ou já está desfazendo) o que importava.
export async function apagarFotoDoDisco(arquivo: string): Promise<void> {
  try {
    await fs.unlink(caminhoDaFotoDoMaterial(arquivo));
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("Falha ao apagar arquivo de foto de material do disco:", erro);
    }
  }
}
