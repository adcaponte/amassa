// Onde a foto de uma COMBINAÇÃO mora — e o único lugar que decide (quick 261211-1tx). Nenhuma rota,
// ação ou script monta esse caminho por conta própria: tudo passa por `caminhoDaFotoDeCombinacao()`.
//
// Mora na subpasta `combinacoes/` do diretório das fotos de orçamento (`diretorioDeFotos()`, de
// `lib/orcamentos/caminho-fotos.ts`): em produção, `/opt/amassa/dados/fotos-orcamentos/combinacoes` no host
// — dentro do bind mount que já existe (docker/compose.yml), e da cópia do `scripts/backup.sh` (Passo 6b,
// `find -type f` e `rclone` recursivos) e do `scripts/restaurar.sh`. Por isso esta entrega não mexe no
// servidor, no compose nem no backup. No `npm run dev` e no e2e local, `.dados/fotos-orcamentos/combinacoes`
// dentro do projeto (ignorada pelo git — o repositório é público).
//
// Mesma exceção deliberada de `lib/orcamentos/caminho-fotos.ts`: lê o ambiente (através dele), porque
// decidir onde a foto mora é o trabalho deste módulo. Importa por caminho relativo: o semeador de
// demonstração (`scripts/semear-demo.ts`, via tsx) também grava aqui.
import path from "node:path";

import { diretorioDeFotos, NOME_DE_ARQUIVO_VALIDO } from "../orcamentos/caminho-fotos";

export const SUBPASTA_DAS_COMBINACOES = "combinacoes";

export function diretorioDeFotosDeCombinacao(): string {
  return path.join(diretorioDeFotos(), SUBPASTA_DAS_COMBINACOES);
}

// Recebe o NOME do arquivo (nunca um caminho) e recusa qualquer coisa que não seja um UUID + ".jpg" — a
// mesma expressão do check `combinacao_fotos_arquivo_formato` (0035) e das fotos de orçamento —, o que
// bloqueia `../`, barras, byte nulo e outra extensão. Só então junta com a subpasta.
export function caminhoDaFotoDeCombinacao(arquivo: string): string {
  if (!NOME_DE_ARQUIVO_VALIDO.test(arquivo)) {
    throw new Error(
      `Nome de arquivo de foto inválido: "${arquivo}". Esperado um identificador seguido de ".jpg".`,
    );
  }
  return path.join(diretorioDeFotosDeCombinacao(), arquivo);
}
