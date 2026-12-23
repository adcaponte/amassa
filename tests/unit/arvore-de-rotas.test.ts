import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// O portão estrutural contra o novo modelo de proteção falhar em silêncio (T-04.6-01). Fase
// 04.6 (D-03): o `middleware.ts` deixou de proteger tudo por padrão e passou a proteger só
// `/gestao` — o modelo passou de "erra fechado" (tela nova nasce protegida) para "erra aberto"
// (tela nova nasce pública). Este teste é o que paga essa dívida: ele varre `app/` inteiro
// procurando todo `page.tsx` e `route.ts`, e reprova qualquer um que exista fora de
// `app/gestao/` sem estar nomeado explicitamente aqui embaixo.
//
// ALARGAR ESTA LISTA É PUBLICAR UMA ROTA. Quem revisar uma mudança nesta constante precisa lê-la
// como uma decisão consciente de que aquele caminho pode ser acessado sem sessão — nunca como
// manutenção de rotina.
const ARQUIVOS_DE_ROTA_PUBLICOS = [
  "app/page.tsx",
  // Decidida na quick 261123-w5l (23/11/2026): o site completo guardado enquanto a raiz mostra a
  // tela em construção — `noindex`, fora do sitemap, `Disallow` no robots, sem link vindo de lugar
  // nenhum. Sai desta lista quando o site completo voltar para a raiz (comentário do topo de
  // `app/page.tsx`).
  "app/previa/page.tsx",
  "app/privacidade/page.tsx",
  "app/robots.ts",
  // Decidida no plano 04 (Fase 04.6): rota pública nova, exigida por SIT-08 (o critério do
  // dono é aparecer no Google pelo nome do ateliê, `MARCA.nome`, e Pirenópolis — o nome mudou em
  // 30/10/2026). Não serve nada além do XML
  // do sitemap — sem sessão, sem banco, sem `await` de I/O (app/sitemap.ts).
  "app/sitemap.ts",
  "app/api/health/route.ts",
  "app/api/health/backup/route.ts",
  // Decidida no plano 06-11 (Fase 06): pública de propósito, no molde de `/api/health/backup` —
  // é o Passo 7 do Roteiro 15 (prova de fora que o app publicado enxerga a migração 0023) e o
  // monitor externo. O corpo é só `{ status }`: nunca contagem, saldo, valor ou nome de banco
  // (T-06-49, `tests/e2e/estoque-saude.spec.ts`).
  "app/api/health/estoque/route.ts",
  // Decidida no plano 06.1-15 (Fase 06.1): pública de propósito, no molde de
  // `/api/health/estoque` — é o Passo 6 do Roteiro 16 (prova de fora que o app publicado enxerga
  // as migrações 0024 e 0025) e o monitor externo. O corpo é só `{ status }`: nunca contagem de
  // ordens, nome, valor ou nome de banco (T-06.1-56, `tests/e2e/producao-saude.spec.ts`).
  "app/api/health/producao/route.ts",
  // Decidida no plano 05-16 (Fase 5): pública de propósito, no molde de `/api/health/producao` —
  // é o Passo 6 do Roteiro 17 (prova de fora que o app publicado enxerga a migração 0026) e o
  // monitor externo. O corpo é só `{ status }`: nunca contagem de pessoas, nome, valor ou nome de
  // banco (T-05-74, `tests/e2e/agenda-saude.spec.ts`).
  "app/api/health/agenda/route.ts",
  // Decidida no plano 06.2-13 (Fase 06.2): pública de propósito, no molde de `/api/health/agenda` —
  // é o Passo 8 do Roteiro 19 (prova de fora que o app publicado enxerga a migração 0028) e o
  // monitor externo. O corpo é só `{ status }`: nunca contagem de fornecedores ou anexos, nome,
  // valor, caminho ou nome de banco (T-06.2-45, `tests/e2e/fornecedores-saude.spec.ts`).
  "app/api/health/fornecedores/route.ts",
  // Decidida no plano 06.3-02 (Fase 06.3): pública de propósito, no molde de
  // `/api/health/fornecedores` — é a conferência de fora do Roteiro 20 (prova que o app publicado
  // enxerga a migração 0029) e o monitor externo. O corpo é só `{ status }`: nunca contagem de
  // lembretes, texto, nome ou nome de banco (T-06.3-08, `tests/e2e/lembretes-saude.spec.ts`).
  "app/api/health/lembretes/route.ts",
  // Decidida no plano 06.4-01 (Fase 06.4): pública de propósito, no molde de
  // `/api/health/lembretes` — é a conferência de fora do Roteiro 21 (prova que o app publicado
  // enxerga a migração 0030: as duas tabelas e a semente) e o monitor externo. O corpo é só
  // `{ status }` (e um `motivo` fixo no erro): nunca contagem de peças, venda, valor ou nome de
  // banco (T-06.4-08).
  "app/api/health/queimas/route.ts",
  // Decidida no plano 06.5-11 (Fase 06.5): pública de propósito, no molde de
  // `/api/health/queimas` — é a conferência de fora do Roteiro 22 (prova que o app publicado
  // enxerga a migração 0031: a tabela `correcoes_de_documento` e o índice parcial das contas
  // fixas) e o monitor externo. O corpo é só `{ status }` (e um `motivo` fixo no erro): nunca
  // contagem de correções, valor ou nome de banco (T-06.5-27, `tests/e2e/polimento-banco.spec.ts`).
  "app/api/health/polimento/route.ts",
  // Decidida na quick 261209-fxm (09/12/2026): pública de propósito, no molde de
  // `/api/health/polimento` — é a conferência de fora do Roteiro 26 (prova que o app publicado
  // enxerga a migração 0032: a coluna `fornecedores.login` e a tabela `logins_avulsos`) e o monitor
  // externo. O corpo é só `{ status }` (e um `motivo` fixo no erro): nunca contagem de logins, site,
  // login ou nome de banco.
  "app/api/health/logins/route.ts",
  // Decidida na quick 261211-0fm (11/12/2026): pública de propósito, no molde de
  // `/api/health/logins` — prova de fora que o app publicado enxerga a migração 0033 (a coluna
  // `itens_catalogo.codigo` e o caminho `comeca_no_biscoito`) e a 0036 (as três categorias de material,
  // quick 261211-cj7). O corpo é só
  // `{ status }` (e um `motivo` fixo no erro): nunca código, material ou nome de banco.
  "app/api/health/esmaltacao/route.ts",
  // Decidida na quick 261211-0zn (11/12/2026): pública de propósito, no molde de
  // `/api/health/esmaltacao` — prova de fora que o app publicado enxerga a migração 0034 (a tabela
  // `ordem_peca_linhas`, o plano das peças). O corpo é só `{ status }` (e um `motivo` fixo no erro):
  // nunca quantidade, material ou nome de banco.
  "app/api/health/plano/route.ts",
  // Decidida na quick 261211-1tx (11/12/2026): pública de propósito, no molde de `/api/health/plano` —
  // prova de fora que o app publicado enxerga a migração 0035 (`combinacoes` e `combinacao_fotos`). O
  // corpo é só `{ status }` (e um `motivo` fixo no erro): nunca código, foto, arquivo ou nome de banco.
  "app/api/health/combinacoes/route.ts",
  // Decidida na quick 261211-fa2 (11/12/2026): pública de propósito, no molde de
  // `/api/health/combinacoes` — prova de fora que o app publicado enxerga a migração 0037
  // (`fichas_evento`, `ficha_evento_materiais` e `ficha_evento_custos`). O corpo é só `{ status }` (e
  // um `motivo` fixo no erro): nunca nome de ficha, preço, material ou nome de banco.
  "app/api/health/fichas-evento/route.ts",
  // Decidida na quick 261211-guo (11/12/2026): pública de propósito, no molde de
  // `/api/health/fichas-evento` — prova de fora que o app publicado enxerga a migração 0038 (as colunas
  // novas de `eventos`). O corpo é só `{ status }` (e um `motivo` fixo no erro): nunca cliente, tema,
  // endereço, valor ou nome de banco.
  "app/api/health/eventos-ficha/route.ts",
  // Decidida na quick 261211-jgz (11/12/2026): pública de propósito, no molde de `/api/health/eventos-ficha` —
  // prova de fora que o app publicado enxerga a migração 0039 (a baixa em `eventos`, `evento_id` no Estoque,
  // `despesas_do_evento` e a categoria de chave `custos_evento`). O corpo é só `{ status }` (e um `motivo` fixo
  // no erro): nunca evento, valor, conta ou nome de banco.
  "app/api/health/baixa-eventos/route.ts",
  // Decidida na quick 261213-2vu (13/12/2026): pública de propósito, no molde de `/api/health/baixa-eventos` —
  // prova de fora que o app publicado enxerga a migração 0040 (`portfolio_albuns` e `portfolio_fotos`). O
  // corpo é só `{ status }` (e um `motivo` fixo no erro): nunca álbum, foto, contagem ou nome de banco.
  "app/api/health/portfolio/route.ts",
  // Decidida na quick 261213-2vu (13/12/2026) — ALARGAR ESTA LISTA É PUBLICAR UMA ROTA: o byte PÚBLICO de uma
  // foto do portfólio. Pública de propósito (D-09), e só serve foto de álbum com "Mostrar no site" ligado
  // (`lerFotoPublica`: join com o álbum e `no_site = true` na mesma consulta); desligado ou inexistente, 404
  // com a mesma frase. A gestão tem a sua, autenticada (`app/gestao/api/portfolio/fotos/[id]`).
  "app/api/portfolio/fotos/[id]/route.ts",
  // Decidida na quick 261213-2vu (13/12/2026) — ALARGAR ESTA LISTA É PUBLICAR UMA ROTA: as páginas do
  // portfólio na prévia (D-08). Noindex pelo layout, sob o `Disallow: /previa` do robots, fora do sitemap; só
  // mostram álbum ligado e com foto (D-11), lido pela segunda exceção nomeada da cerca do site
  // (`lib/portfolio/publico/consultas.ts`). Mudam para a raiz junto com o site completo.
  "app/previa/portfolio/oficinas/[id]/page.tsx",
  // Decidida na quick 261213-2vu (13/12/2026) — ALARGAR ESTA LISTA É PUBLICAR UMA ROTA: as outras seis páginas
  // do portfólio na prévia (os quatro cartões, as listas de Oficinas e Aulas, o álbum de uma turma, Pinturas e
  // Peças). Mesmas condições da de cima: noindex, só álbum ligado e com foto, banco só pela exceção nomeada.
  "app/previa/portfolio/page.tsx",
  "app/previa/portfolio/oficinas/page.tsx",
  "app/previa/portfolio/aulas/page.tsx",
  "app/previa/portfolio/aulas/[id]/page.tsx",
  "app/previa/portfolio/pinturas/page.tsx",
  "app/previa/portfolio/pecas/page.tsx",
  // Decidida na quick 261215-0og (15/12/2026) — ALARGAR ESTA LISTA É PUBLICAR UMA ROTA: a página das INDICAÇÕES,
  // pública e INDEXÁVEL de propósito (briefing §1: no ar de verdade, mesmo com a raiz em construção; é o link da
  // bio do Instagram). Estática com ISR; o banco só pela terceira exceção nomeada da cerca do site
  // (`lib/indicacoes/publico/consultas.ts`: só indicação com "Mostrar no site" ligado, só campos públicos).
  "app/indicacoes/page.tsx",
  // Decidida na quick 261215-0og (15/12/2026): pública de propósito, no molde de `/api/health/portfolio` — prova
  // de fora que o app publicado enxerga a migração 0041 (`indicacoes` e `indicacao_cliques`). O corpo é só
  // `{ status }` (e um `motivo` fixo no erro): nunca indicação, link, contagem ou nome de banco.
  "app/api/health/indicacoes/route.ts",
  // Decidida na quick 261221-mri (21/12/2026): pública de propósito, no molde de `/api/health/indicacoes` — prova
  // de fora que o app publicado enxerga a migração 0042 (a coluna `itens_catalogo.foto_arquivo`). O corpo é só
  // `{ status }` (e um `motivo` fixo no erro): nunca material, arquivo, contagem ou nome de banco. O byte da
  // foto sai só por `app/gestao/api/estoque/fotos/[id]`, atrás de sessão.
  "app/api/health/esmaltes/route.ts",
  // Decidida na quick 261223-2bh (23/12/2026): pública de propósito, no molde de `/api/health/indicacoes` — prova de
  // fora que o app publicado enxerga a migração 0044 (`postagens` e `assuntos_postagem`). O corpo é só `{ status }`
  // (e um `motivo` fixo no erro): nunca título, legenda, contagem ou nome de banco.
  "app/api/health/postagens/route.ts",
  // Decidida na quick 261215-0og (15/12/2026) — ALARGAR ESTA LISTA É PUBLICAR UMA ROTA: o byte PÚBLICO da foto de
  // uma indicação (D-06). Só serve foto de indicação com "Mostrar no site" ligado (`lerFotoPublicaDaIndicacao`:
  // `mostrar_no_site = true` na mesma consulta); escondida ou inexistente, 404 com a mesma frase. A gestão tem a
  // sua, autenticada (`app/gestao/api/indicacoes/fotos/[id]`).
  "app/api/indicacoes/fotos/[id]/route.ts",
  // Decidida na quick 261215-0og (15/12/2026) — ALARGAR ESTA LISTA É PUBLICAR UMA ROTA: o contador de cliques das
  // indicações (D-05). Público de propósito: soma 1 por (indicação, dia), só de indicação visível, sem nenhum dado
  // de quem clicou (nem IP, nem user agent, nem cookie); 403 para pedido de outro site; teto de 10.000 por dia.
  "app/api/indicacoes/clique/route.ts",
  "app/api/auth/[...nextauth]/route.ts",
];

const IGNORAR = new Set(["node_modules", ".next", ".git"]);
const RAIZ = process.cwd();

function listarArquivosDeRota(diretorio: string): string[] {
  let entradas: string[];
  try {
    entradas = readdirSync(diretorio);
  } catch {
    return [];
  }

  const resultado: string[] = [];
  for (const entrada of entradas) {
    if (IGNORAR.has(entrada)) continue;
    const caminhoAbsoluto = join(diretorio, entrada);
    const info = statSync(caminhoAbsoluto);

    if (info.isDirectory()) {
      resultado.push(...listarArquivosDeRota(caminhoAbsoluto));
      continue;
    }

    if (entrada === "page.tsx" || entrada === "route.ts") {
      resultado.push(caminhoAbsoluto);
    }
  }
  return resultado;
}

// Caminho relativo com barras normais, para o resultado não depender do separador do SO
// (Windows usa `\`) nem da forma como `RAIZ` termina.
function caminhoRelativo(caminhoAbsoluto: string): string {
  return caminhoAbsoluto.slice(RAIZ.length + 1).split("\\").join("/");
}

describe("árvore de rotas — proteção opt-in por prefixo (T-04.6-01)", () => {
  it("todo page.tsx/route.ts vive sob app/gestao/ ou está na lista pública explícita", () => {
    const arquivos = listarArquivosDeRota(join(RAIZ, "app")).map(caminhoRelativo);

    const foraDaCerca = arquivos.filter(
      (arquivo) => !arquivo.startsWith("app/gestao/") && !ARQUIVOS_DE_ROTA_PUBLICOS.includes(arquivo),
    );

    expect(foraDaCerca).toEqual([]);
  });

  // Complementar à asserção acima: prova que a lista não está vazia por acidente (ex.: um typo
  // no caminho do `app/` faria a varredura devolver [] e o teste "passaria" sem testar nada).
  it("encontra pelo menos um arquivo de rota dentro de app/gestao/", () => {
    const arquivos = listarArquivosDeRota(join(RAIZ, "app")).map(caminhoRelativo);
    const dentroDaCerca = arquivos.filter((arquivo) => arquivo.startsWith("app/gestao/"));

    expect(dentroDaCerca.length).toBeGreaterThan(0);
  });
});
