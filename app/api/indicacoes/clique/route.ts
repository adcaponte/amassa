// O CONTADOR DE CLIQUES das indicações (quick 261215-0og, D-05): o beacon que a etiqueta de `/indicacoes` manda
// quando alguém toca o link da loja. Público de propósito (está nomeado em `tests/unit/arvore-de-rotas.test.ts`) e
// fora de `/gestao` — o `middleware.ts` nem roda aqui. O navegador IGNORA a resposta: o link real da loja já abriu
// em outra aba, com ou sem este pedido. Por isso:
//   - só POST; corpo de texto de até 200 caracteres com o JSON `{ "id": "<uuid>" }` (o `sendBeacon` manda texto);
//   - `Sec-Fetch-Site` presente e diferente de "same-origin" → 403: outro site não infla a conta pelo navegador de
//     quem o visita (ausente = aceito: navegador antigo ou `fetch` de teste);
//   - 204 contou; 400 corpo inválido ou grande; 404 indicação inexistente OU escondida (mesma resposta); 503 falha
//     do banco. Toda resposta SEM corpo, `Cache-Control: no-store`, nenhum cookie;
//   - nenhum outro cabeçalho do pedido é lido — nada de IP, user agent ou referer, nem aqui nem no banco.
// A escrita mora em `lib/indicacoes/publico/cliques.ts`, a quarta exceção nomeada da cerca do site.
import { type NextRequest } from "next/server";
import { z } from "zod";

import { somarClique } from "@/lib/indicacoes/publico/cliques";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TAMANHO_MAXIMO_DO_CORPO = 200;

const esquemaDoClique = z.object({
  id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
});

function responder(status: number): Response {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest): Promise<Response> {
  const origem = request.headers.get("sec-fetch-site");
  if (origem !== null && origem !== "same-origin") {
    return responder(403);
  }

  let texto: string;
  try {
    texto = await request.text();
  } catch {
    return responder(400);
  }
  if (texto.length > TAMANHO_MAXIMO_DO_CORPO) {
    return responder(400);
  }

  let corpo: unknown;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return responder(400);
  }
  const resultado = esquemaDoClique.safeParse(corpo);
  if (!resultado.success) {
    return responder(400);
  }

  try {
    const contou = await somarClique(resultado.data.id.toLowerCase());
    return responder(contou ? 204 : 404);
  } catch (erro) {
    console.error("Falha ao somar o clique de uma indicação:", erro);
    return responder(503);
  }
}
