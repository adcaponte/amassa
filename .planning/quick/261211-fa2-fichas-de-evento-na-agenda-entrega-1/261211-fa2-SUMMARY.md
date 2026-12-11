---
quick: 261211-fa2
status: complete
subsystem: agenda, estoque (só leitura), financeiro (só leitura), banco
tags: [fichas-de-evento, precificacao, agenda, migracao, demo-local]
requires: [0036_categorias-de-material, custo médio do Estoque (lib/estoque/custo.ts), taxa do cartão (configuracao_financeira)]
provides:
  - tabelas fichas_evento, ficha_evento_materiais e ficha_evento_custos (migração 0037_fichas-de-evento, automática pelo detector)
  - /api/health/fichas-evento
  - lib/agenda/ficha-evento.ts (regra pura: receita por modelo, custos, taxa, sobra, margem, ponto de equilíbrio, tabela)
  - custoDaQuantidadeCentavos em lib/estoque/custo.ts (custo de uma quantidade pelo custo médio de agora)
  - aba "Fichas" na Agenda (6 abas, 3 + 3 no celular), editor /gestao/agenda/fichas/nova e /gestao/agenda/fichas/<id> com resultado ao vivo
affects: [abas da Agenda (6), esqueleto da Agenda, limpeza geral (53 tabelas), demonstração local]
key-files:
  created:
    - db/migrations/0037_fichas-de-evento.sql
    - db/migrations/meta/0037_snapshot.json
    - app/api/health/fichas-evento/route.ts
    - app/gestao/(app)/agenda/fichas/nova/page.tsx
    - app/gestao/(app)/agenda/fichas/[id]/page.tsx
    - app/gestao/(app)/agenda/fichas/{loading,error}.tsx
    - lib/agenda/{ficha-evento,esquemas-fichas,textos-fichas,consultas-fichas,acoes-fichas}.ts
    - components/amassa/agenda/{lista-fichas,editor-ficha-evento,resultado-ficha-evento,confirmar-apagar-ficha}.tsx
    - tests/unit/agenda-ficha-evento.test.ts
    - tests/unit/agenda-esquemas-fichas.test.ts
    - tests/e2e/fichas-evento.spec.ts
    - tests/e2e/apoio/semear-fichas.ts
  modified:
    - db/schema.ts
    - db/migrations/meta/_journal.json
    - db/limpeza/limpeza-geral.sql
    - scripts/provar-limpeza-geral.mjs
    - scripts/testar-migracoes.mjs
    - scripts/semear-demo.ts
    - lib/estoque/custo.ts
    - lib/agenda/{abas,textos}.ts
    - components/amassa/agenda/{abas-da-agenda,a-receber}.tsx
    - app/gestao/(app)/agenda/{page,loading}.tsx
    - tests/unit/{estoque-custo,agenda-abas,migracoes-pendentes,conferir-migracoes-da-imagem,arvore-de-rotas}.test.ts
    - tests/e2e/agenda-no-site.spec.ts
decisions:
  - "Ficha sem a coluna de 'vagas mínimas' para o pacote: o pacote tem 'até N pessoas' e o extra por pessoa a mais; o mínimo só existe no por pessoa (D-04)"
  - "Material durável (pincel, avental) entra dividido pelos usos; o check do banco exige durável ⇔ usos (2..100000)"
  - "O mesmo item não se repete na ficha (unique por ficha + item); a tela recusa antes, no campo"
  - "Apagar ficha usada num evento (futuro, entrega 2) devolve 'arquive em vez de apagar' pelo 23503; hoje nada referencia a ficha"
  - "Na tabela do resultado, as colunas Receita e Custos somem abaixo de @sm (container); fica Pessoas e Sobra"
metrics:
  completed: 2026-12-11
actuals:
  tokens: 135000
  tasks: 3
  commits: 7
---

# Quick 261211-fa2: Fichas de evento na Agenda (entrega 1 de 4)

**A Agenda ganhou a aba "Fichas": cada tipo de evento (aula avulsa, oficina, aniversário, evento contratado)
tem uma ficha com o preço (por pessoa com mínimo opcional, ou pacote até N pessoas com valor por pessoa a mais),
o material tirado do Estoque pelo custo médio de agora (durável dividido pelos usos), outros custos por evento
ou por pessoa e o meio de pagamento estimado (taxa do cartão do Financeiro). O painel ao lado mostra, ao vivo,
a conta com a turma lotada (receita, material, outros custos, taxa, sobra, sobra por pessoa, margem), "se paga a
partir de N pessoas" e a tabela por número de pessoas. Arquivar, desarquivar e apagar com confirmação.** A ficha
só LÊ Estoque e Financeiro; não grava neles. Tudo foi feito no `main` local e **não foi publicado**.

## Commits

| Commit | O quê |
|---|---|
| `6ecb3ea` | Tabelas `fichas_evento`, `ficha_evento_materiais`, `ficha_evento_custos` (migração `0037_fichas-de-evento`), `/api/health/fichas-evento`, `TABELAS_ESPERADAS` e `conferirFichasEvento` no `test:migracoes`, detector com a 0037, limpeza geral (53 tabelas) |
| `1275ec0` | Regra pura `lib/agenda/ficha-evento.ts`, `custoDaQuantidadeCentavos`, esquema Zod, textos + testes unitários |
| `3b2edf0` | Servidor (consultas, Server Actions com `exigirUsuario()` na 1ª linha) e telas: aba Fichas, lista, editor, resultado, apagar com confirmação; teste das seis abas |
| `4905df4` | Demonstração local: 3 materiais de aula e as 4 fichas do plano |
| `fb81c3a` | Correção: o foco da linha nova de custo/material só depois de ela existir (achado pelo e2e) |
| `c55e817` | e2e `tests/e2e/fichas-evento.spec.ts` (3 testes × 2 projetos) e `tests/e2e/apoio/semear-fichas.ts` |

## Migração 0037 e a classificação

- `0037_fichas-de-evento.sql` faz CREATE TYPE ×3 (`tipo_ficha_evento`, `modelo_preco_ficha`, `base_custo_ficha`),
  CREATE TABLE ×3, checks, índices, FKs, o gatilho `tocar_atualizado_em_fichas_evento` e o `grant` para
  `amassa_app`. É só aditiva.
- `classificarSql` devolve `{"destrutiva":false,"motivos":[]}`. Provas:
  - unitário: `tests/unit/migracoes-pendentes.test.ts`, "a 0037_fichas-de-evento.sql é automática";
  - `test:migracoes`: banco parado na 0036 → só a 0037, automática; na 0037 → nenhuma.
- O push aplica a 0037 pelo pipeline (Roteiro 27), depois do backup.
- FKs:
  - `ficha_evento_materiais` e `ficha_evento_custos` → `fichas_evento` ON DELETE CASCADE. Apagar a ficha leva
    as linhas junto; a confirmação diz quantas. Provado no `test:migracoes`.
  - `ficha_evento_materiais.item_id` → `itens_catalogo` (sem cascade: um item usado numa ficha não some).
  - `fichas_evento.criado_por` → `usuarios` ON DELETE SET NULL.
- Checks do banco provados no `test:migracoes`, rodando como `amassa_app`:
  - a coerência do modelo (pacote sem preço por pessoa, por pessoa sem pacote; com `is not null` explícito,
    ver Desvios);
  - vagas 1..999, nome sem branco, durável ⇔ usos;
  - item repetido → 23505, item que não existe → 23503, custo 0 recusado;
  - o gatilho do `atualizado_em`.
- Limpeza geral: as três tabelas entram em APAGA (38 de 53), provado em `scripts/provar-limpeza-geral.mjs`.

## Desvios do plano

- **[Regra 1] Buraco de NULL no check de coerência.** O check `fichas_evento_modelo_coerente` gerado deixava
  passar NULL, porque comparação com NULL não reprova um CHECK. Agora tem `is not null` explícito. A migração
  foi regerada antes do commit, e o `test:migracoes` prova "por pessoa sem preço" e "pacote sem extra".
- **[Regra 1] Foco roubado no editor (`fb81c3a`).**
  - Achado: a 2ª invocação do e2e falhou no (b) do celular com a sobra R$ 680,00 em vez de R$ 500,00: a
    Monitora (R$ 15,00 por pessoa) não entrou na conta. Na 1ª invocação o mesmo (b) tinha passado nos dois
    projetos.
  - Causa provável: o `requestAnimationFrame` que focava a descrição da linha nova podia chegar enquanto o
    valor já estava sendo digitado. A causa não foi provada; a correção remove o mecanismo.
  - Correção: o foco agora acontece num efeito depois do commit, e a chave da linha nova é gerada fora do
    updater do `setState`.
  - No teste: o auxiliar espera a linha existir, confere o foco e confere descrição, valor e base depois de
    preencher.
- **[Regra 3] Seletor do teste (a).** `getByTestId("aba-fichas")` achou dois elementos na 1ª invocação. Durante
  o streaming, as abas resolvidas ficam escondidas ao lado do fallback do Suspense (padrão de antes desta quick:
  `page.tsx` tem `<Suspense fallback={<AbasDaAgenda …/>}>`). Não há abas duplicadas visíveis. O teste agora
  olha só o `abas-da-agenda` visível.
- **Três invocações do e2e em vez de uma** (o plano pedia uma; o CLAUDE.md permite repetir para corrigir). As
  duas repetições usaram `--grep "fichas de evento"`, porque o teste das seis abas já tinha passado na 1ª.
- `lib/agenda/textos-fichas.ts` nasceu na Tarefa 1, não na 2: a regra e o esquema já precisavam das frases.
- A Tarefa 1 tem `tdd="true"`, mas testes e código foram escritos juntos e entraram no mesmo commit, sem o par
  test/feat separado. Os testes cobrem todos os casos do `<behavior>`.
- `consultas-fichas.ts` junta o item do catálogo (nome, código, unidade) na leitura dos materiais, para o editor
  e a lista não precisarem de outra consulta. Item sem unidade cai em "un".
- O aviso de erro do Estoque no painel (custo médio indisponível) só aparece quando a ficha tem material. Ficha
  só com outros custos não depende do Estoque.
- `scripts/semear-demo.ts` ganhou três itens de "Material de aula" (papel A4 300 g, aquarela em ml, avental
  infantil durável), comprados no estoque de partida com fornecedor e pacote, para terem custo médio.

## Verificação (comandos rodados de fato)

- Tarefa 1:
  - `npx vitest run` nos 6 arquivos tocados: 138 passed.
  - `npx tsc --noEmit` e eslint nos novos: limpos.
  - `npm run test:migracoes`: exit 0, "Limpeza geral provada: 53 tabelas, 10 casos.", "Todas as afirmações passaram.".
- Tarefa 2:
  - `npm run lint` e `tsc` limpos.
  - `verificar-acoes`: 138 ações, 0 violações.
  - `agenda-abas.test`: 33 passed.
  - `exigirUsuario` aparece 4 vezes em `acoes-fichas.ts`.
  - O grep negativo de insert/update/delete em tabelas do Estoque e do Financeiro passou.
- Antes do e2e: `docker ps -a` sem `amassa_app_e2e`, :3000 livre (o orquestrador parou o `next dev`).
- e2e, três invocações:
  1. `npm run test:e2e -- --grep "fichas de evento|seis abas"`: 91 testes, **89 passed, 2 failed**. Falhou o (a)
     nos dois projetos (o seletor das abas). O "(b) as seis abas" passou nos dois projetos.
  2. `npm run test:e2e -- --grep "fichas de evento"`: 89 testes, **88 passed, 1 failed** ((b) no celular, a
     Monitora fora da conta).
  3. `npm run test:e2e -- --grep "fichas de evento"`: 89 testes, **89 passed, 0 failed**. Inclui (a), (b) e (c)
     nos dois projetos (6 ok).
  - Os 89/91 incluem os projetos de dependência, que o Playwright roda inteiros (`playwright.config.ts`).
- `npm run verificar` (depois da correção): **exit 0**.
  - lint, `tsc`, `verificar-acoes` (138 ações, 0 violações);
  - **164 arquivos / 3646 testes**;
  - `test:migracoes`, "Todas as afirmações passaram.".
- Banco LOCAL:
  - `npm run db:migrate`: "Migrações aplicadas com sucesso.".
  - `npm run semear-demo -- --limpar`: exit 0, resumo "Fichas de evento (ativas) / materiais / outros custos
    4 / 6 / 4".
  - Sem `curl` no `next dev`: ele estava parado pelo orquestrador, que o religa depois.
- Produção, só leitura (11/12/2026, depois do e2e):
  - `git log origin/main..main` lista os 7 commits locais (`cdd53d2` a `c55e817`) antes do commit de docs;
    `origin/main` está em `919f18d`.
  - `gh run list`: o último run é o `48794841499`, de 11/12 às 13:43 UTC, success.
  - `curl https://amuleto.art.br/api/health/fichas-evento` = **404**: a rota não está no ar.
  - `/api/health/esmaltacao`, `/plano` e `/combinacoes` = 200: a esmaltação (0033–0036) **já está no ar**.

## Known Stubs

Nenhum. As fichas ainda não se ligam a evento nenhum, porque isso é a entrega 2 (evento lançado pela ficha).
Isso é escopo adiado pelo plano, não stub.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: rota | app/api/health/fichas-evento/route.ts | Rota pública de saúde: só "ok"/503 com frase fixa, sem dado (como as vizinhas; listada em `arvore-de-rotas.test.ts`) |

## Self-Check: PASSED

Os arquivos criados existem: a migração, o snapshot, a rota de saúde, as páginas, os módulos, os componentes e os
testes. Os commits `6ecb3ea`, `1275ec0`, `3b2edf0`, `4905df4`, `fb81c3a` e `c55e817` estão em `git log`.
