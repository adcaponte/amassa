import type { Metadata } from "next";

import { METADADOS_DO_SITE_COMPLETO, SiteCompleto } from "@/components/site/site-completo";

// Quick 261123-w5l (23/11/2026): o site completo GUARDADO. Até essa data ele era a raiz; desde então a
// raiz mostra a tela em construção e o site completo mora aqui, igual, para o Theo continuar acertando
// textos e fotos até a inauguração. É público (quem souber o endereço abre), mas não é anunciado:
// `noindex, nofollow` abaixo, `Disallow` em `app/robots.ts`, fora de `app/sitemap.ts` e sem link
// vindo de lugar nenhum. Quando o site voltar para a raiz, esta pasta inteira é apagada (comentário
// do topo de `app/page.tsx`).
//
// D-15/T-04.6-14: renderização estática, EXPLÍCITA — é isto que faz a página sobreviver ao Postgres
// cair (prova de fora: scripts/testar-site-sem-banco.mjs). Sem cookies(), sem headers(), sem sessão:
// o HTML sai pronto do cache, e pedir a página duas vezes devolve o mesmo HTML.
//
// Fase 5, plano 15 (AGE-18, SIT-02): a seção `#agenda` lê a agenda pública — por ISR, nunca a cada
// visita: o `revalidate` abaixo (5 min) regenera no máximo a cada 5 minutos, e as ações da Agenda que
// mudam o que é público revalidam esta rota na hora (`revalidarTelasDaAgenda`, que mora em
// lib/agenda/acoes-servidor.ts — até 23/11/2026 este comentário dizia lib/agenda/acoes.ts, e a rota
// revalidada era a raiz). Sem banco, a seção cai no estado da 04.6 (`AgendaPublica`, try/catch) e a
// página continua 200.
//
// As duas linhas abaixo ficam LITERAIS aqui: o Next só lê a configuração de segmento declarada na
// própria página — reexportar de outro arquivo não vale.
export const dynamic = "force-static";
export const revalidate = 300;

export const metadata: Metadata = {
  ...METADADOS_DO_SITE_COMPLETO,
  alternates: { canonical: "/previa" },
  openGraph: {
    ...METADADOS_DO_SITE_COMPLETO.openGraph,
    url: "/previa",
  },
  robots: { index: false, follow: false },
};

export default function PaginaDaPrevia() {
  return <SiteCompleto />;
}
