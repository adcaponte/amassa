import { NextResponse } from "next/server";

import { db } from "@/db";
import { portfolioAlbuns, portfolioFotos } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOTIVO = "as tabelas do portfólio não estão no banco — a migração 0040 foi aplicada?";

// Rota pública — `lib/auth/rotas-publicas.ts` já libera todo o prefixo `/api/health`, e o `matcher`
// de `middleware.ts` só alcança `/gestao`. Molde `/api/health/combinacoes` (quick 261213-2vu, 13/12/2026).
// Existe para duas coisas:
//
// 1. A conferência de fora depois do `implantar` (o `entrega.yml` percorre `app/api/health/*/`): 200
//    só se `portfolio_albuns` e `portfolio_fotos` existem com as colunas que o Portfólio da gestão e as
//    páginas de `/previa/portfolio` leem — tudo o que a migração 0040 cria.
// 2. O monitoramento externo: se alguém restaurar um backup anterior à 0040, o Portfólio quebra — e esta
//    rota fica 503 no mesmo instante.
//
// O corpo é SÓ `{ status }` (e um `motivo` fixo no erro). As leituras pedem uma linha qualquer com
// `limit(1)` e o resultado é descartado. O texto do erro do Postgres vai só ao log do servidor.
export async function GET() {
  try {
    await db
      .select({
        id: portfolioAlbuns.id,
        noSite: portfolioAlbuns.noSite,
        capa: portfolioAlbuns.capaFotoId,
        turma: portfolioAlbuns.turmaId,
        evento: portfolioAlbuns.eventoId,
      })
      .from(portfolioAlbuns)
      .limit(1);
    await db
      .select({ id: portfolioFotos.id, dataDaFoto: portfolioFotos.dataDaFoto, legenda: portfolioFotos.legenda })
      .from(portfolioFotos)
      .limit(1);
  } catch (erro) {
    console.error(`Falha ao conferir a estrutura do portfólio: ${MOTIVO}`, erro);
    return NextResponse.json({ status: "erro", motivo: MOTIVO }, { status: 503 });
  }

  return NextResponse.json({ status: "ok" });
}
