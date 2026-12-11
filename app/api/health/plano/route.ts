import { NextResponse } from "next/server";

import { db } from "@/db";
import { ordemPecaLinhas } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO = "a tabela ordem_peca_linhas não está no banco — a migração 0034 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/esmaltacao` (quick 261211-0zn, 11/12/2026).
// Existe para duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200
//    só se a tabela `ordem_peca_linhas` existe com as colunas que a página da ordem lê — tudo o que a
//    migração 0034 cria.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0034, a página da ordem quebra —
//    e esta rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). A leitura pede uma linha qualquer com
// `limit(1)` e o resultado é descartado. O texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db
      .select({
        id: ordemPecaLinhas.id,
        argila: ordemPecaLinhas.argilaItemId,
        esmalte: ordemPecaLinhas.esmalteItemId,
        pintada: ordemPecaLinhas.pintada,
      })
      .from(ordemPecaLinhas)
      .limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura do plano das peças: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
