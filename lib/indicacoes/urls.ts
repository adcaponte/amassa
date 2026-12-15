// Os endereços da GESTÃO das indicações (quick 261215-0og) num lugar só — telas, ações e testes montam por aqui.
// Puro: só o prefixo de `lib/rotas/gestao.ts`. Os endereços públicos moram em `./publico/rotas.ts`.
import { rotaDeGestao } from "@/lib/rotas/gestao";

export function hrefDasIndicacoesNaGestao(): string {
  return rotaDeGestao("/indicacoes");
}

// A gestão vê o byte de QUALQUER foto de indicação (escondida ou não) pela rota autenticada
// (`app/gestao/api/indicacoes/fotos/[id]`).
export function urlDaFotoNaGestao(fotoId: string): string {
  return rotaDeGestao(`/api/indicacoes/fotos/${fotoId}`);
}
