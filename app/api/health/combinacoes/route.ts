import { NextResponse } from "next/server";

import { db } from "@/db";
import { combinacaoFotos, combinacoes } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO = "as tabelas combinacoes e combinacao_fotos não estão no banco — a migração 0035 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/plano` (quick 261211-1tx, 11/12/2026).
// Existe para duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200
//    só se `combinacoes` e `combinacao_fotos` existem com as colunas que a página Combinações e a folha
//    de fotos da ordem leem — tudo o que a migração 0035 cria.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0035, a página da ordem e a de
//    Combinações quebram — e esta rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). As leituras pedem uma linha qualquer com
// `limit(1)` e o resultado é descartado. O texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db
      .select({ id: combinacoes.id, capa: combinacoes.capaFotoId, observacoes: combinacoes.observacoes })
      .from(combinacoes)
      .limit(1);
    await db
      .select({
        id: combinacaoFotos.id,
        linha: combinacaoFotos.ordemPecaLinhaId,
        descricao: combinacaoFotos.descricaoPeca,
        observacao: combinacaoFotos.observacao,
      })
      .from(combinacaoFotos)
      .limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura das combinações: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
