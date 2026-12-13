import type { Metadata } from "next";

import { Abertura } from "@/components/site/abertura";
import { AgendaPublica } from "@/components/site/agenda-publica";
import { BarraInferiorFixa } from "@/components/site/barra-inferior-fixa";
import { BarraSuperior } from "@/components/site/barra-superior";
import { Encomendas } from "@/components/site/encomendas";
import { FaixaDaFachada } from "@/components/site/faixa-da-fachada";
import { FaixaDoInstagram } from "@/components/site/faixa-do-instagram";
import { FaixaEmConstrucao } from "@/components/site/faixa-em-construcao";
import { OEspaco } from "@/components/site/o-espaco";
import { OndeFica } from "@/components/site/onde-fica";
import { PularParaOConteudo } from "@/components/site/pular-para-o-conteudo";
import { Rodape } from "@/components/site/rodape";
import { MARCA } from "@/conteudo/marca";
import { SLOTS_DE_IMAGEM } from "@/conteudo/site";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { urlDoSite } from "@/lib/site/url";

// Quick 261123-w5l (23/11/2026): o site completo — o corpo e o metadata que até essa data eram a raiz
// (`app/page.tsx`) — mora aqui, IGUAL, para ser renderizado por `app/previa/page.tsx` enquanto a raiz
// mostra a tela em construção. Voltar é a raiz importar `SiteCompleto` e `METADADOS_DO_SITE_COMPLETO`
// daqui de novo (comentário do topo de `app/page.tsx`). A configuração de segmento (`dynamic`,
// `revalidate`) NÃO mora aqui: o Next só a lê declarada na própria página.

const TITULO_DO_SITE = `${MARCA.nome} — ateliê de cerâmica, café e loja em Pirenópolis`;
const DESCRICAO_DO_SITE =
  "Ateliê de cerâmica artesanal de alta temperatura em Pirenópolis: aulas, uso livre do espaço, café e encomendas. Abrimos em dezembro de 2026.";

// SEO básico (SIT-08): a URL base abaixo resolve o Open Graph para caminho absoluto a partir de
// um relativo (`/site/abertura.jpg`); o critério do dono é aparecer no Google pelo nome do
// ateliê (`MARCA.nome`) e Pirenópolis (SIT-08; o nome mudou em 30/10/2026) — `app/robots.ts` libera a raiz para isso, `app/sitemap.ts` (Tarefa 3)
// lista só ela (até 06/10/2026; desde o plano 06.5-21 lista também `/privacidade`). `width`/`height` são as dimensões REAIS do arquivo (conferidas com
// `sharp(...).metadata()`, não inventadas); o `alt` vem de `SLOTS_DE_IMAGEM.abertura.alt` — uma
// verdade, um lugar, nunca reescrita aqui.
//
// Fase 06.5, plano 21 (D-29, 06/10/2026): canonical e `og:url` explícitos, e a imagem de
// compartilhamento deixou de ser a foto de abertura inteira (666×1000, retrato — o WhatsApp e as
// redes cortavam do jeito deles) e passou a ser `abertura-og.jpg`, um recorte 1200×630 da MESMA
// foto, sem texto por cima, feito uma vez com o `sharp` do projeto (comando no 06.5-21-SUMMARY.md).
// As dimensões abaixo são as do arquivo, medidas com `sharp(...).metadata()`. Quando o dono mandar
// uma foto maior, troca-se só o arquivo.
//
// Quick 261123-w5l (23/11/2026): enquanto o site completo mora em `/previa`, a página de lá sobrepõe
// a este objeto o canonical e o `og:url` próprios e `robots: noindex, nofollow`.
export const METADADOS_DO_SITE_COMPLETO: Metadata = {
  title: TITULO_DO_SITE,
  description: DESCRICAO_DO_SITE,
  // Quick 261030-n01 (30/10/2026): a origem sai de `urlDoSite()` — `NEXT_PUBLIC_SITE_URL` do build,
  // com `MARCA.url` de padrão. Até então era o domínio escrito à mão aqui.
  metadataBase: new URL(urlDoSite()),
  alternates: { canonical: "/" },
  openGraph: {
    title: TITULO_DO_SITE,
    description: DESCRICAO_DO_SITE,
    url: "/",
    type: "website",
    locale: "pt_BR",
    images: [
      {
        url: "/site/abertura-og.jpg",
        width: 1200,
        height: 630,
        alt: SLOTS_DE_IMAGEM.abertura.alt,
      },
    ],
  },
};

// A página inteira do site público (D-03/D-15): NENHUM import daqui alcança sessão, e o banco só
// é alcançado por UMA exceção nomeada — a leitura pública da Agenda (lib/agenda/publico/consultas.ts).
// tests/unit/site-isolamento.test.ts prova isso percorrendo o grafo de import a partir da página que
// renderiza este componente, e confere que components/site/ só importa da Agenda pela pasta
// lib/agenda/publico/.
export function SiteCompleto() {
  return (
    <div className="min-h-screen bg-site-fundo pt-[var(--altura-barra-site)] pb-[84px] text-site-tinta md:pb-0">
      {/* D-29 (Fase 06.5): o "Pular para o conteúdo" é o primeiro elemento focável da página, e o
          `<main>` envolve só o conteúdo — da abertura até "Onde fica". A faixa "em construção", as
          duas barras fixas e o rodapé ficam fora: são a moldura que o link existe para pular. */}
      <PularParaOConteudo />
      <FaixaEmConstrucao />
      <BarraSuperior />
      <main id="conteudo" tabIndex={-1} className="scroll-mt-[var(--altura-barra-site)] outline-none">
        <Abertura />
        <OEspaco />
        <AgendaPublica hoje={hojeEmBrasilia(new Date())} />
        <Encomendas />
        <FaixaDaFachada />
        {/* D-32/UI-D18: só existe com fotos do dono em FOTOS_DO_INSTAGRAM — vazio não renderiza. */}
        <FaixaDoInstagram />
        <OndeFica />
      </main>
      <Rodape comLinkDoPortfolio />
      <BarraInferiorFixa />
    </div>
  );
}
