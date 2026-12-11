import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { itensCatalogo } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO =
  "as colunas itens_catalogo.codigo/tipo_material ou o caminho comeca_no_biscoito não estão no banco — a migração 0033 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/logins` (quick 261211-0fm, 11/12/2026).
// Existe para duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200
//    só se as colunas `itens_catalogo.codigo` e `itens_catalogo.tipo_material` existem E o valor
//    `comeca_no_biscoito` está no tipo `caminho_ordem` — tudo o que a migração 0033 cria.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0033, o Estoque e a Produção
//    quebram — e esta rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). A leitura pede uma linha qualquer com
// `limit(1)` e o resultado é descartado; o cast do texto para o enum falha (22P02) se o valor não
// existir. O texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db
      .select({ codigo: itensCatalogo.codigo, tipo: itensCatalogo.tipoMaterial })
      .from(itensCatalogo)
      .limit(1);
    await db.execute(sql`select 'comeca_no_biscoito'::caminho_ordem`);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura da esmaltação: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
