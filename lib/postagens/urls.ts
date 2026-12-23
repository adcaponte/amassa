// O que a URL de `/gestao/postagens` pode pedir (quick 261223-2bh, D-04), no molde de `lib/agenda/abas.ts`: a aba, o
// mês e a vista. Parâmetro estranho, forjado ou repetido cai no padrão — nunca em erro. Puro.
import { rotaDeGestao } from "@/lib/rotas/gestao";

import { mesNoIntervalo } from "./regras";

export type AbaDasPostagens = "calendario" | "ideias";
export type VistaDasPostagens = "mes" | "lista";

export function hrefDasPostagens(): string {
  return rotaDeGestao("/postagens");
}

export function abaDasPostagensDaUrl(valor: string | null): AbaDasPostagens {
  return valor === "ideias" ? "ideias" : "calendario";
}

// Sem escolha, `null`: a tela decide pela largura (Lista até 720 px, Mês acima).
export function vistaDasPostagensDaUrl(valor: string | null): VistaDasPostagens | null {
  return valor === "mes" || valor === "lista" ? valor : null;
}

export function mesDasPostagensDaUrl(valor: string | null, hoje: string): string {
  return valor !== null && mesNoIntervalo(valor) ? valor : hoje.slice(0, 7);
}

// O endereço atual com os parâmetros trocados.
export function enderecoDasPostagensCom(
  atuais: URLSearchParams,
  novos: Partial<Record<"aba" | "mes" | "vista", string>>,
): string {
  const parametros = new URLSearchParams(atuais);
  for (const [chave, valor] of Object.entries(novos)) parametros.set(chave, valor);
  return `${hrefDasPostagens()}?${parametros.toString()}`;
}
