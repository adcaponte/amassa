// Onde a foto de um álbum do PORTFÓLIO mora — e o único lugar que decide (quick 261213-2vu). Nenhuma rota,
// ação ou script monta esse caminho por conta própria: tudo passa por `caminhoDaFotoDoPortfolio()`.
//
// Mora na subpasta `portfolio/` do diretório das fotos de orçamento (`diretorioDeFotos()`, de
// `lib/orcamentos/caminho-fotos.ts`), no molde de `lib/combinacoes/caminho-fotos.ts`: em produção,
// `/opt/amassa/dados/fotos-orcamentos/portfolio` no host — dentro do bind mount que já existe
// (docker/compose.yml), da cópia do `scripts/backup.sh` (recursiva) e do esvaziamento do Roteiro 24. Por isso
// esta entrega não mexe no servidor, no compose nem no backup. No `npm run dev` e no e2e local,
// `.dados/fotos-orcamentos/portfolio` dentro do projeto (ignorada pelo git — o repositório é público).
//
// Importa por caminho relativo: o semeador de demonstração (`scripts/semear-demo.ts`, via tsx) também grava aqui.
import path from "node:path";

import { diretorioDeFotos, NOME_DE_ARQUIVO_VALIDO } from "../orcamentos/caminho-fotos";

export const SUBPASTA_DO_PORTFOLIO = "portfolio";

export function diretorioDeFotosDoPortfolio(): string {
  return path.join(diretorioDeFotos(), SUBPASTA_DO_PORTFOLIO);
}

// Recebe o NOME do arquivo (nunca um caminho) e recusa qualquer coisa que não seja um UUID + ".jpg" — a
// mesma expressão do check `portfolio_fotos_arquivo_formato` (0040) —, o que bloqueia `../`, barras, byte
// nulo e outra extensão. Só então junta com a subpasta.
export function caminhoDaFotoDoPortfolio(arquivo: string): string {
  if (!NOME_DE_ARQUIVO_VALIDO.test(arquivo)) {
    throw new Error(
      `Nome de arquivo de foto inválido: "${arquivo}". Esperado um identificador seguido de ".jpg".`,
    );
  }
  return path.join(diretorioDeFotosDoPortfolio(), arquivo);
}
