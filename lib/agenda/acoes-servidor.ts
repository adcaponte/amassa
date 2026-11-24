// Auxiliar de servidor das ações da Agenda, usado por mais de um arquivo de ações (D-24/P10, plano
// 06.5-27). SEM diretiva — exportado daqui não vira endpoint — e importado SÓ pelos arquivos
// "use server" (`acoes-datas.ts`, `acoes-turmas.ts`, `acoes-uso-livre.ts`, `acoes-cobranca.ts`);
// o índice `acoes.ts` nunca o reexporta (`next/cache` não tem lugar no pacote do cliente).

import { revalidatePath } from "next/cache";

import { rotaDeGestao } from "@/lib/rotas/gestao";

// As telas que mostram a Agenda. NÃO exportado (uma exportação deste arquivo vira endpoint): os
// planos seguintes o ampliam — o Início (`rotaDeGestao("/")`) e o site (`"/"`) quando o que é
// público muda. (06.5-27: o "NÃO exportado" valia para o antigo `acoes.ts`, com "use server"; aqui,
// sem diretiva, a exportação não vira endpoint.)
//
// Quick 261123-w5l (23/11/2026): a rota pública revalidada passou de a raiz para `/previa`. Desde essa
// data a raiz é a tela em construção — `force-static` sem dado nenhum, não lê a agenda — e o site
// completo, com o calendário público, mora em `/previa`. Revalidar a raiz não serviria para nada. Ao
// voltar o site completo para a raiz, a rota daqui volta a ser a raiz.
export function revalidarTelasDaAgenda({ publico }: { publico: boolean }): void {
  revalidatePath(rotaDeGestao("/agenda"));
  if (publico) {
    revalidatePath(rotaDeGestao("/"));
    revalidatePath("/previa");
  }
}
