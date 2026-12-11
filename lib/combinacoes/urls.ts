// Os endereços das Combinações (quick 261211-1tx) num lugar só — telas e testes montam por aqui. Puro: só
// o prefixo de `lib/rotas/gestao.ts`.
import { rotaDeGestao } from "@/lib/rotas/gestao";

export function hrefDasCombinacoes(): string {
  return rotaDeGestao("/combinacoes");
}

export function hrefDaCombinacao(id: string): string {
  return rotaDeGestao(`/combinacoes/${id}`);
}

// O byte sai SÓ pela rota autenticada (`app/gestao/api/combinacoes/fotos/[id]`); nenhum arquivo público.
export function urlDaFotoDeCombinacao(fotoId: string): string {
  return rotaDeGestao(`/api/combinacoes/fotos/${fotoId}`);
}

export function hrefDaOrdem(ordemId: string): string {
  return rotaDeGestao(`/producao/${ordemId}`);
}
