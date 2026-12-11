import { NextResponse } from "next/server";

import { db } from "@/db";
import { fichaEventoCustos, fichaEventoMateriais, fichasEvento } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO =
  "as tabelas fichas_evento, ficha_evento_materiais e ficha_evento_custos não estão no banco — a migração 0037 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/combinacoes` (quick 261211-fa2, 11/12/2026).
// Existe para duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200
//    só se as três tabelas das fichas de evento existem com as colunas que a aba Fichas da Agenda e o
//    editor leem — tudo o que a migração 0037 cria.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0037, a aba Fichas quebra — e
//    esta rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). As leituras pedem uma linha qualquer com
// `limit(1)` e o resultado é descartado. O texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db
      .select({ id: fichasEvento.id, modelo: fichasEvento.modeloPreco, arquivada: fichasEvento.arquivadaEm })
      .from(fichasEvento)
      .limit(1);
    await db
      .select({ id: fichaEventoMateriais.id, usos: fichaEventoMateriais.usos })
      .from(fichaEventoMateriais)
      .limit(1);
    await db
      .select({ id: fichaEventoCustos.id, base: fichaEventoCustos.base })
      .from(fichaEventoCustos)
      .limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura das fichas de evento: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
