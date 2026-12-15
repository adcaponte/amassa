import type { Metadata } from "next";

import { TelaEmConstrucao } from "@/components/site/tela-em-construcao";
import { MARCA } from "@/conteudo/marca";
import { CONTEUDO_SITE } from "@/conteudo/site";
import { urlDoSite } from "@/lib/site/url";

// A RAIZ EM CONSTRUÇÃO (quick 261123-w5l, 23/11/2026). Desde essa data a raiz mostra uma tela só — a
// logo e o aviso do Theo (`components/site/tela-em-construcao.tsx`) — e o site completo mora, igual,
// em `/previa` (`app/previa/page.tsx`: noindex, fora do sitemap, `Disallow` no robots, sem link). É
// temporário, para quem chegar nos próximos dias: por volta de 10/12/2026 o Theo termina o site
// completo e o publica de novo na raiz.
//
// COMO VOLTAR o site completo para a raiz:
//   1. Aqui: trocar `<TelaEmConstrucao />` por `<SiteCompleto />` e o `metadata` abaixo por
//      `METADADOS_DO_SITE_COMPLETO` (os dois de `components/site/site-completo.tsx`), e devolver
//      `export const revalidate = 300;` ao lado do `dynamic` (a raiz volta a ler a Agenda pública por ISR).
//   2. Apagar `app/previa/`.
//   3. Tirar `/previa` de `app/robots.ts`, de `lib/agenda/acoes-servidor.ts` (volta a revalidar a
//      raiz), do aviso da aba No site (`AVISO_SITE_EM_CONSTRUCAO`, `lib/agenda/textos.ts`) e das listas
//      dos testes (arvore-de-rotas, site-isolamento, middleware-matcher, redirecionamentos-antigos e as
//      specs e2e do site, que voltam a abrir a raiz; `site-em-construcao.spec.ts` sai).
//   4. (Quick 261215-0og, D-14.) O botão "Nossas indicações" mora na tela em construção: no site completo,
//      ponha um link para `/indicacoes` (`CAMINHO_DAS_INDICACOES`, de `lib/indicacoes/publico/rotas.ts`) — no
//      rodapé ou no menu — antes de apagar a tela; a página `/indicacoes` já é pública e fica como está.
//
// D-15/T-04.6-14: renderização estática, EXPLÍCITA, e agora sem dado nenhum — esta página não lê o
// banco, nem pela exceção nomeada da Agenda pública (tests/unit/site-isolamento.test.ts prova o grafo;
// scripts/testar-site-sem-banco.mjs prova de fora, com o Postgres parado). Sem `revalidate`: não há
// dado a renovar. NADA aqui importa `components/site/site-completo.tsx` — o grafo da raiz não pode
// alcançar a leitura da Agenda.
export const dynamic = "force-static";

const TITULO = `${MARCA.nome} — em construção · Pirenópolis`;
const DESCRICAO = `${CONTEUDO_SITE.emConstrucao.titulo} ${CONTEUDO_SITE.emConstrucao.corpo}`;

// A imagem de compartilhamento é a logo num quadro 1200×630 de fundo branco, gerado uma vez com o
// `sharp` do projeto (comando no 261123-w5l-SUMMARY.md) — para o link mandado no WhatsApp mostrar a
// logo e não a foto do site completo. As dimensões são as do arquivo, medidas com `sharp(...).metadata()`.
export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  metadataBase: new URL(urlDoSite()),
  alternates: { canonical: "/" },
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    url: "/",
    type: "website",
    locale: "pt_BR",
    images: [
      {
        url: "/site/logo-amuleto-og.png",
        width: 1200,
        height: 630,
        alt: MARCA.nome,
      },
    ],
  },
};

export default function PaginaDoSite() {
  return <TelaEmConstrucao />;
}
