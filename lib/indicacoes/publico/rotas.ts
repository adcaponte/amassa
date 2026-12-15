// Os endereços PÚBLICOS das indicações (quick 261215-0og) num lugar só. Puro, ZERO import: o site
// (`components/site/`, `app/indicacoes/`), a tela em construção (o botão "Nossas indicações"), o contador de
// cliques e as ações da gestão (o `revalidatePath`) montam por aqui.
//
// Ao contrário do Portfólio, `/indicacoes` NÃO mora na prévia: está no ar de verdade, indexável, mesmo com a raiz
// em construção (briefing §1) — é o link da bio do Instagram.

export const CAMINHO_DAS_INDICACOES = "/indicacoes";

// D-05: o contador de cliques (POST, sem cookie, sem nada de quem clicou).
export const URL_DO_CLIQUE = "/api/indicacoes/clique";

// D-06: o byte público da foto — fora de `/gestao`, só de indicação com "Mostrar no site" ligado. O `fotoId` é o
// uuid do arquivo: trocar a foto troca a URL (sem cache velho).
export function urlDaFotoPublica(fotoId: string): string {
  return `/api/indicacoes/fotos/${fotoId}`;
}
