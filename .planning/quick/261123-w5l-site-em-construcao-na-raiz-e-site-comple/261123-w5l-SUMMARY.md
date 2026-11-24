---
phase: quick-261123-w5l
plan: 1
subsystem: site-publico
status: complete
tags: [site, em-construcao, previa, marca, seo, agenda]
requires:
  - conteudo/marca.ts (fonte única da marca, quick 261030-n01)
  - components/site/* (o site completo da Fase 04.6/06.5)
provides:
  - a raiz `/` como tela em construção (force-static, sem banco nenhum)
  - o site completo guardado em `/previa` (noindex, fora do sitemap, Disallow no robots, sem link)
  - MARCA.nome = AMULETO ARTE CAFÉ e MARCA.nomeEmFrase
affects:
  - lib/agenda/acoes-servidor.ts (revalida /previa)
  - Gestão › Agenda › aba No site (aviso)
tech-stack:
  added: []
  patterns:
    - "duas rotas numa imagem só (sem build-arg de modo): a raiz e /previa"
    - "cerca de isolamento com lista de exceções parametrizada (vazia para a raiz)"
key-files:
  created:
    - components/site/tela-em-construcao.tsx
    - components/site/site-completo.tsx
    - app/previa/page.tsx
    - public/site/logo-amuleto.png
    - public/site/logo-amuleto-og.png
    - tests/e2e/site-em-construcao.spec.ts
  modified:
    - app/page.tsx
    - conteudo/marca.ts
    - conteudo/site.ts
    - app/robots.ts
    - app/sitemap.ts
    - lib/agenda/acoes-servidor.ts
    - lib/agenda/textos.ts
    - components/amassa/agenda/moldura-no-site.tsx
    - scripts/testar-site-sem-banco.mjs
    - tests/unit/site-url.test.ts
    - tests/unit/site-conteudo.test.ts
    - tests/unit/arvore-de-rotas.test.ts
    - tests/unit/site-isolamento.test.ts
    - tests/unit/marca-fonte-unica.test.ts
    - tests/unit/middleware-matcher.test.ts
    - tests/unit/redirecionamentos-antigos.test.ts
    - tests/e2e/site-abertura.spec.ts
    - tests/e2e/site-secoes.spec.ts
    - tests/e2e/site-agenda.spec.ts
    - tests/e2e/agenda-no-site.spec.ts
    - tests/e2e/polimento-site.spec.ts
    - tests/e2e/polimento-seguranca.spec.ts
    - README.md
    - .claude/CLAUDE.md
    - .planning/PROJECT.md
    - .planning/STATE.md
    - .planning/PROXIMA-SESSAO.md
decisions:
  - "Logo com mix-blend-multiply (não cartão branco): o branco do PNG some no fundo areia sem desenhar borda"
  - "Telefone exibido pelo formato de rotuloTelefoneDoZap — (62) 9 9481-7661 — e não (62) 99481-7661 da INSTRUCAO §1; decisão travada é nunca escrito à mão"
  - "/previa com canonical e og:url próprios (/previa) além de noindex/nofollow"
  - "A raiz não tem revalidate: force-static sem dado nenhum; a Agenda revalida /previa"
metrics:
  duration: "~25 min"
  completed: 2026-11-23
estimate:
  tokens: 90000
actuals:
  tokens: 21000
  tasks: 3
  commits: 3
---

# Quick 261123-w5l: Site em construção na raiz e site completo em /previa — Summary

**A raiz `/` passou a ser uma tela só (logo do Theo com `mix-blend-multiply`, "O Amuleto Arte Café está em
construção.", o aviso das aulas, o telefone derivado do `zap`, o botão "Chamar no WhatsApp", o Instagram e um
rodapé com Privacidade), `force-static` sem banco nenhum; o site completo de hoje foi movido, igual, para
`components/site/site-completo.tsx` e servido em `/previa` (ISR 5 min, noindex/nofollow, canonical próprio,
`Disallow` no robots, fora do sitemap, sem link); `MARCA.nome` passou a AMULETO ARTE CAFÉ.** Feito no `main`
local em 23/11/2026, **NÃO publicado**. Sem migração, sem servidor, Caddyfile intocado.

Temporário, para quem chegar nos próximos dias: por volta de 10/12/2026 o Theo termina o site completo e o publica
de novo na raiz. Como voltar está no comentário do topo de `app/page.tsx` (e uma linha no README).

## Commits

| Tarefa | Commit | O quê |
|---|---|---|
| 1 (traçador) | `98cfdc1` | feat(site): raiz em construção e site completo guardado em /previa; nome AMULETO ARTE CAFÉ |
| 2 | `2c66f14` | test(site): /previa nas specs do site, spec da raiz em construção, guardas e aviso na aba No site |
| 3 | (o commit de docs desta quick) | docs: nome e modo construção no README, CLAUDE, PROJECT e estado |

## O que mudou e por quê

- **Nome** (decisão do Theo no chat, 23/11/2026: "Considere sempre 'Amuleto Arte Café'"): `MARCA.nome` =
  `AMULETO ARTE CAFÉ`; campo novo `MARCA.nomeEmFrase` = `Amuleto Arte Café` (o aviso da raiz monta o título dele).
  Título da aba, og:title, rodapé e `alt` das fotos acompanham sem literal novo fora de `conteudo/marca.ts`.
- **Conteúdo** (`conteudo/site.ts`): bloco `emConstrucao` (`titulo`, `corpo`, `antesDoTelefone`, `rotuloDoBotao`, textos
  da INSTRUCAO §1 palavra por palavra), mensagem `MENSAGENS_DO_WHATSAPP.emConstrucao` ("Oi! Vim pelo site e quero
  saber das aulas.") e o slot `SLOTS_DE_IMAGEM.logo` (`logo-amuleto.png`, `alt = MARCA.nome`).
- **A raiz** (`app/page.tsx`): `dynamic = "force-static"`, sem `revalidate` (não há dado); metadata com título
  `${MARCA.nome} — em construção · Pirenópolis`, descrição = título + corpo do aviso, og:image
  `/site/logo-amuleto-og.png` 1200×630. Nenhum import de `site-completo.tsx`.
- **`/previa`** (`app/previa/page.tsx`): `force-static` + `revalidate = 300` literais; metadata = spread de
  `METADADOS_DO_SITE_COMPLETO` com canonical e og:url `/previa` e `robots: { index: false, follow: false }`.
- **Robots/sitemap**: `disallow: ["/gestao", "/previa"]`; o sitemap continua `/` e `/privacidade` (só comentário).
- **Agenda**: `revalidarTelasDaAgenda({ publico: true })` revalida `/previa` (não mais a raiz); a aba
  Gestão › Agenda › No site abre com `AVISO_SITE_EM_CONSTRUCAO` ("O site está em modo construção: o calendário
  público só aparece em /previa.") numa caixa neutra, sem link.
- **Guardas**: `site-isolamento` cobre as duas páginas, e a raiz numa cerca mais estreita (lista de exceções vazia
  — nem a Agenda pública), com um caso de sanidade provando que a cerca estreita acusa `/previa`;
  `marca-fonte-unica` vigia também `/amuleto\s+arte/i`; `/previa` no matcher do middleware (não casa) e em
  `ROTAS_PUBLICAS_DO_SITE_ONDA_1`; `app/previa/page.tsx` na lista pública de `arvore-de-rotas`.
- **Specs e2e**: as do site completo abrem `/previa`; `site-secoes` (m) varre `/`, `/previa` e `/privacidade` (cada uma
  com o rodapé dela) e (i) afirma `/previa` fora do sitemap; `polimento-site` tem a og:image esperada por linha;
  `polimento-seguranca` tem `/previa` nos cabeçalhos e a CSP em laço de dois casos; `agenda-no-site` (a) confere o
  aviso; spec nova `site-em-construcao.spec.ts` (a)–(i).
- **Prova de fora** (`scripts/testar-site-sem-banco.mjs`): etapas 3 e 5 pedem `/` e `/previa`; a raiz traz
  `data-testid="site-em-construcao"` e não `site-abertura`; `/previa` traz a abertura e, com o banco parado, a frase
  do estado sem agenda; as duas devolvem HTML idêntico com o Postgres de pé e parado.

## Comandos rodados de fato (23/11/2026, nesta máquina, node 24.19.0 via fnm)

| Comando | Resultado |
|---|---|
| `npx vitest run tests/unit/site-url.test.ts tests/unit/site-conteudo.test.ts` (RED, antes da troca) | 3 failed, 29 passed — como esperado |
| `npx vitest run` site-url, site-conteudo, arvore-de-rotas, site-isolamento, marca-fonte-unica, site-placeholder (verify T1) | 6 arquivos, 55 passed |
| `npx tsc --noEmit` (T1, T2) | exit 0 (sem TS2307; `.next/types` não precisou ser apagado) |
| `npm run lint` (T1, T2) | exit 0 |
| `node -e "require('sharp')(...logo-amuleto-og.png).metadata()..."` | `1200 630 png 3` → exit 0 |
| `node -e "...statSync('public/site/logo-amuleto-og.png').size..."` | `124386` (< 300 000) → exit 0 |
| `npm run test:site-sem-banco` | exit 0, "Todas as etapas passaram." — build lista `○ /` (estático) e `○ /previa` 5m/1y |
| `npx vitest run` site-isolamento, marca-fonte-unica, middleware-matcher, redirecionamentos-antigos, arvore-de-rotas, agenda-abas (verify T2) | 6 arquivos, 83 passed |
| `npm run verificar-acoes` | 125 ações conferidas, 0 violações |
| greps do `<verify>` da T2 (`revalidatePath("/previa")` presente, `revalidatePath("/")` ausente, `"/previa"` no robots, nada de previa no sitemap, nenhum `goto("/")` nas 4 specs) | todos ok |
| `docker ps` antes do e2e | nenhum `amassa_app_e2e`, nada na porta 3000 |
| **A ÚNICA invocação e2e:** `npm run test:e2e -- --grep "site abertura\|site secoes\|site agenda\|agenda no site\|polimento site\|polimento seguran\|site em construcao\|rotas /gestao"` | exit 0 — **219 testes: 214 passed, 5 skipped, 0 failed** (1.2 min; inclui os `vazio-*` que o `--grep` alcança pela cadeia de dependências) |
| `npm run verificar` (T3) | exit 0 — lint, tsc, verificar-acoes (0 violações), **149 arquivos / 3363 testes**, `test:migracoes` "Todas as afirmações passaram." |
| `git fetch` + `git log origin/main..main --oneline` | `2c66f14`, `98cfdc1` e `c44ef77` (este, só documentos, de 30/10) — `origin/main` em `81a0bff` |
| `gh run list --limit 3` | último run `41140115505` (30/10) — nada desta quick foi ao pipeline |
| `git diff --stat c44ef77 -- db/ docker/ .github/` | vazio — sem migração, sem infra, Caddyfile intocado |
| `grep -rn "ARTE E CAF" conteudo app components lib scripts tests` | vazio (exit 1) |

Nenhum `npm run build` separado foi rodado; o `test:site-sem-banco` e o e2e constroem por conta própria.
O log do e2e tem `[WebServer] ⨯ Error: The destination stream closed early.` — ruído do `next start` quando uma
navegação é interrompida; nenhum teste falhou.

## Arquivos estáticos

- `public/site/logo-amuleto.png`: cópia sem alteração de `Claude outputs/site-em-construcao/amuleto-logo.png`
  (`cmp` idêntico; 794×761, 3 canais, sem alfa, 303 875 bytes).
- `public/site/logo-amuleto-og.png`: gerado uma vez com o `sharp` do projeto. Comando exato:

  ```bash
  node -e "const sharp=require('sharp');sharp('public/site/logo-amuleto.png').resize({height:540}).png().toBuffer().then(logo=>sharp({create:{width:1200,height:630,channels:3,background:'#ffffff'}}).composite([{input:logo,gravity:'center'}]).removeAlpha().png({compressionLevel:9}).toFile('public/site/logo-amuleto-og.png')).then(i=>console.log(JSON.stringify(i)))"
  ```

  Medido: **1200×630, PNG, 3 canais, sem alfa, 124 386 bytes**. (A primeira tentativa, sem `.removeAlpha()`, saiu
  com 4 canais porque o `composite` acrescenta alfa; refeita com `.removeAlpha()` para cumprir "3 canais".)
  Conferido visualmente: logo centrada em fundo branco.

## Escolhas registradas

- **`mix-blend-multiply`, não cartão branco:** o PNG é preto sobre branco e o fundo do site é areia; com multiply o
  branco some no fundo e o preto fica, sem desenhar a borda de um cartão. O contêiner tem a proporção exata do
  arquivo (`aspect-[794/761]`), então o `fill` + `object-cover` do `ImagemDoSite` não corta nada. Fica para o
  Theo conferir no celular (abaixo).
- **Telefone exibido "(62) 9 9481-7661"**, do formato de `rotuloTelefoneDoZap` (D-28), e não "(62) 99481-7661" como
  a INSTRUCAO §1 escreve: a decisão travada é "nunca escrito à mão", e o site inteiro usa esse desenho. Se o Theo
  quiser o outro, muda-se a função (e o site todo acompanha).
- **`/previa` com canonical e og:url próprios** (`/previa`) além de `noindex, nofollow` — não aponta o canonical
  para a raiz, que hoje é outra página.
- **A raiz sem `revalidate`**: não há dado a renovar. Ao voltar, o `revalidate = 300` volta (está no comentário).

## Ocorrências restantes do nome antigo (com "E")

- `docker/Caddyfile:4` (comentário) — **infra intocada por regra** (INSTRUCAO §3.5); não reescrito.
- `.planning/` (STATE, PROXIMA-SESSAO, quicks antigas) — **narrativa histórica**, preservada; as linhas de presente
  ganharam o nome novo com a nota datada.
- Código, conteúdo, scripts e testes: nenhuma (grep vazio).

## ROADMAP

Conferido com grep: `.planning/ROADMAP.md` não cita o nome por extenso nem afirma o que a raiz mostra — nada ficou
falso; não foi tocado.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] OG image saiu com 4 canais**
- **Found during:** Tarefa 1
- **Issue:** `sharp(...).composite(...)` acrescenta canal alfa; o plano pede 3 canais.
- **Fix:** `.removeAlpha()` antes do `.png(...)`; medido de novo (3 canais, sem alfa).
- **Commit:** `98cfdc1`

**2. [Rule 2 - Documento desatualizado] Domínio "ainda é amassacerrado.com.br" no README e no PROJECT**
- **Found during:** Tarefa 3
- **Issue:** os dois afirmavam no presente que o domínio novo "entra no Passo 2" — já entrou em 30/10 (run
  `41140115505`, commit `c44ef77`). Regra do CLAUDE.md: documento de estado velho é defeito.
- **Fix:** frase corrigida com a evidência e nota datada do que dizia; idem a primeira frase do parágrafo
  correspondente do `.claude/CLAUDE.md`.

**3. [Rule 1 - Afirmação] "nada mais" em `git log origin/main..main`**
- **Found during:** Tarefa 3
- **Issue:** depois do `git fetch`, `origin/main..main` traz também o `c44ef77` (docs de 30/10, nunca publicado).
- **Fix:** os documentos de estado dizem isso com o hash de `origin/main` (`81a0bff`).

**4. Caso a mais em `site-isolamento`:** um teste de sanidade prova que a cerca estreita (exceções vazias) de fato
acusa a leitura da Agenda no grafo de `/previa` — sem ele, a afirmação "a raiz não alcança banco nenhum" poderia
passar por um percorredor que não detecta nada.

## Depois de publicar (Theo)

1. `curl -s https://amuleto.art.br/` traz a logo, o aviso e `wa.me/`, e **não** traz "Um lugar para" nem
   "[nome da rua]".
2. `curl -s https://amuleto.art.br/previa | grep -c noindex` ≥ 1.
3. `/privacidade`, `/gestao` (307 para o login) e `/api/health/*` seguem 200.
4. Abrir no celular: a logo some no fundo areia sem retângulo branco, o texto lê bem, o botão verde cabe.
5. Mandar o link no WhatsApp para ver a prévia com a logo (se mostrar a foto antiga, é cache do WhatsApp — some em
   alguns dias).

Publicar é `git push` e o pipeline verde — **sem migração e sem roteiro de servidor**.

## Known Stubs

Nenhum novo. (O `endereco: ""` de `CONTEUDO_SITE.contato` é slot do dono, anterior, e só aparece em `/previa`.)

## Threat Flags

Nenhuma superfície fora do `<threat_model>` do plano: `/previa` (T-w5l-02, aceito) é a única rota nova e serve o
mesmo conteúdo que estava público até hoje.

## Self-Check: PASSED

- FOUND: components/site/tela-em-construcao.tsx, components/site/site-completo.tsx, app/previa/page.tsx,
  public/site/logo-amuleto.png, public/site/logo-amuleto-og.png, tests/e2e/site-em-construcao.spec.ts
- FOUND: commits `98cfdc1`, `2c66f14` em `git log`
