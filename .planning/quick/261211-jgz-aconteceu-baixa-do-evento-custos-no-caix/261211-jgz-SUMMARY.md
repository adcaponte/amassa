---
quick: 261211-jgz
subsystem: agenda, estoque, financeiro
tags: [eventos, baixa, previsto-x-realizado, numeros, migracao-0039]
status: complete
completed: 2026-12-11
key-files:
  created:
    - db/migrations/0039_baixa-de-eventos.sql
    - app/api/health/baixa-eventos/route.ts
    - lib/agenda/baixa-do-evento.ts
    - lib/agenda/acoes-baixa.ts
    - lib/agenda/consultas-baixa.ts
    - components/amassa/agenda/folha-baixa-do-evento.tsx
    - components/amassa/agenda/resultado-do-evento.tsx
    - tests/unit/agenda-baixa-do-evento.test.ts
    - tests/e2e/baixa-do-evento.spec.ts
  modified:
    - db/schema.ts
    - lib/agenda/consultas-semana.ts
    - lib/agenda/consultas-inicio.ts
    - lib/agenda/acoes-datas.ts
    - lib/financeiro/gravacao.ts
    - lib/estoque/pedidos.ts
    - lib/estoque/gravacao.ts
    - components/amassa/agenda/folha-evento.tsx
    - components/amassa/agenda/numeros-da-agenda.tsx
    - components/amassa/inicio/bloco-agenda-de-hoje.tsx
    - app/gestao/(app)/agenda/page.tsx
    - scripts/semear-demo.ts
    - scripts/testar-migracoes.mjs
    - scripts/provar-limpeza-geral.mjs
    - db/limpeza/limpeza-geral.sql
    - tests/e2e/apoio/semear-fichas.ts
    - tests/e2e/agenda-numeros.spec.ts
---

# Quick 261211-jgz: "Aconteceu: dar baixa" (eventos, entrega 3 de 4) Summary

**Baixa do evento em uma transação, uma vez só:** pessoas que vieram, material consumível saindo do Estoque
(destino `aula`, `evento_id`), outros custos virando contas a pagar em "Custos de eventos" (Pix, vencendo no dia
da baixa, em aberto, ligadas em `despesas_do_evento`); a folha do evento baixado mostra previsto × realizado; o
Início lista "Falta dar baixa"; Números ganha "Eventos com baixa" por tipo. Migração `0039_baixa-de-eventos`
(automática pelo detector).

## Commits

| Tarefa | Commit | O quê |
|---|---|---|
| 1 | `b8a2658` | 0039 (colunas de baixa em `eventos`, `movimentacoes_estoque.evento_id`, `despesas_do_evento`, categoria `custos_evento`), `/api/health/baixa-eventos`, módulo puro, `esquemaDarBaixa`, `darBaixaNoEvento` (`exigirUsuario()` na 1ª linha), folha da baixa |
| 2 | `fb53b5a` | `previstoXRealizado`, `resultadoPorTipoDoMes`, `consultas-baixa.ts` (uma consulta por fonte, `inArray`), `resultado-do-evento.tsx`, `cancelarData` recusa depois da baixa, correção no Caixa herda o vínculo (DP-08), "Falta dar baixa" no Início, bloco "Eventos com baixa" em Números |
| 3 | `fe7e0c8` | demonstração local: oficina pela ficha com baixa feita + aniversário contratado passado sem baixa |
| 3 | `575d2e7` | e2e `baixa-do-evento.spec.ts` + auxiliares em `semear-fichas.ts`; `agenda-numeros.spec.ts` ajustado (DP-11) |
| 3 (orquestrador) | `7ade482` | correção do auxiliar do e2e: `quantidade_milesimos::int` (o `pg` devolvia `"-2000"` como texto) |

## Comandos rodados (resultado)

- RED visto: Tarefa 1 (7 falhas, módulo ausente); Tarefa 2 (7 falhas | 12 ok) antes das funções puras.
- Verificação da Tarefa 2: `npx vitest run` dos 4 arquivos → 90 passed; `tsc`, `lint`, `verificar-acoes` limpos.
- `npm run verificar` → **exit 0**: 166 arquivos, **3717 testes**; `verificar-acoes` 140 ações, 0 violações;
  `test:migracoes` "Todas as afirmações passaram" (limpeza geral: 54 tabelas, 10 casos).
- E2E (pelo orquestrador, com o servidor do Theo parado):
  1. `npm run test:e2e -- --grep "baixa do evento|eventos pela ficha|agenda cancelamento|agenda numeros|inicio agenda de hoje"`
     → **103 passed, 2 failed** (os dois projetos em `baixa-do-evento.spec.ts:93`: o auxiliar devolvia a quantidade
     como texto). Corrigido em `7ade482`.
  2. `npm run test:e2e -- --grep "baixa do evento"` → **87 passed, 0 failed**.
- Banco LOCAL (orquestrador): `npm run db:migrate` e `semear-demo -- --limpar` ok — 1 evento com baixa, 1 falta
  dar baixa, 1 saída de Estoque, 2 contas a pagar.

## Deviations from Plan

1. **[Processo] Tarefa 1 em um commit só** — os testes foram escritos antes e vistos falhando, mas entraram junto
   com a implementação.
2. **[Rule 3] `tests/unit/estoque-categoria-de-material.test.ts`** (fora do plano) passou a esperar a lista nova de
   categorias de material com `custos_evento`.
3. **[Rule 1] Cabeçalho de `lib/agenda/numeros.ts`** — o teste de pureza de `agenda-numeros.test.ts` recusa a palavra
   "custo"; a frase nova do DP-11 diz "receita, gastos e sobra" para o teste ficar intacto, como o plano pede.
4. **[Rule 1] `tests/e2e/agenda-numeros.spec.ts`** (fora do plano) afirmava "nenhum R$ na aba inteira", o que o
   DP-11 desmente: agora vale só nos quadros e nas barras, e confere que `numeros-eventos` aparece (frase antiga
   preservada com "*Até a quick 261211-jgz*").
5. **[Rule 2] Largura no celular** — `min-w-0`/`max-w-full` no bloco "Eventos com baixa" para a tabela rolar dentro
   dele sem alargar a página (entrou no commit do e2e).
6. **[Rule 1] Auxiliar do e2e** (orquestrador, `7ade482`) — `quantidade_milesimos::int`.
7. Demonstração: a oficina com baixa fica em `dia(-3)`; nos 3 primeiros dias do mês ela cai no mês anterior e
   Números do mês mostra o estado vazio.

## Estado de produção (medido em 11/12/2026, noite)

- Entrega 2 (0038) publicada hoje pelo orquestrador: push `7b4b9c9..10d4d6b`, pipeline `48837321922` (resultado
  pendente quando medido); `curl https://amuleto.art.br/api/health/eventos-ficha` = 404 ainda.
- Entrega 3 (esta): **NÃO publicada** — `git log origin/main..main` lista `b8a2658`, `fb53b5a`, `fe7e0c8`,
  `575d2e7`, `7ade482` (antes do commit de docs); `curl …/api/health/baixa-eventos` = 404.

## Self-Check: PASSED

Arquivos criados conferidos no disco; commits `b8a2658`, `fb53b5a`, `fe7e0c8`, `575d2e7`, `7ade482` no `git log`.
