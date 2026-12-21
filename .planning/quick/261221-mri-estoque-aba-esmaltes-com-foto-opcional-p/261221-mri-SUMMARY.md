---
phase: quick
plan: 261221-mri
subsystem: estoque (aba Esmaltes + foto opcional do material)
status: complete
tags: [estoque, esmaltes, fotos, migracao-0042, consumo-90-dias, corante]
requires:
  - livro do estoque (movimentacoes_estoque) e a regra contaComoConsumo do "Para onde foi"
  - categoria de compra Esmalte (chave do sistema esmalte, quick 261211-cj7)
  - pipeline de fotos (reduzir-no-navegador, sharp) e a pasta fotos-orcamentos
provides:
  - quarta aba do Estoque, /gestao/estoque?aba=esmaltes (mostruário com filtros, Amostras/Lista, detalhe)
  - foto opcional do material da categoria Esmalte — pela aba e pelas folhas Novo/Editar material
  - porta autenticada GET /gestao/api/estoque/fotos/<uuid>[?mini=1]
  - /api/health/esmaltes
  - migração 0042_foto-do-material (automática pelo detector)
affects:
  - folhas Novo material e Editar material (o envio passa a aceitar FormData)
  - listarCategoriasDeCompraAtivas (ganha categoriaDeMaterial)
  - limpeza geral, Roteiro 24 B17/B19, backup.sh e restaurar.sh (só comentário/texto)
  - scripts/semear-demo.ts (nove fotos sintéticas)
tech-stack:
  added: []
  patterns:
    - "um envio só para material + foto: objeto de sempre sem foto, FormData com foto; lerEntradaDoMaterial lê os dois"
    - "foto preparada fora da transação; arquivo novo apagado se a linha falha; arquivo antigo só depois do commit"
    - "estado da foto escolhida mora na folha, não no campo: trocar a categoria esconde o campo e não perde a prévia"
key-files:
  created:
    - db/migrations/0042_foto-do-material.sql
    - app/api/health/esmaltes/route.ts
    - app/gestao/api/estoque/fotos/[id]/route.ts
    - lib/estoque/esmaltes.ts
    - lib/estoque/consultas-esmaltes.ts
    - lib/estoque/acoes-foto.ts
    - lib/estoque/foto-do-material.ts
    - lib/estoque/caminho-fotos.ts
    - lib/estoque/urls.ts
    - components/amassa/estoque/aba-esmaltes.tsx
    - components/amassa/estoque/secao-esmaltes.tsx
    - components/amassa/estoque/cartao-esmalte.tsx
    - components/amassa/estoque/folha-esmalte.tsx
    - components/amassa/estoque/foto-do-esmalte.tsx
    - components/amassa/estoque/foto-ampliada.tsx
    - components/amassa/estoque/confirmar-tirar-foto.tsx
    - components/amassa/estoque/selo-do-esmalte.tsx
    - components/amassa/estoque/campo-foto-do-material.tsx
    - components/amassa/estoque/usar-envio-da-foto.ts
    - components/amassa/estoque/usar-foto-do-material.ts
    - tests/unit/estoque-esmaltes.test.ts
    - tests/unit/estoque-foto-do-material.test.ts
    - tests/e2e/estoque-esmaltes.spec.ts
  modified:
    - db/schema.ts
    - lib/estoque/acoes.ts
    - lib/estoque/esquemas.ts
    - lib/estoque/consultas.ts
    - lib/estoque/textos.ts
    - lib/estoque/historico.ts
    - lib/estoque/abas.ts
    - lib/combinacoes/regras.ts
    - components/amassa/estoque/abas-estoque.tsx
    - components/amassa/estoque/provedor-estoque.tsx
    - components/amassa/estoque/folha-novo-material.tsx
    - components/amassa/estoque/folha-editar-material.tsx
    - app/gestao/(app)/estoque/page.tsx
    - scripts/testar-migracoes.mjs
    - scripts/provar-limpeza-geral.mjs
    - scripts/semear-demo.ts
    - scripts/backup.sh
    - scripts/restaurar.sh
    - db/limpeza/limpeza-geral.sql
    - docs/operacao/24-limpeza-geral.md
    - tests/e2e/estoque-abas.spec.ts
    - tests/e2e/estoque-saude.spec.ts
    - tests/e2e/acessibilidade.spec.ts
    - tests/e2e/apoio/semear-estoque.ts
decisions:
  - "Foto é coluna (itens_catalogo.foto_arquivo), não tabela; arquivo em fotos-orcamentos/esmaltes/<uuid>.jpg"
  - "Tipo do esmalte pela primeira letra do código: R, A, B, T e — pedido do Theo em 21/12/2026 — C de Corante; outra letra vai para Outros"
  - "Gastou em 90 dias usa a mesma regra do Para onde foi (perda e quebra contam; ajuste e estorno não)"
  - "Material e foto num envio só; sem mexer na foto, o envio é o de antes"
metrics:
  duration: "não medida com precisão; os commits do código vão de 16h45 a 17h05 de Brasília de 21/12/2026, a execução começou antes"
  completed: 2026-12-21
actuals:
  tokens: 42000    # chars/4 das linhas acrescentadas em 609882b..61851eb sem o snapshot gerado 0042_snapshot.json (~116000 com ele)
  tasks: 4
  commits: 7       # 5 do executor + 61851eb (Corante, do orquestrador) + este de docs
---

# Quick 261221-mri: Estoque — aba Esmaltes com foto opcional Summary

**A quarta aba do Estoque mostra os esmaltes como mostruário: foto, situação, filtros que se somam e consumo de 90 dias, com um detalhe por esmalte. Cada material da categoria Esmalte pode ter uma foto opcional, posta pela aba ou pelas folhas Novo/Editar material e servida só a quem tem sessão. Migração 0042, automática.**

Briefing: `Claude outputs/esmaltes/BRIEFING.md` e o protótipo do Theo (sem as imagens, que ficam fora do repositório).

## Commits

| Tarefa | Commit | O quê |
|---|---|---|
| 1 | `932c99b` | 0042, `/api/health/esmaltes`, porta da foto, aba com o círculo que envia, `test:migracoes` e limpeza (58 tabelas), traçador e2e |
| 2 | `5d51364` | regras puras (`esmaltes.ts`), consumo de 90 dias e última entrada, números, busca, chips, Amostras/Lista, detalhe, ampliar, trocar e tirar |
| 3 | `a904c36` | campo "Foto (opcional)" nas folhas Novo/Editar material (só com Esmalte), envio único com `FormData`, comentários de backup/restauração/limpeza |
| 3 | `e6b3d1d` | demonstração local: nove fotos sintéticas (plaquinha na cor do esmalte), cinco esmaltes sem |
| 4 | `5f2759c` | e2e: 13 cenários em `estoque-esmaltes`, quarta aba em `estoque-abas`, saúde, acessibilidade |
| — | `61851eb` | (orquestrador) C de Corante: tipo `corante`, rótulo "Corantes", depois de Transparente — pedido do Theo no chat, 21/12/2026 |

## Verificação (com evidência)

- `npm run verificar` puro saiu 1 no executor: dois testes de dinheiro (`financeiro-dinheiro`, `financeiro-parcelas`, arquivos intocados desde `84ec3fe`) estouraram 5 s com a máquina carregada por outro programa. `VITEST_MAX_WORKERS=4 npm run verificar` saiu 0: lint, tsc, 157 ações com 0 violações, 3958 testes, `test:migracoes` (limpeza: 58 tabelas, 10 casos).
- Depois do `61851eb`, com o programa fechado, medido pelo orquestrador: `VITEST_MAX_WORKERS=4 npm run verificar` exit 0, 3960 testes; os de `estoque-esmaltes` são 41.
- E2E, varredura completa sem `--grep` (orquestrador, 18,2 min): 1818 passed, 7 failed, 11 skipped, 45 did not run. Falhas: `autenticacao:84` (desktop, celular), `cotacoes-categorias:336` (desktop) e `:293` (celular), `polimento-lembretes:126` (desktop, celular) — todas pré-existentes, iguais na base de 15/12 — e `financeiro-extrato:91` desktop, que passou ao repetir: `--grep "navega por mês, filtra por forma|estoque esmaltes"` deu 115 passed, todos os de `estoque esmaltes` nos dois tamanhos. Esta quick não toca o Financeiro; o do extrato fica como intermitente.
- `npm run db:migrate` aplicou a 0042 no banco LOCAL de desenvolvimento; `semear-demo --limpar` gravou as nove fotos (orquestrador).
- Navegador, local, 320 px (orquestrador): nenhuma rolagem lateral (scrollWidth 320); quatro abas em 2 × 2, cada uma 130 × 44; números Esmaltes 14 / Acabando 2 / Sem estoque 0; chips Reagentes, Acetinados, Brilhantes, Transparente; grupos R5 A2 B6 T1; as nove miniaturas carregam em 480 px pelo `?mini=1`; sem foto, "+ foto (opcional)"; o detalhe mostra Trocar/Tirar foto, No estoque, Uso, Registrar movimentação, Editar, Fechar; Editar termina em "Foto (opcional)" com a dica.
- Comandos do executor de fato: `vitest` nos arquivos da tarefa, `tsc --noEmit`, `npm run lint`, `verificar-acoes`, `npm test` (várias vezes, ver acima), `npm run test:migracoes`, `bash -n` nos dois scripts, `npx playwright test --list --grep "estoque esmaltes"`. O executor não rodou e2e, migração nem a demo.
- Publicação: autorizada pelo Theo no chat ("pode") e feita pelo orquestrador DEPOIS deste commit. Este documento não afirma o resultado do pipeline.

## Decisões tomadas sem o Theo (D-01 a D-22 do plano)

D-01 coluna e não tabela · D-02 migração 0042 só `ADD COLUMN` + duas restrições, automática · D-03 `/api/health/esmaltes` · D-04 arquivo em `fotos-orcamentos/esmaltes/` · D-05 porta só da gestão, `exigirUsuario()` antes de tudo · D-06 limpeza geral leva as fotos com os materiais · D-07 quem entra: ativo da categoria Esmalte · D-08 "Gastou em 90 dias" pela regra do "Para onde foi" (perda/quebra contam) · D-09 "Dá para mais ou menos N dias" · D-10 "Última entrada" · D-11 situação (≤ mínimo é acabando) · D-12 tipos pela primeira letra (o Theo acrescentou C de Corante em 21/12 e confirmou que "MA" é código de argila, fora deste cadastro) · D-13 filtros que se somam, fora da URL · D-14 foto pela aba · D-15 foto pelas folhas, num envio só · D-16 mudar de categoria não apaga a foto · D-17 botões do detalhe · D-18 ampliar em diálogo próprio · D-19 quatro abas 2 × 2 até 420 px · D-20 estados vazio/erro/carregando · D-21 fora do escopo (§5 do briefing, envio em lote) · D-22 demo com fotos sintéticas. Perguntas abertas do plano: seguidos os padrões (perda/quebra contam; sem Desfazer ao pôr ou trocar a foto).

## Deviations from Plan

1. **[Rule 2] Arquivo parcial apagado** — `gravarFotoNoDisco` apaga o pedaço gravado se a escrita falha (disco cheio). Commit `a904c36`.
2. **[Rule 2] Ação de foto desconhecida** — `lerEntradaDoMaterial` recusa ação fora de manter/trocar/tirar com frase própria no campo da foto. Commit `a904c36`.
3. **Lista** — a miniatura de 56 px sem foto mostra só "+ foto" (o "(opcional)" não cabe; o `aria-label` diz o resto) e o selo aparece também no celular, como o briefing pede (o protótipo o escondia).
4. **401 sem sessão** — quem responde é o `middleware.ts` ("Não autorizado."), antes da rota; o e2e aceita as duas frases.
5. **Editar com foto nova e "Tirar foto"** — marca a guardada para sair; "Desfazer" volta à guardada.
6. **"Registrar movimentação"** com a lista do provedor em erro abre o seletor com o erro dele.
7. **TDD** — sem commits RED separados (o plano pede um commit por tarefa). Tarefas 1 e 2: testes vistos falhando antes; Tarefa 3: testes escritos junto do código.
8. **Corante** — fora do plano, pedido do Theo depois da execução; feito pelo orquestrador em `61851eb`.

## Textos escritos sem o dono (para o Theo revisar)

Em `lib/estoque/textos.ts`, fora "Outros" e "Corantes", que moram em `TIPOS_DE_ESMALTE` (`lib/estoque/esmaltes.ts`).
- Erros: "Não deu para preparar essa foto. Tente outra (JPEG, PNG, WebP ou HEIC)." · "A foto é só para material da categoria Esmalte." · "Não deu para salvar a foto. Verifique a internet e tente de novo." · "Não deu para tirar a foto. Verifique a internet e tente de novo." · "Não deu para entender o que fazer com a foto. Escolha a foto de novo." · "Escolha uma foto." · "Não deu para abrir a foto agora. Tente de novo em instantes." · "Foto não encontrada." · "Entre na gestão para ver a foto." · "Não deu para carregar os esmaltes. Verifique a internet e tente de novo."
- Aba e detalhe: "foto não abriu" · "Enviando…" · "Carregando os esmaltes…" · "Outros" · "Corantes" · "Nenhum esmalte com esse filtro." · "Nenhum esmalte cadastrado ainda" / "Cadastre um material na categoria Esmalte." · "Última entrada" · "Nenhuma entrada registrada" · "Abrindo…" · "Ampliar a foto de {nome}" · "Fechar a foto".
- Tirar a foto: "Tirar a foto de {nome}?" · "A foto é apagada e não dá para recuperar. O material, o saldo e o histórico ficam como estão." · "Tirando…".
- Avisos: "Foto adicionada." · "Foto trocada." · "Foto tirada."
- Folhas de material: "Foto (opcional)" · "Aparece na aba Esmaltes. Dá para pôr ou trocar depois." · "sem foto" · "Preparando a foto…" · "A foto sai quando você salvar." · "Desfazer".

## Itens abertos

- Conferir de fora depois do push: `/api/health/esmaltes` 200 e o run do pipeline (o orquestrador mede e atualiza ROADMAP, `ESTADO-ATUAL.md`, `RETOMAR-AQUI.md` e o item 17 da FILA).
- Não conferido: se o `Cache-Control: no-store` do middleware sobrepõe o `private, max-age=86400` da rota da foto (mesmo padrão das outras rotas de foto).
- Os dois testes de dinheiro estouram 5 s com a máquina carregada; não corrigidos (fora do escopo).

## Known Stubs

Nenhum.

## Threat Flags

Nenhuma superfície fora do `<threat_model>` do plano: a porta da foto e a rota de saúde estão nele.

## Self-Check: PASSED

Arquivos criados conferidos no disco; commits `932c99b`, `5d51364`, `a904c36`, `e6b3d1d`, `5f2759c`, `61851eb` presentes em `git log`.
