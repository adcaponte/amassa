---
phase: quick
plan: 261215-0og
subsystem: indicacoes (site público + gestão)
status: complete
tags: [indicacoes, site, isr, middleware, migracao-0041, cliques, fotos]
requires:
  - migração 0002 (hoje_brasilia, tocar_atualizado_em)
  - cerca do site (tests/unit/site-isolamento.test.ts) e árvore de rotas
  - pipeline das fotos de orçamento (lib/orcamentos/fotos.ts) e reduzir-no-navegador
provides:
  - página pública /indicacoes (estática, ISR 300 s, indexável, no sitemap)
  - gestão /gestao/indicacoes (item do menu lateral depois de Portfólio)
  - contador de cliques POST /api/indicacoes/clique (sem dado de quem clicou)
  - 308 dos endereços com acento e maiúscula para /indicacoes (middleware)
  - botão "Nossas indicações" na raiz em construção
  - migração 0041_indicacoes (automática pelo detector)
affects:
  - middleware.ts (matcher com duas finalidades)
  - limpeza geral (58 tabelas; indicações FICAM; Roteiro 24 B17/B19 preservam fotos-orcamentos/indicacoes)
  - scripts/testar-site-sem-banco.mjs (três rotas)
tech-stack:
  added: []
  patterns:
    - "falha de leitura com dois destinos: estado indisponível no next build (NEXT_PHASE), lança em execução (ISR mantém a última versão boa)"
    - "escrita pública isolada num arquivo próprio (quarta exceção da cerca) para provar que a página nunca a alcança"
    - "remoção adiada até o fim do aviso com Desfazer (molde dos Lembretes, uma pendente por vez)"
key-files:
  created:
    - db/migrations/0041_indicacoes.sql
    - lib/indicacoes/regras.ts
    - lib/indicacoes/esquemas.ts
    - lib/indicacoes/textos.ts
    - lib/indicacoes/acoes.ts
    - lib/indicacoes/consultas.ts
    - lib/indicacoes/caminho-fotos.ts
    - lib/indicacoes/foto.ts
    - lib/indicacoes/urls.ts
    - lib/indicacoes/publico/consultas.ts
    - lib/indicacoes/publico/cliques.ts
    - lib/indicacoes/publico/regras.ts
    - lib/indicacoes/publico/rotas.ts
    - lib/rotas/redirecionamento-das-indicacoes.ts
    - app/indicacoes/page.tsx
    - app/gestao/(app)/indicacoes/page.tsx
    - app/api/indicacoes/clique/route.ts
    - app/api/indicacoes/fotos/[id]/route.ts
    - app/gestao/api/indicacoes/fotos/[id]/route.ts
    - app/api/health/indicacoes/route.ts
    - components/site/indicacoes/
    - components/amassa/indicacoes/
    - tests/e2e/site-indicacoes.spec.ts
    - tests/e2e/gestao-indicacoes.spec.ts
    - tests/e2e/apoio/semear-indicacoes.ts
  modified:
    - db/schema.ts
    - middleware.ts
    - conteudo/site.ts
    - components/site/tela-em-construcao.tsx
    - app/page.tsx
    - app/sitemap.ts
    - lib/navegacao/itens.ts
    - scripts/testar-migracoes.mjs
    - scripts/provar-limpeza-geral.mjs
    - scripts/testar-site-sem-banco.mjs
    - scripts/semear-demo.ts
    - db/limpeza/limpeza-geral.sql
    - docs/operacao/24-limpeza-geral.md
    - scripts/backup.sh
    - scripts/restaurar.sh
decisions:
  - "Redirecionamentos com acento/maiúscula no middleware (oito caminhos nomeados no matcher, sem coringa), não em redirects() — o roteador do Next compara sem diferenciar maiúscula e faria laço"
  - "O contador de cliques é a quarta exceção nomeada da cerca do site, separado da leitura pública"
  - "/indicacoes sai no estado indisponível no next build sem banco; em execução, falha de leitura lança para o ISR manter a última versão boa"
  - "Foto da indicação quadrada 480 px, ampliada quando menor; mora em fotos-orcamentos/indicacoes e o Roteiro 24 passa a preservá-la"
  - "Remover espera o fim do aviso de 7 s com Desfazer; o Desfazer da edição não restaura a foto"
metrics:
  duration: "~8h40 de relógio (00:53 a 09:33 de Brasília, 15/12/2026), quase tudo e2e e o computador dormindo na varredura 1"
  completed: 2026-12-15
actuals:
  tokens: 136000   # chars/4 sobre as linhas acrescentadas no diff 4a5ca53..12778c3; ~62500 sem o snapshot gerado 0041_snapshot.json (~73600)
  tasks: 4
  commits: 7       # 5 do executor + 12778c3 do orquestrador + este de docs
---

# Quick 261215-0og: Indicações — página pública `/indicacoes`, gestão, contador de cliques e botão na raiz Summary

**A página pública `/indicacoes` (estática, ISR de 5 min, indexável) com filtro por tipo, cupom que copia e beacon de clique; a gestão em `/gestao/indicacoes` (criar, editar, foto quadrada, mostrar no site, subir/descer, remover com Desfazer, cliques de 30 dias); 308 dos endereços com acento e maiúscula; "Nossas indicações" na raiz em construção; migração `0041_indicacoes`, automática pelo detector. Feito no `main` local; NÃO publicado no momento deste commit.**

Briefing: `Claude outputs/indicacoes/BRIEFING.md` (Theo, 15/12/2026) e o protótipo `Claude outputs/indicacoes/prototipo.html`.

## Commits

| Tarefa | Commit | O quê |
|---|---|---|
| 1 | `c8ff86a` | 0041, saúde, `test:migracoes`, limpeza (58 tabelas), regra pura e esquemas, gestão com a folha "Nova indicação", item no menu, `/indicacoes` ISR, sitemap |
| 2 | `93fc7bd` | editar/mostrar/mover/remover (5 ações, `exigirUsuario()` na 1ª linha de cada), foto quadrada, rotas do byte (pública e gestão), números do topo, Desfazer, Roteiro 24 B17/B19, backup/restaurar |
| 3 | `68a7991` | contador de cliques (quarta exceção da cerca), chips, cupom, beacon, botão na raiz, 308 no middleware, `testar-site-sem-banco` com `/indicacoes` |
| 4 | `7b733fd` | demonstração local (seis inventadas, duas com foto, cliques de 40 dias) |
| 4 | `a133031` | e2e: `site-indicacoes`, `gestao-indicacoes`, `site-em-construcao` (j), `polimento-site` |
| conserto | `12778c3` (orquestrador) | e2e: reordenar tolera linhas de outros testes entre as duas; título do caso (f) dentro dos 70 caracteres do banco |

## Verificação (com evidência)

- **`npm run verificar` exit 0** (executor, antes de `a133031`): lint e `tsc` limpos; `verificar-acoes` 155 ações, 0 violações; 173 arquivos, **3901 testes**; `test:migracoes` com "conferirIndicacoes: … ok", detector "0040 → 0041 automática; 0041 → nenhuma", "Limpeza geral provada: 58 tabelas, 10 casos." e "Todas as afirmações passaram."
- **`npm run test:site-sem-banco`**: "Todas as etapas passaram." — `/`, `/previa` e `/indicacoes` com 200 e o MESMO HTML com o Postgres parado; a raiz tem `href="/indicacoes"`.
- **Build sem banco (a única build avulsa):** `DATABASE_URL="postgresql://ninguem:nada@127.0.0.1:9/nada" npm run build` → exit 0, `○ /indicacoes 5m 1y`, e `.next/server/app/indicacoes.html` contém `data-testid="indicacoes-indisponivel"`.
- **e2e (orquestrador):**
  - Varredura completa nº 1: o computador dormiu no meio (7,6 h) — 1724 passed, 34 failed — **descartada como inválida**.
  - Varredura completa nº 2 (acordado, 13,9 min): **1784 passed, 8 failed, 11 skipped, 46 did not run**. Falhas: `gestao-indicacoes` (d) reordenar ×2 (o teste supunha as duas linhas vizinhas na ordem global; testes paralelos inserem linhas entre elas) e `site-indicacoes` (f) ×2 (título acima do check de 70 caracteres do banco) — as duas corrigidas em `12778c3`; `autenticacao.spec.ts:84` "sexta tentativa" ×2 e `cotacoes-categorias.spec.ts:293` "identificador malformado" ×2 — **pré-existentes**: falham igual em `d5420ef` (o commit antes desta quick), rodadas lá: 3 failed, 84 passed.
  - Depois do conserto, `--grep "indicacoes|site em construcao|polimento site|sexta tentativa|identificador malformado em"`: **154 passed, 5 failed** — as 4 pré-existentes e `gestao-indicacoes` (a) desktop uma vez (o cupom veio `null` do banco). Em seguida `--grep "criar pela tela: dica da loja" --repeat-each 4`: **93 passed** (8/8 repetições do (a)) — registrado como intermitente de causa desconhecida (item aberto, abaixo).
- **Banco local:** `npm run db:migrate` OK; `npm run semear-demo -- --limpar` OK (orquestrador).
- **Conferência local no navegador (orquestrador):** `/indicacoes` 200; `/indica%C3%A7%C3%B5es`, `/indicac%CC%A7o%CC%83es`, `/indicacoes/` e `/Indicacoes` → 308 para `/indicacoes`, com a query; a raiz tem `href="/indicacoes"` "Nossas indicações"; a 375 px a raiz tem `scrollWidth` 375, os dois botões com 44 px de altura, "Nossas indicações" contornado em barro; a gestão mostra a demo (5 no site, 1 escondida, 300 cliques).
- **Produção, no momento deste commit (15/12/2026 ~12h40 UTC):** `git log origin/main..main` = `d5420ef`, `4a5ca53`, `c8ff86a`, `93fc7bd`, `68a7991`, `7b733fd`, `a133031`, `12778c3`; `curl https://amuleto.art.br/api/health/indicacoes` = **404** (`/api/health/portfolio` = 200); `gh run list`: último run `49149140560` (13/12, success). **NÃO publicado.** Publicar foi autorizado pelo Theo no chat ("pode publicar as indicações"); quem publica e mede de fora é o orquestrador, logo depois deste commit — o pipeline aplica a 0041 depois do backup.

## Deviations from Plan

### Auto-fixed / decisões do executor

1. **[Rule 3] `tests/unit/contraste.test.ts`** (fora da lista do plano): o sitemap passou a ter três entradas.
2. **`tests/unit/redirecionamentos-antigos.test.ts`**: `/indicacoes` em `ROTAS_PUBLICAS_DO_SITE_ONDA_1` (sem colisão com caminho antigo).
3. **TDD fora de ordem:** os testes de `regras`, `esquemas`, `foto-e-caminho` e `redirecionamento-das-indicacoes` foram escritos junto ou logo depois do módulo; não há commits RED separados.
4. **Antecipados para a Tarefa 1:** `fotoIdDoCaminho` e `lerFotoPublicaDaIndicacao`.
5. **Sem trava de tabela ao criar:** dois cadastros no mesmo instante podem empatar na `ordem`; o desempate (mais nova, depois id) resolve, e o primeiro subir/descer renumera a lista.
6. **[Rule 1] Prova do gatilho em `test:migracoes`:** `now()` é fixo dentro da transação; o update passa `atualizado_em = '2020-01-01'` e a prova confere que o gatilho o devolve a `now()`.
7. **O interruptor "Mostrar no site" da FOLHA é só campo** (grava no "Gravar", sem aviso próprio), como no protótipo; só o da LINHA dá "Aparece no site." / "Escondida do site." com Desfazer.
8. **Roteiro 24:** dizia 47 tabelas enquanto a limpeza já estava em 56 (as quicks de 10 a 13/12 não o atualizaram); a linha datada nova diz 58 e aponta para o cabeçalho de `db/limpeza/limpeza-geral.sql`, em vez de reconstruir o meio. B17 e B19 conferidos numa pasta de rascunho.
9. **[Rule 1] `esquemas.ts`:** tipo de `conferirFoto` com `arquivo?` opcional (o `tsc` acusou).
10. A rota do clique confere o id por forma de uuid (regex), não pelo `uuid()` estrito do Zod; na gestão, "primeira/última" (que desabilitam Subir/Descer) contam só as linhas na tela.

### Do orquestrador

- `12778c3`: os dois testes e2e acima (premissa falsa de vizinhança na ordem global; título acima de 70 caracteres).

## Textos escritos sem o dono (para o Theo revisar)

- **Site (`conteudo/site.ts`):** `naoCopiou` "não deu para copiar"; `indisponivel` "Não deu para carregar as indicações agora. Atualize a página em alguns instantes."; `rotuloDaLogo` "`${MARCA.nomeEmFrase}`, página inicial".
- **Índice do Início:** "Links que a casa recomenda, na página pública de indicações".
- **Gestão (`lib/indicacoes/textos.ts`):** "Cole o link, dê um nome e escolha o tipo. O resto é opcional."; "Trocar a foto", "Tirar a foto", "Manter a foto de antes", "A foto sai ao gravar.", "Preparando a foto…", "Gravando…"; "Indicação criada. Ela fica escondida do site."; "Desfeito."; "1 clique"; as frases de campo (link longo, nome/frase/tipo acima do limite, "Escolha um tipo ou crie um novo.", formato do cupom, "Escolha a foto antes de gravar, ou deixe sem foto.", "Não deu para preparar essa foto. Tente outra (JPEG, PNG, WebP ou HEIC) ou grave sem foto."); as falhas genéricas "… Atualize a página e tente de novo" (id, foto, mover, formulário, ligar/desligar); "Essa indicação não existe mais. A lista foi atualizada."; "Não deu para salvar. Confira a conexão e tente de novo."; "Não deu para remover. A indicação voltou para a lista; tente de novo."; as das rotas da foto ("Foto não encontrada.", "Não deu para abrir a foto agora. Tente de novo em instantes.", "Entre na gestão para ver a foto."); a tela de erro ("Não deu para carregar as indicações", "Confira a conexão e tente de novo. Se continuar, as indicações do site seguem no ar enquanto isso.", "Tentar de novo") e "Ver no site".

## Itens abertos

- **Intermitente:** `gestao-indicacoes` (a) no desktop falhou uma vez com o cupom `null` no banco; 8/8 repetições seguintes passaram. Causa desconhecida (hipótese não medida: o `fill` do cupom antes da hidratação do campo).
- **Pré-existentes, fora desta quick:** `autenticacao.spec.ts:84` ("sexta tentativa") e `cotacoes-categorias.spec.ts:293` ("identificador malformado") falham igual em `d5420ef`.
- **Primeira visita depois do deploy:** a imagem é construída sem banco, então `/indicacoes` nasce "indisponível" e a primeira visita dispara a revalidação que a preenche (aceito no D-03).

## Known Stubs

Nenhum. (O estado "indisponível" de `/indicacoes` no build sem banco é desenho do D-03, não stub.)

## Threat Flags

Nenhuma superfície fora do `<threat_model>` do plano: as três rotas públicas novas (`/indicacoes`, `/api/indicacoes/clique`, `/api/indicacoes/fotos/[id]`) e a autenticada (`/gestao/api/indicacoes/fotos/[id]`) estão nomeadas na árvore de rotas e na cerca do site.

## Self-Check: PASSED

- Arquivos: `db/migrations/0041_indicacoes.sql`, `lib/indicacoes/acoes.ts`, `lib/indicacoes/publico/cliques.ts`, `app/api/indicacoes/clique/route.ts`, `lib/rotas/redirecionamento-das-indicacoes.ts`, `tests/e2e/site-indicacoes.spec.ts`, `tests/e2e/gestao-indicacoes.spec.ts` — todos existem.
- Commits: `c8ff86a`, `93fc7bd`, `68a7991`, `7b733fd`, `a133031`, `12778c3` — todos no `git log`.
