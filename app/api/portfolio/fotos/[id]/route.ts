// A porta PÚBLICA do byte de uma foto do portfólio (quick 261213-2vu, D-09) — a única por onde uma foto do
// portfólio sai sem sessão. Fica fora de `/gestao` (o `matcher` do `middleware.ts` só alcança `/gestao`) e
// está nomeada em `tests/unit/arvore-de-rotas.test.ts`. Quatro disciplinas:
//   1. serve SÓ foto de álbum com "Mostrar no site" ligado: `lerFotoPublica` faz o join com o álbum e filtra
//      `no_site = true` na MESMA consulta; foto de álbum desligado responde 404 com a MESMA frase de foto que
//      não existe (quem está de fora não distingue "existe e está escondida" de "não existe");
//   2. `force-dynamic`: consulta a cada pedido — desligar o álbum vale na hora aqui; em cache de terceiros, em
//      até 5 minutos (`max-age=300`, a mesma janela do ISR das páginas);
//   3. o caminho em disco nunca vem da requisição: o id (forma de uuid conferida) só acha a LINHA, e
//      `caminhoDaFotoDoPortfolio()` monta o caminho do nome que o servidor gravou;
//   4. nenhuma resposta cita caminho, pasta ou erro do sistema — frases fixas. Sem sessão, sem `next/headers`:
//      o grafo desta rota obedece à cerca do site (`tests/unit/site-isolamento.test.ts`).
import { promises as fs } from "node:fs";

import { NextResponse, type NextRequest } from "next/server";

import { caminhoDaFotoDoPortfolio } from "@/lib/portfolio/caminho-fotos";
import { lerFotoPublica } from "@/lib/portfolio/publico/consultas";
import {
  FRASE_FOTO_NAO_ABRIU,
  FRASE_FOTO_NAO_ENCONTRADA,
  FRASE_NAO_DEU_PARA_LER_FOTO,
} from "@/lib/portfolio/textos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IDENTIFICADOR_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Enquanto o portfólio mora na prévia (noindex), a foto também não vai a buscador.
const CABECALHOS_COMUNS = {
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
} as const;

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
    foto = await lerFotoPublica(id);
  } catch (erro) {
    console.error("Falha ao procurar foto pública do portfólio no banco:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500, headers: CABECALHOS_COMUNS });
  }
  if (!foto) {
    return naoEncontrada();
  }

  try {
    const buffer = await fs.readFile(caminhoDaFotoDoPortfolio(foto.arquivo));
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        ...CABECALHOS_COMUNS,
        "Content-Type": "image/jpeg",
        // "public" com 5 minutos: o id nunca muda de conteúdo, mas DESLIGAR o álbum precisa valer logo — em
        // qualquer cache, no máximo na mesma janela do ISR das páginas.
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (erro) {
    console.error("Falha ao ler arquivo de foto pública do portfólio:", erro);
    return NextResponse.json({ erro: FRASE_NAO_DEU_PARA_LER_FOTO }, { status: 500, headers: CABECALHOS_COMUNS });
  }
}
