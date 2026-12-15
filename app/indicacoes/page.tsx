import type { Metadata } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

import { PaginaDasIndicacoes } from "@/components/site/indicacoes/pagina-das-indicacoes";
import { MARCA } from "@/conteudo/marca";
import { CONTEUDO_SITE } from "@/conteudo/site";
import { lerIndicacoesPublicas } from "@/lib/indicacoes/publico/consultas";
import type { IndicacaoPublica } from "@/lib/indicacoes/publico/regras";
import { CAMINHO_DAS_INDICACOES } from "@/lib/indicacoes/publico/rotas";
import { urlDoSite } from "@/lib/site/url";

// `/indicacoes` (quick 261215-0og; `Claude outputs/indicacoes/BRIEFING.md`): os links que a casa recomenda. No ar
// de VERDADE, indexável e no sitemap, mesmo com a raiz em construção — é o link da bio do Instagram (§1). Fora da
// prévia, então nada de `noindex`.
//
// D-03 — isolamento do site: renderização estática, EXPLÍCITA, com ISR de 1 minuto (5 até 15/12/2026, ver abaixo); as ações da gestão revalidam
// esta rota na hora (`revalidatePath(CAMINHO_DAS_INDICACOES)` em `lib/indicacoes/acoes.ts`). O banco só entra pela
// terceira exceção nomeada da cerca (`lib/indicacoes/publico/consultas.ts`, só leitura de indicação visível); a
// escrita do contador de cliques é OUTRO arquivo, que este grafo nunca alcança (tests/unit/site-isolamento.test.ts).
// A falha de leitura tem DOIS destinos, de propósito:
//   * no `next build` (a imagem de produção é construída SEM banco — `NEXT_PHASE` é `phase-production-build`), a
//     página sai no estado "indisponível", e o build não quebra;
//   * em execução (uma revalidação), a falha LANÇA: o ISR do Next mantém a última versão boa no cache e tenta de
//     novo na visita seguinte — o "continua no ar com a última versão" do §2. Diferente da Agenda e do Portfólio
//     (que trocam a página pelo estado de erro). Risco aceito: logo depois de uma gravação na gestão, com o banco
//     caindo no mesmo minuto, a visita seguinte pode ver a página de erro.
//
// As duas linhas abaixo ficam LITERAIS aqui: o Next só lê a configuração de segmento declarada na própria página.
export const dynamic = "force-static";
// 15/12/2026: 60 s, não mais 300. A imagem é construída SEM banco, então a versão do build é a "indisponível" — e o
// Next a trata como fresca durante todo o `revalidate` contado do BUILD. Com 300 s, o e2e do pipeline (que sobe a
// imagem minutos depois) via "indisponível" no estado vazio e o primeiro visitante depois de uma publicação também.
// Com 60 s a janela já passou quando o contêiner sobe; e o job `implantar` faz uma visita de aquecimento.
export const revalidate = 60;

const TITULO = `${CONTEUDO_SITE.indicacoes.titulo} · ${MARCA.nomeEmFrase}`;
const DESCRICAO = CONTEUDO_SITE.indicacoes.descricao;

// D-13: canonical e `og:url` próprios; a imagem de compartilhamento é o quadro 1200×630 da logo, o mesmo da raiz.
export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  metadataBase: new URL(urlDoSite()),
  alternates: { canonical: CAMINHO_DAS_INDICACOES },
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    url: CAMINHO_DAS_INDICACOES,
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

export default async function PaginaDeIndicacoes() {
  let indicacoes: IndicacaoPublica[] | null;
  try {
    indicacoes = await lerIndicacoesPublicas();
  } catch (erro) {
    if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) throw erro;
    console.warn(
      "[/indicacoes] sem banco no build: a página sai no estado indisponível e a primeira revalidação a preenche.",
      erro instanceof Error ? erro.message : erro,
    );
    indicacoes = null;
  }
  return <PaginaDasIndicacoes indicacoes={indicacoes} />;
}
