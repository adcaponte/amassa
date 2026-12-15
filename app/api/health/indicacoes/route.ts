import { NextResponse } from "next/server";

import { db } from "@/db";
import { indicacaoCliques, indicacoes } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO = "as tabelas das indicações não estão no banco — a migração 0041 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher` de
// `middleware.ts` não alcança `/api`. Molde `/api/health/portfolio` (quick 261215-0og, 15/12/2026). Existe para
// duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200 só se
//    `indicacoes` e `indicacao_cliques` existem com as colunas que a gestão, a página `/indicacoes` e o contador
//    de cliques leem — tudo o que a migração 0041 cria.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0041, as indicações quebram — e esta rota
//    fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro): nunca indicação, link, contagem ou nome de banco. As
// leituras pedem uma linha qualquer com `limit(1)` e o resultado é descartado; o erro do Postgres vai só ao log.
export async function GET() {
  try {
    await db
      .select({
        id: indicacoes.id,
        mostrarNoSite: indicacoes.mostrarNoSite,
        fixada: indicacoes.fixada,
        fotoCaminho: indicacoes.fotoCaminho,
        ordem: indicacoes.ordem,
      })
      .from(indicacoes)
      .limit(1);
    await db
      .select({ dia: indicacaoCliques.dia, total: indicacaoCliques.total })
      .from(indicacaoCliques)
      .limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura das indicações: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
