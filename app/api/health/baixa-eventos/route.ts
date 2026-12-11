import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { categorias, despesasDoEvento, eventos, movimentacoesEstoque } from "@/db/schema";
import { CHAVE_CUSTOS_DE_EVENTOS } from "@/lib/agenda/baixa-do-evento";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO = "a baixa de eventos não está no banco — a migração 0039 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/eventos-ficha` e `/api/health/esmaltacao`
// (quick 261211-jgz, 11/12/2026). Existe para duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200
//    só se existem as colunas da baixa em `eventos`, o `evento_id` de `movimentacoes_estoque`, a tabela
//    `despesas_do_evento` e a categoria de chave `custos_evento` — o que a migração 0039 cria.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0039, a folha do evento e a baixa
//    quebram — e esta rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). Cada leitura pede uma linha qualquer com
// `limit(1)` e o resultado é descartado. O texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db.select({ baixaEm: eventos.baixaEm, pessoas: eventos.pessoasVieram }).from(eventos).limit(1);
    await db.select({ eventoId: movimentacoesEstoque.eventoId }).from(movimentacoesEstoque).limit(1);
    await db.select({ documentoId: despesasDoEvento.documentoId }).from(despesasDoEvento).limit(1);
    const [categoria] = await db
      .select({ id: categorias.id })
      .from(categorias)
      .where(eq(categorias.chaveDoSistema, CHAVE_CUSTOS_DE_EVENTOS))
      .limit(1);
    if (!categoria) {
      throw new Error("a categoria de chave custos_evento não existe");
    }
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura da baixa de eventos: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
