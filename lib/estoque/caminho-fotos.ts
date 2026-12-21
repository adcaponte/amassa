// Onde a foto de um MATERIAL mora (quick 261221-mri, a aba Esmaltes) — e o único lugar que decide. Nenhuma rota,
// ação ou script monta esse caminho por conta própria: tudo passa por `caminhoDaFotoDoMaterial()`.
//
// Mora na subpasta `esmaltes/` do diretório das fotos de orçamento (`diretorioDeFotos()`): em produção,
// `/opt/amassa/dados/fotos-orcamentos/esmaltes` no host — dentro do bind mount que já existe (docker/compose.yml) e
// da cópia do `scripts/backup.sh` e do `scripts/restaurar.sh` (os dois recursivos). Por isso esta entrega não mexe
// no servidor, no compose nem nos comandos do backup. No `npm run dev` e no e2e local,
// `.dados/fotos-orcamentos/esmaltes` dentro do projeto (ignorada pelo git — o repositório é público).
//
// Importa por caminho relativo: o semeador de demonstração (`scripts/semear-demo.ts`, via tsx) também grava aqui.
import path from "node:path";

import { diretorioDeFotos, NOME_DE_ARQUIVO_VALIDO } from "../orcamentos/caminho-fotos";

export const SUBPASTA_DOS_ESMALTES = "esmaltes";

export function diretorioDeFotosDosMateriais(): string {
  return path.join(diretorioDeFotos(), SUBPASTA_DOS_ESMALTES);
}

// Recebe o NOME do arquivo (nunca um caminho) e recusa qualquer coisa que não seja um UUID + ".jpg" — a mesma
// expressão do check `itens_catalogo_foto_arquivo_formato` (0042) —, o que bloqueia `../`, barras, byte nulo e
// outra extensão. Só então junta com a subpasta.
export function caminhoDaFotoDoMaterial(arquivo: string): string {
  if (!NOME_DE_ARQUIVO_VALIDO.test(arquivo)) {
    throw new Error(
      `Nome de arquivo de foto inválido: "${arquivo}". Esperado um identificador seguido de ".jpg".`,
    );
  }
  return path.join(diretorioDeFotosDosMateriais(), arquivo);
}
