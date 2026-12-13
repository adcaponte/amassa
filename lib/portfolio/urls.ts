// Os endereços da GESTÃO do Portfólio (quick 261213-2vu) num lugar só — telas e testes montam por aqui.
// Puro: só o prefixo de `lib/rotas/gestao.ts`. Os endereços públicos moram em `./publico/rotas.ts`.
import { rotaDeGestao } from "@/lib/rotas/gestao";

export function hrefDoPortfolio(): string {
  return rotaDeGestao("/portfolio");
}

export function hrefDoAlbum(id: string): string {
  return rotaDeGestao(`/portfolio/${id}`);
}

// A gestão vê o byte de QUALQUER foto (ligada ou não ao site) pela rota autenticada
// (`app/gestao/api/portfolio/fotos/[id]`).
export function urlDaFotoDoPortfolio(fotoId: string): string {
  return rotaDeGestao(`/api/portfolio/fotos/${fotoId}`);
}
