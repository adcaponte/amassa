// A porta da GESTÃO para o BYTE de uma foto do portfólio (quick 261213-2vu) — cópia fiel de
// `app/gestao/api/combinacoes/fotos/[id]/route.ts`, com as mesmas três disciplinas. Serve QUALQUER foto (ligada
// ou não ao site); a porta pública, que só serve foto de álbum visível, é `app/api/portfolio/fotos/[id]`:
//   1. `exigirUsuario()` ANTES de qualquer consulta — sem sessão, 401 com corpo em português (uma tag
//      `<img>` não segue redirect), indistinguível de "não existe";
//   2. o caminho em disco nunca vem da requisição: o id só acha a LINHA, e `caminhoDaFotoDoPortfolio()`
//      monta o caminho a partir do nome que o servidor gravou (recusa qualquer coisa fora de uuid.jpg);
//   3. nenhuma resposta cita caminho, pasta ou erro do sistema operacional — frases fixas.
// Vive sob `/gestao/api/`, dentro do `matcher` do `middleware.ts`; não está em `rotas-publicas.ts`.
import { promises as fs } from "node:fs";

import { NextResponse, type NextRequest } from "next/server";

import { ehFaltaDeSessao, exigirUsuario } from "@/lib/auth/exigir-usuario";
import { caminhoDaFotoDoPortfolio } from "@/lib/portfolio/caminho-fotos";
import { obterFotoDoPortfolioParaLeitura } from "@/lib/portfolio/consultas";
import {
  FRASE_FOTO_NAO_ABRIU,
  FRASE_FOTO_NAO_ENCONTRADA,
  FRASE_NAO_AUTORIZADO,
  FRASE_NAO_DEU_PARA_LER_FOTO,
} from "@/lib/portfolio/textos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IDENTIFICADOR_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await exigirUsuario();
  } catch (erro) {
    if (ehFaltaDeSessao(erro)) {
      return NextResponse.json({ erro: FRASE_NAO_AUTORIZADO }, { status: 401 });
    }
    console.error("Falha ao conferir a sessão na leitura de uma foto do portfólio:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }

  const { id } = await params;
  if (!IDENTIFICADOR_VALIDO.test(id)) {
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ENCONTRADA }, { status: 404 });
  }

  let foto;
  try {
    foto = await obterFotoDoPortfolioParaLeitura(id);
  } catch (erro) {
    console.error("Falha ao procurar foto do portfólio no banco:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }
  if (!foto) {
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ENCONTRADA }, { status: 404 });
  }

  try {
    const buffer = await fs.readFile(caminhoDaFotoDoPortfolio(foto.arquivo));
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        // "private": atrás de sessão — nunca cacheável por proxy compartilhado. O id da foto nunca muda de
        // conteúdo (foto nova = id novo), então um dia de cache no navegador é seguro.
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (erro) {
    console.error("Falha ao ler arquivo de foto do portfólio:", erro);
    return NextResponse.json({ erro: FRASE_NAO_DEU_PARA_LER_FOTO }, { status: 500 });
  }
}
