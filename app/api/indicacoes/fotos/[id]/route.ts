// A porta PÚBLICA do byte da foto de uma indicação (quick 261215-0og, D-06) — no molde de
// `app/api/portfolio/fotos/[id]/route.ts`. Fica fora de `/gestao` (o `matcher` do `middleware.ts` não a alcança)
// e está nomeada em `tests/unit/arvore-de-rotas.test.ts`. Quatro disciplinas:
//   1. serve SÓ foto de indicação com "Mostrar no site" ligado: `lerFotoPublicaDaIndicacao` filtra
//      `mostrar_no_site = true` na MESMA consulta; foto de indicação escondida responde 404 com a MESMA frase de
//      foto que não existe;
//   2. `force-dynamic`: consulta a cada pedido — esconder vale na hora aqui; em cache de terceiros, em até
//      5 minutos (`max-age=300`, a mesma janela do ISR da página);
//   3. o caminho em disco nunca vem da requisição: o id (forma de uuid conferida) só acha a LINHA, e
//      `caminhoDaFotoDaIndicacao()` monta o caminho do nome que o servidor gravou;
//   4. nenhuma resposta cita caminho, pasta ou erro do sistema — frases fixas. Sem sessão, sem `next/headers`:
//      o grafo desta rota obedece à cerca do site (`tests/unit/site-isolamento.test.ts`).
import { promises as fs } from "node:fs";

import { NextResponse, type NextRequest } from "next/server";

import { caminhoDaFotoDaIndicacao } from "@/lib/indicacoes/caminho-fotos";
import { lerFotoPublicaDaIndicacao } from "@/lib/indicacoes/publico/consultas";
import { FRASE_FOTO_NAO_ABRIU, FRASE_FOTO_NAO_ENCONTRADA } from "@/lib/indicacoes/textos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IDENTIFICADOR_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CABECALHOS_COMUNS = { "X-Content-Type-Options": "nosniff" } as const;

function naoEncontrada() {
  return NextResponse.json({ erro: FRASE_FOTO_NAO_ENCONTRADA }, { status: 404, headers: CABECALHOS_COMUNS });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!IDENTIFICADOR_VALIDO.test(id)) {
    return naoEncontrada();
  }

  let foto;
  try {
    foto = await lerFotoPublicaDaIndicacao(id);
  } catch (erro) {
    console.error("Falha ao procurar foto pública de indicação no banco:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500, headers: CABECALHOS_COMUNS });
  }
  if (!foto) {
    return naoEncontrada();
  }

  try {
    const buffer = await fs.readFile(caminhoDaFotoDaIndicacao(foto.arquivo));
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        ...CABECALHOS_COMUNS,
        "Content-Type": "image/jpeg",
        // "public" com 5 minutos: o id nunca muda de conteúdo, mas ESCONDER a indicação precisa valer logo.
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (erro) {
    console.error("Falha ao ler arquivo de foto pública de indicação:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500, headers: CABECALHOS_COMUNS });
  }
}
