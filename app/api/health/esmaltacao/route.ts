import { NextResponse } from "next/server";
import { inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import { categorias, itensCatalogo } from "@/db/schema";
import { CATEGORIAS_DE_MATERIAL } from "@/lib/estoque/categoria-de-material";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO =
  "a coluna itens_catalogo.codigo, o caminho comeca_no_biscoito ou as categorias Argila, Esmalte e Insumo não estão no banco — as migrações 0033 e 0036 foram aplicadas?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/logins` (quick 261211-0fm, 11/12/2026).
// Existe para duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200
//    só se a coluna `itens_catalogo.codigo` existe, o valor `comeca_no_biscoito` está no tipo
//    `caminho_ordem` (o que a 0033 cria) E as três categorias de material — chaves `argila`, `esmalte`
//    e `insumo_pecas` — existem (o que a 0036 cria; quick 261211-cj7).
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0033/0036, o Estoque e a Produção
//    quebram ou perdem as listas do planejador — e esta rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). A leitura pede uma linha qualquer com
// `limit(1)` e o resultado é descartado; o cast do texto para o enum falha (22P02) se o valor não
// existir. O texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db.select({ codigo: itensCatalogo.codigo }).from(itensCatalogo).limit(1);
    await db.execute(sql`select 'comeca_no_biscoito'::caminho_ordem`);
    const chaves = await db
      .select({ chave: categorias.chaveDoSistema })
      .from(categorias)
      .where(inArray(categorias.chaveDoSistema, [...CATEGORIAS_DE_MATERIAL]));
    if (chaves.length !== CATEGORIAS_DE_MATERIAL.length) {
      throw new Error(`categorias de material: ${chaves.length} de ${CATEGORIAS_DE_MATERIAL.length}`);
    }
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura da esmaltação: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
