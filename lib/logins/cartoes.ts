// Módulo puro dos cartões de login do Início (quick 261209-fxm, 09/12/2026). Importa só `urlDoSite` e
// `rotaDeGestao`, dois módulos puros: não alcança React, Next, drizzle-orm, pg nem `@/db` (guarda de
// pureza em `tests/unit/logins-cartoes.test.ts`). As consultas (`lib/logins/consultas.ts`) leem o
// banco e entregam as linhas aqui; o componente só desenha o que sai daqui.
//
// A regra:
//   - fornecedor ATIVO com Site ou Login preenchido vira cartão "fornecedor", com o link da ficha no
//     cadastro (editar é lá — os valores não são copiados para outro lugar); desativado, ou sem os
//     dois, não aparece;
//   - login avulso vira cartão "avulso" (editar e remover são no próprio Início);
//   - o link do site só sai de `urlDoSite` (http/https com host; `javascript:` e afins → `null`, e o
//     texto aparece sem link);
//   - ordem alfabética pt-BR sem caixa nem acento; empate: fornecedor antes de avulso, depois o id.
//
// O endereço da ficha é montado aqui com `rotaDeGestao` — a função de endereço que já existe mora num
// arquivo de cliente da lista de fornecedores e chegaria a um módulo de servidor como referência.
import { urlDoSite } from "@/lib/fornecedores/contato";
import { rotaDeGestao } from "@/lib/rotas/gestao";

export type FornecedorComLogin = {
  id: string;
  nome: string;
  site: string | null;
  login: string | null;
  ativo: boolean;
};

export type LoginAvulso = {
  id: string;
  nome: string;
  site: string | null;
  login: string | null;
};

export type OrigemDoCartao = "fornecedor" | "avulso";

export type CartaoDeLogin = {
  // Única entre as duas origens (o React usa como `key`).
  chave: string;
  origem: OrigemDoCartao;
  id: string;
  nome: string;
  site: string | null;
  // O `href` seguro do site, ou `null` (o site aparece como texto).
  siteHref: string | null;
  login: string | null;
  // Só para fornecedor: a ficha no cadastro.
  editarHref: string | null;
};

const ORDEM_DOS_NOMES = new Intl.Collator("pt-BR", { sensitivity: "base" });

function preenchido(texto: string | null): string | null {
  const aparado = texto?.trim() ?? "";
  return aparado === "" ? null : aparado;
}

function compararCartoes(a: CartaoDeLogin, b: CartaoDeLogin): number {
  const porNome = ORDEM_DOS_NOMES.compare(a.nome, b.nome);
  if (porNome !== 0) return porNome;
  if (a.origem !== b.origem) return a.origem === "fornecedor" ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function montarCartoesDeLogin(
  fornecedores: readonly FornecedorComLogin[],
  avulsos: readonly LoginAvulso[],
): CartaoDeLogin[] {
  const cartoes: CartaoDeLogin[] = [];

  for (const fornecedor of fornecedores) {
    if (!fornecedor.ativo) continue;
    const site = preenchido(fornecedor.site);
    const login = preenchido(fornecedor.login);
    if (site === null && login === null) continue;
    cartoes.push({
      chave: `fornecedor-${fornecedor.id}`,
      origem: "fornecedor",
      id: fornecedor.id,
      nome: fornecedor.nome,
      site,
      siteHref: urlDoSite(site),
      login,
      editarHref: rotaDeGestao(`/cadastros?sub=fornecedores&fornecedor=${encodeURIComponent(fornecedor.id)}`),
    });
  }

  for (const avulso of avulsos) {
    const site = preenchido(avulso.site);
    const login = preenchido(avulso.login);
    cartoes.push({
      chave: `avulso-${avulso.id}`,
      origem: "avulso",
      id: avulso.id,
      nome: avulso.nome,
      site,
      siteHref: urlDoSite(site),
      login,
      editarHref: null,
    });
  }

  return cartoes.sort(compararCartoes);
}
