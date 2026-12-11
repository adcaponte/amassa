---
quick: 261211-guo
status: complete
subsystem: agenda, financeiro (venda e Corrigir), banco
tags: [fichas-de-evento, evento-contratado, agenda, financeiro, migracao, demo-local]
requires: [0037_fichas-de-evento, quick 261211-fa2]
provides:
  - migração 0038_eventos-pela-ficha (automática pelo detector) — tipo_evento ganha 'contratado'; enum local_evento; eventos ganha ficha_evento_id, copia_da_ficha, tema, cliente_id, local, endereco, documento_id (+ 8 checks, unique da venda, 2 índices)
  - /api/health/eventos-ficha
  - lib/agenda/evento-pela-ficha.ts (regra pura: fichas elegíveis, valor sugerido, cópia do dia, parcelas até a véspera)
  - lib/agenda/acoes-contratados.ts (lancarContratado — venda + evento numa transação)
  - aula avulsa lançada por uma ficha, com tema e cópia do dia; 5º tipo "Evento contratado" na folha Lançar
  - folha do contratado (cliente, convidados, local, valor, parcelas, link para a venda); cancelar com venda ativa sempre confirma
  - Corrigir do Financeiro trata a venda do contratado como origem Agenda (DP-10)
affects: [folha Lançar (5 tipos), folha do evento, cartão e grade do mês, Início (agenda de hoje), cancelar data, Corrigir do Financeiro, demonstração local]
key-files:
  created:
    - db/migrations/0038_eventos-pela-ficha.sql
    - db/migrations/meta/0038_snapshot.json
    - app/api/health/eventos-ficha/route.ts
    - lib/agenda/evento-pela-ficha.ts
    - lib/agenda/ficha-para-lancar.ts
    - lib/agenda/acoes-contratados.ts
    - components/amassa/agenda/campos-ficha-da-aula.tsx
    - components/amassa/agenda/campos-contratado.tsx
    - components/amassa/agenda/detalhe-contratado.tsx
    - tests/unit/agenda-evento-pela-ficha.test.ts
    - tests/e2e/eventos-pela-ficha.spec.ts
  modified:
    - db/schema.ts
    - db/migrations/meta/_journal.json
    - db/limpeza/limpeza-geral.sql
    - scripts/{testar-migracoes,provar-limpeza-geral}.mjs
    - scripts/semear-demo.ts
    - lib/agenda/{acoes,acoes-datas,consultas-inicio,consultas-semana,esquemas,ficha-evento,gravacao,semana,textos,textos-fichas,tipos}.ts
    - lib/financeiro/{consultas,gravacao}.ts
    - components/amassa/agenda/{folha-lancar,folha-evento,cartao-evento,grade-do-mes,confirmar-cancelar-data}.tsx
    - components/amassa/inicio/bloco-agenda-de-hoje.tsx
    - app/gestao/(app)/agenda/page.tsx
    - tests/unit/{agenda-esquemas,agenda-semana,arvore-de-rotas,conferir-migracoes-da-imagem,migracoes-pendentes}.test.ts
    - tests/e2e/apoio/semear-fichas.ts
decisions:
  - "Na 0038, todo check que cita 'contratado' compara como texto (tipo::text): o valor novo do enum não pode ser usado na mesma transação do ALTER TYPE … ADD VALUE"
  - "Convidados do contratado moram em eventos.vagas; o valor mora na venda (precoCentavos nulo) — a folha soma as parcelas"
  - "A cópia do dia é sempre recalculada no servidor pela ficha relida (copiaDaFicha); do navegador só chegam a ficha, o total e em quantas vezes"
  - "Parcelas: 1 vez vence na véspera (ou hoje, se a véspera passou); N vezes de hoje à véspera em intervalos iguais, resto na 1ª; evento hoje/passado só de uma vez"
  - "A venda do contratado nasce em aberto, forma Pix, categoria do item inscricao_oficina; a Agenda nunca a cancela — cancelar o evento pede confirmação (vendaVista) e aponta o Financeiro"
  - "PerdasAoCancelar.vendaDoContratado leva também o documentoId, para a confirmação linkar a venda"
metrics:
  completed: 2026-12-11
actuals:
  tokens: 107000   # chars/4 sobre as linhas acrescentadas (428.836 caracteres; ~63% é o 0038_snapshot.json gerado — sem ele, ~39.500)
  tasks: 3
  commits: 5        # 4 de código + o de docs
---

# Quick 261211-guo: Eventos lançados pela ficha e evento contratado (entrega 2 de 4)

**A aula avulsa (ou oficina) passa a poder ser lançada por uma ficha — título, vagas e preço preenchidos, tema
opcional e a cópia do dia congelada no evento — e a folha Lançar ganha o 5º tipo, "Evento contratado":
cliente, convidados, no ateliê ou no local do cliente (com endereço), valor sugerido pela ficha (editável) e a
venda do Financeiro com as parcelas em aberto até a véspera, nascida na mesma transação do evento. O contratado
aparece na Agenda e no Início, nunca no site; cancelá-lo com a venda ativa sempre pede confirmação e diz que a
venda continua no Financeiro; o Corrigir do Financeiro recusa a venda dele como recusa a de inscrição.**

Desenho e decisões do Theo: chat de 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md` (D-01..D-10,
DP-01..DP-12 no PLAN).

## O que foi feito

**Tarefa 1 — banco, regra pura, aula pela ficha (`f0357c0`).** Migração `0038_eventos-pela-ficha` (gerada pelo
`db:generate`, cabeçalho no molde da 0033): `ALTER TYPE tipo_evento ADD VALUE 'contratado'`, enum `local_evento`,
7 colunas novas em `eventos` e 8 checks (ficha ⇔ cópia; ficha e tema só em avulsa/contratado; tema até 80;
contratado completo — cliente, local e venda; dados do contratado só nele; endereço só no local do cliente e até
200), unique da venda e índices de cliente e ficha. Detector: **automática** (unitário + `test:migracoes`
"0037 → 0038 automática"). `/api/health/eventos-ficha` (503 com motivo se a 0038 não estiver aplicada).
Regra pura `lib/agenda/evento-pela-ficha.ts` (+ `resultadoComReceita` em `ficha-evento.ts`). A folha Lançar
da aula ganhou o seletor "Usar uma ficha" (só aula/oficina por pessoa; as de pacote ficam de fora, com a
explicação) e o campo Tema; a folha do evento mostra "Ficha" e "Tema"; o cartão mostra o tema. Tipos, plural,
cores e legenda do contratado na semana, no mês e no Início (no ateliê conta como gente no espaço).

**Tarefa 2 — evento contratado (`a86673f`).** `esquemaLancarContratado` (+ 11 testes) e o sinal `vendaVista`
no cancelar. `lancarContratado` (`exigirUsuario()` na 1ª linha; `umaVezPorEnvio`): fora da transação lê a
configuração financeira, os itens do sistema e a ficha; na transação trava o cliente, confere as parcelas
(`conferirParcelas`), grava a venda (`gravarVenda`, uma linha livre) e o evento com `documento_id`.
`campos-contratado.tsx` (ficha, cliente pelo `SeletorPessoa`, título, tema, horário, convidados, local em
pílulas + endereço, valor sugerido e "pela ficha: R$ X" quando editado, cobrança De uma vez / Parcelado + vezes,
prévia das parcelas pela mesma função do servidor). `detalhe-contratado.tsx` na folha do evento (sem lista de
inscritos nem "Colocar alguém"): cliente, convidados, local, valor, parcelas Recebida / Em aberto / Vencida,
link "Abrir a venda nº N no Financeiro" e o aviso quando a venda foi cancelada lá. Cancelar: a venda ativa entra
nas perdas, a confirmação mostra a frase da DP-09 com o link, o servidor só grava com `vendaVista`. DP-10:
`lancarCorrecaoNaTransacao` e `origensDaAgendaEDasQueimas` olham `eventos.documento_id`.

**Tarefa 3 — demo local e e2e (`20fe9b0`, `50c00da`).** `semear-demo.ts`: duas aulas pela ficha (aquarela com
tema "Inverno na janela", oficina com "Tigelas do cerrado") e dois contratados (aniversário no ateliê de uma
vez; empresa no local do cliente, endereço inventado, em 3 vezes), cópia por `copiaDaFicha()`, parcelas por
`planejarCobrancaDoContratado`, resumo final com as contagens novas. E2E `eventos-pela-ficha.spec.ts`, 4 testes:
(a) aula pela ficha com tema e a cópia no banco; (b) contratado parcelado em 3 pela ficha de aniversário —
prévia até a véspera, folha com 3 parcelas em aberto, link para o Caixa, sem Corrigir; (c) o contratado não
aparece no HTML de `/previa`, a aula pública do mesmo dia aparece; (d) cancelar com a venda ativa confirma, diz
que a venda continua e não a cancela.

## Verificação (comandos rodados de fato)

- `npm run verificar` — **exit 0**: lint limpo, `tsc` limpo, `verificar-acoes` "139 ação(ões) conferida(s), 0
  violações", Vitest **165 arquivos, 3687 testes**, `test:migracoes` "Todas as afirmações passaram." (com a
  `conferirEventosPelaFicha`, 15 rotas de saúde, limpeza geral 53 tabelas).
- Verify da Tarefa 2: `npx vitest run` de agenda-esquemas, agenda-evento-pela-ficha, financeiro-correcao e
  site-isolamento — 4 arquivos, 147 testes; `grep -c "exigirUsuario()" lib/agenda/acoes-contratados.ts` = 2
  (comentário + a 1ª linha da ação).
- `test:migracoes` rodado à parte duas vezes na Tarefa 1 (exit 0 nas duas).
- **E2E — UMA invocação, rodada pelo orquestrador** (com o `next dev` do Theo parado):
  `npm run test:e2e -- --grep "eventos pela ficha|agenda lancamento|agenda cancelamento"` → **111 passed, 0
  failed (exit 0)**, com (a)–(d) nos dois projetos (desktop e celular).

## Pendente — aguarda o "pode" do Theo

- **`npm run db:migrate` no banco LOCAL e `npm run semear-demo -- --limpar` NÃO foram rodados** (o primeiro foi
  recusado pela checagem do modo automático; o orquestrador manteve os dois à espera da aprovação do dono).
  Enquanto a 0038 não estiver no banco local, as telas da Agenda do `next dev` leem colunas que não existem
  (`tema`, `local`, `copia_da_ficha`…) e falham; `/api/health/eventos-ficha` local responde 503 com o motivo.
  O bloco novo do semeador (`criarEventosPelaFicha`) só roda depois disso — se falhar, é o primeiro lugar a olhar.
- **Push**: nada foi enviado. `git log origin/main..main` = os 4 commits de código + o de docs;
  `curl https://amuleto.art.br/api/health/eventos-ficha` = 404 (11/12). Com o push, o pipeline faz o backup e
  aplica a 0038 (automática pelo detector).

## Deviations from Plan

1. **[TDD] Tarefa 1 num commit só.** Testes e código entraram juntos no `feat` (`f0357c0`), sem commit de RED
   separado; o plano admite, registrando.
2. **[Rule 3] Arquivos fora das listas do plano:** `lib/agenda/ficha-para-lancar.ts` (auxiliar de servidor sem
   diretiva — lê ficha, saldos do Estoque e taxa para a cópia; usado por `lancarAvulsa` e `lancarContratado`
   depois do `exigirUsuario()`), `scripts/provar-limpeza-geral.mjs` (a consulta da rota de saúde nova — sem ela a
   prova da limpeza não conhece a rota).
3. **[Rule 2] Acréscimos pequenos:** `vendaDoContratado.documentoId` (para o link na confirmação de cancelar);
   título e toast próprios do cancelamento do contratado; `DICA_TIPO_CONTRATADO` e `toastContratadoLancado`
   (o toast diz o número da venda); o e2e (d) do cancelamento, além dos (a)–(c) do plano.
4. **Demo:** a venda entra pelo caminho de venda que o semeador já usa (`lancarDocumento`), não pelo
   `gravarVenda`; os estados do Estoque vêm do `valorarMovimento` em memória do próprio semeador (o plano
   permitia). Ainda não executado (ver Pendente).
5. **E2E:** dias reservados 90 + caso×4 + projeto (90–103), dentro da janela de 6 meses do site e longe dos
   outros arquivos.
6. `lib/agenda/publico/consultas.ts` não foi tocado: o site já filtra por `publico = true` e o contratado nasce
   `publico: false` (o e2e (c) prova pelo HTML).

## Known Stubs

Nenhum.

## Threat Flags

Nenhuma superfície fora do `<threat_model>`: a ação nova tem `exigirUsuario()` na 1ª linha e Zod no servidor;
parcelas e cópia recalculadas no servidor (T-guo-02, T-guo-03); envio idempotente (T-guo-06); o contratado nunca
é público (check + `publico: false` + e2e (c)).

## Self-Check: PASSED

Arquivos criados conferidos no disco (migração, rota de saúde, módulo puro, ação, três componentes, testes).
Commits `f0357c0`, `a86673f`, `20fe9b0`, `50c00da` presentes em `git log`.
