import { NextResponse } from "next/server";

import { db } from "@/db";
import { itensCatalogo } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO = "a coluna da foto do material não está no banco — a migração 0042 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher` de
// `middleware.ts` não alcança `/api`. Molde `/api/health/indicacoes` (quick 261221-mri, 21/12/2026). Existe para
// duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200 só se a coluna
//    `itens_catalogo.foto_arquivo` existe — tudo o que a migração 0042 cria, e o que a aba Esmaltes lê.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0042, o Estoque quebra — e esta rota fica
//    503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro): nunca material, arquivo, contagem ou nome de banco. A
// leitura pede uma linha qualquer com `limit(1)` e o resultado é descartado; o erro do Postgres vai só ao log.
export async function GET() {
  try {
    await db.select({ fotoArquivo: itensCatalogo.fotoArquivo }).from(itensCatalogo).limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura da foto do material: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
