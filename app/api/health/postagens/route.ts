import { NextResponse } from "next/server";

import { db } from "@/db";
import { assuntosPostagem, postagens } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO = "as tabelas das postagens não estão no banco — a migração 0044 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher` de
// `middleware.ts` não alcança `/api`. Molde `/api/health/indicacoes` (quick 261223-2bh, 23/12/2026). Existe para a
// conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`) e para o monitoramento:
// 200 só se `postagens` e `assuntos_postagem` existem com as colunas que a tela lê — tudo o que a 0044 cria.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro): nunca título, legenda, contagem ou nome de banco. As
// leituras pedem uma linha qualquer com `limit(1)` e o resultado é descartado; o erro do Postgres vai só ao log.
export async function GET() {
  try {
    await db
      .select({
        id: postagens.id,
        formato: postagens.formato,
        data: postagens.data,
        hora: postagens.hora,
        assuntoId: postagens.assuntoId,
        legenda: postagens.legenda,
        responsavelId: postagens.responsavelId,
        situacao: postagens.situacao,
        link: postagens.link,
        eventoId: postagens.eventoId,
      })
      .from(postagens)
      .limit(1);
    await db
      .select({
        chave: assuntosPostagem.chave,
        nome: assuntosPostagem.nome,
        cor: assuntosPostagem.cor,
        ordem: assuntosPostagem.ordem,
      })
      .from(assuntosPostagem)
      .limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura das postagens: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
