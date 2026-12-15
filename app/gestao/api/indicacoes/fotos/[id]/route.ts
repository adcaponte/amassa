// A porta da GESTÃO para o byte da foto de uma indicação (quick 261215-0og) — no molde de
// `app/gestao/api/portfolio/fotos/[id]/route.ts`. Serve QUALQUER foto de indicação (escondida ou não); a porta
// pública, que só serve indicação visível, é `app/api/indicacoes/fotos/[id]`:
//   1. `exigirUsuario()` ANTES de qualquer consulta — sem sessão, 401 com corpo em português (uma tag `<img>` não
//      segue redirect);
//   2. o caminho em disco nunca vem da requisição: o id só acha a LINHA, e `caminhoDaFotoDaIndicacao()` monta o
//      caminho a partir do nome que o servidor gravou;
//   3. nenhuma resposta cita caminho, pasta ou erro do sistema operacional — frases fixas.
import { promises as fs } from "node:fs";

import { NextResponse, type NextRequest } from "next/server";

import { ehFaltaDeSessao, exigirUsuario } from "@/lib/auth/exigir-usuario";
import { caminhoDaFotoDaIndicacao } from "@/lib/indicacoes/caminho-fotos";
import { obterFotoDaIndicacaoParaLeitura } from "@/lib/indicacoes/consultas";
import { FRASE_FOTO_NAO_ABRIU, FRASE_FOTO_NAO_ENCONTRADA, FRASE_SEM_SESSAO } from "@/lib/indicacoes/textos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IDENTIFICADOR_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await exigirUsuario();
  } catch (erro) {
    if (ehFaltaDeSessao(erro)) {
      return NextResponse.json({ erro: FRASE_SEM_SESSAO }, { status: 401 });
    }
    console.error("Falha ao conferir a sessão na leitura de uma foto de indicação:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }

  const { id } = await params;
  if (!IDENTIFICADOR_VALIDO.test(id)) {
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ENCONTRADA }, { status: 404 });
  }

  let foto;
  try {
    foto = await obterFotoDaIndicacaoParaLeitura(id);
  } catch (erro) {
    console.error("Falha ao procurar foto de indicação no banco:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }
  if (!foto) {
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ENCONTRADA }, { status: 404 });
  }

  try {
    const buffer = await fs.readFile(caminhoDaFotoDaIndicacao(foto.arquivo));
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "X-Content-Type-Options": "nosniff",
        // "private": atrás de sessão. Foto nova = id novo, então um dia de cache no navegador é seguro.
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (erro) {
    console.error("Falha ao ler arquivo de foto de indicação:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }
}
