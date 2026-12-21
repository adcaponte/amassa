// A única porta do byte da foto de um material (quick 261221-mri, a aba Esmaltes) — no molde de
// `app/gestao/api/indicacoes/fotos/[id]/route.ts`. Não existe porta pública:
//   1. `exigirUsuario()` ANTES de qualquer consulta — sem sessão, 401 com corpo em português (uma tag `<img>` não
//      segue redirect);
//   2. o caminho em disco nunca vem da requisição: o id só acha a LINHA, e `caminhoDaFotoDoMaterial()` monta o
//      caminho a partir do nome que o servidor gravou;
//   3. nenhuma resposta cita caminho, pasta ou erro do sistema operacional — frases fixas.
// `?mini=1` devolve um quadrado de 480 px, feito na hora (a grade da aba); qualquer outro valor, a foto inteira.
import { promises as fs } from "node:fs";

import { NextResponse, type NextRequest } from "next/server";

import { ehFaltaDeSessao, exigirUsuario } from "@/lib/auth/exigir-usuario";
import { caminhoDaFotoDoMaterial } from "@/lib/estoque/caminho-fotos";
import { obterFotoDoMaterialParaLeitura } from "@/lib/estoque/consultas";
import { FRASE_FOTO_NAO_ABRIU, FRASE_FOTO_NAO_ENCONTRADA, FRASE_FOTO_SEM_SESSAO } from "@/lib/estoque/textos";
import { quadrarFotoDaIndicacao } from "@/lib/indicacoes/foto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IDENTIFICADOR_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await exigirUsuario();
  } catch (erro) {
    if (ehFaltaDeSessao(erro)) {
      return NextResponse.json({ erro: FRASE_FOTO_SEM_SESSAO }, { status: 401 });
    }
    console.error("Falha ao conferir a sessão na leitura de uma foto de material:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }

  const { id } = await params;
  if (!IDENTIFICADOR_VALIDO.test(id)) {
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ENCONTRADA }, { status: 404 });
  }

  let foto;
  try {
    foto = await obterFotoDoMaterialParaLeitura(id);
  } catch (erro) {
    console.error("Falha ao procurar foto de material no banco:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }
  if (!foto) {
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ENCONTRADA }, { status: 404 });
  }

  try {
    const inteira = await fs.readFile(caminhoDaFotoDoMaterial(foto.arquivo));
    const mini = request.nextUrl.searchParams.get("mini") === "1";
    const buffer = mini ? await quadrarFotoDaIndicacao(inteira) : inteira;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "X-Content-Type-Options": "nosniff",
        // "private": atrás de sessão. Foto nova = id novo, então um dia de cache no navegador é seguro.
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (erro) {
    console.error("Falha ao ler arquivo de foto de material:", erro);
    return NextResponse.json({ erro: FRASE_FOTO_NAO_ABRIU }, { status: 500 });
  }
}
