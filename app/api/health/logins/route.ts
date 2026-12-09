import { NextResponse } from "next/server";

import { db } from "@/db";
import { fornecedores, loginsAvulsos } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO =
  "a coluna fornecedores.login ou a tabela logins_avulsos não estão no banco — a migração 0032 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/polimento` (quick 261209-fxm,
// 09/12/2026). Existe para duas coisas:
//
// 1. A conferência de fora do Roteiro 26 (`docs/operacao/26-migracao-logins.md`): depois do
//    `implantar` e do `db:migrate`, um `curl` de fora prova que o app PUBLICADO enxerga a migração
//    0032 — 200 só se a coluna `fornecedores.login` (o antigo `email`, renomeado) E a tabela
//    `logins_avulsos` existem. Antes do deploy a rota não existe (404); entre o fim do `implantar` e
//    o `db:migrate` ela fica 503 — o sinal de que a migração ainda falta.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0032, a ficha do fornecedor e
//    os logins do Início quebram — e esta rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). Cada leitura pede uma linha qualquer com
// `limit(1)` e o resultado é descartado — a resposta nunca diz quantos logins existem, qual site ou
// login, nem o nome do banco; o texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db.select({ login: fornecedores.login }).from(fornecedores).limit(1);
    await db.select({ id: loginsAvulsos.id }).from(loginsAvulsos).limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura dos logins: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
