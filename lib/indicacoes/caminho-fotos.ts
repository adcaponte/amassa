// Onde a foto de uma INDICAÇÃO mora — e o único lugar que decide (quick 261215-0og, D-06). Nenhuma rota, ação ou
// script monta esse caminho por conta própria: tudo passa por `caminhoDaFotoDaIndicacao()`.
//
// Mora na subpasta `indicacoes/` do diretório das fotos de orçamento (`diretorioDeFotos()`, de
// `lib/orcamentos/caminho-fotos.ts`) — a "pasta irmã" das do Portfólio (`portfolio/`): em produção,
// `/opt/amassa/dados/fotos-orcamentos/indicacoes` no host, dentro do bind mount que já existe (docker/compose.yml)
// e da cópia RECURSIVA do `scripts/backup.sh` e do `scripts/restaurar.sh`. Por isso esta entrega não mexe no
// servidor, no compose nem no backup. Ao contrário das outras subpastas, o Roteiro 24 (limpeza geral) PRESERVA
// esta: as indicações ficam (configuração da casa). No `npm run dev` e no e2e local,
// `.dados/fotos-orcamentos/indicacoes` dentro do projeto (ignorada pelo git — o repositório é público).
//
// Importa por caminho relativo: o semeador de demonstração (`scripts/semear-demo.ts`, via tsx) também grava aqui.
import path from "node:path";

import { diretorioDeFotos, NOME_DE_ARQUIVO_VALIDO } from "../orcamentos/caminho-fotos";

export const SUBPASTA_DAS_INDICACOES = "indicacoes";

export function diretorioDeFotosDasIndicacoes(): string {
  return path.join(diretorioDeFotos(), SUBPASTA_DAS_INDICACOES);
}

// Recebe o NOME do arquivo (nunca um caminho) e recusa qualquer coisa que não seja um UUID + ".jpg" — a mesma
// expressão do check `indicacoes_foto_formato` (0041) —, o que bloqueia `../`, barras, byte nulo e outra extensão.
// Só então junta com a subpasta.
export function caminhoDaFotoDaIndicacao(arquivo: string): string {
  if (!NOME_DE_ARQUIVO_VALIDO.test(arquivo)) {
    throw new Error(
      `Nome de arquivo de foto inválido: "${arquivo}". Esperado um identificador seguido de ".jpg".`,
    );
  }
  return path.join(diretorioDeFotosDasIndicacoes(), arquivo);
}
