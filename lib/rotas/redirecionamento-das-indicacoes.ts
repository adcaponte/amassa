// Módulo puro, sem nenhum import: os endereços "errados" da página das indicações que redirecionam (308) para o
// certo, `/indicacoes` (quick 261215-0og, D-02; briefing §1: quem digita "indicações" com acento, ou com
// maiúscula, vindo da bio do Instagram, precisa chegar). Vive à parte para ser testado sem subir o Next
// (`tests/unit/redirecionamento-das-indicacoes.test.ts`) e é lido pelo `middleware.ts`.
//
// Por que no middleware e não em `redirects()` do `next.config.ts`: medido na pesquisa da quick, o roteador do
// Next 16.3.5 compara caminho SEM diferenciar maiúscula (`caseSensitiveRoutes` desligado), então um `source`
// "/Indicacoes" em `redirects()` casaria também "/indicacoes" e faria um laço. O middleware compara o caminho
// exato que chegou.
//
// A lista é EXPLÍCITA — oito caminhos, um por um, sem coringa: {NFC, NFD, sem acento} × {minúsculas,
// Capitalizada, MAIÚSCULAS} de "/indicações", como o navegador os manda (`encodeURI`, hexadecimal maiúsculo),
// menos o próprio "/indicacoes". Um coringa no `matcher` puxaria para o middleware rotas do site que não têm
// nada a ver com isto. Variantes com hexadecimal minúsculo (raro: navegador nenhum manda assim) não entram no
// `matcher` — decisão aceita; se chegarem, caem no 404 do site.
//
// Zero import de valor (mesma disciplina de `redirecionamentos-antigos.ts`): o caminho canônico abaixo é um
// literal PRÓPRIO, e o teste confere que é igual a `CAMINHO_DAS_INDICACOES` (`lib/indicacoes/publico/rotas.ts`).
export const CAMINHO_CANONICO_DAS_INDICACOES = "/indicacoes";

export const VARIANTES_DAS_INDICACOES = [
  // Com acento, composto (NFC) — o que o teclado do celular manda.
  "/indica%C3%A7%C3%B5es",
  "/Indica%C3%A7%C3%B5es",
  "/INDICA%C3%87%C3%95ES",
  // Com acento, decomposto (NFD) — o que alguns teclados e o macOS mandam.
  "/indicac%CC%A7o%CC%83es",
  "/Indicac%CC%A7o%CC%83es",
  "/INDICAC%CC%A7O%CC%83ES",
  // Sem acento, com maiúscula.
  "/Indicacoes",
  "/INDICACOES",
] as const;

// O destino de um caminho que chegou ao middleware: "/indicacoes" se for uma forma da página das indicações que
// não é a canônica (com acento, com maiúscula, com uma barra no fim); `null` para todo o resto — inclusive a
// própria "/indicacoes" (sem laço), subcaminhos ("/indicacoes/x") e percent-encoding malformado (nunca lança).
export function destinoDasIndicacoes(caminho: string): string | null {
  if (caminho === CAMINHO_CANONICO_DAS_INDICACOES) return null;
  let decodificado: string;
  try {
    decodificado = decodeURIComponent(caminho);
  } catch {
    return null;
  }
  let normalizado = decodificado
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  if (normalizado.length > 1 && normalizado.endsWith("/")) normalizado = normalizado.slice(0, -1);
  return normalizado === CAMINHO_CANONICO_DAS_INDICACOES ? CAMINHO_CANONICO_DAS_INDICACOES : null;
}
