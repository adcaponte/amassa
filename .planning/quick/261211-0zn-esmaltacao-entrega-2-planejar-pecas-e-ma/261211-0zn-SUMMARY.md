---
quick: 261211-0zn
status: complete
subsystem: producao, banco
tags: [esmaltacao, producao, plano-das-pecas, material, migracao, demo-local]
requires: [0033_esmaltacao, quick 261211-0fm]
provides:
  - tabela ordem_peca_linhas (plano de cada peça da ordem, id estável por linha — para as fotos da entrega 3)
  - /api/health/plano
  - lib/producao/plano.ts (regra pura do plano)
  - Material usado por item (argila/esmalte do plano)
affects: [entrega 3 da esmaltação — fotos por linha, cartão de combinação, página "Combinações"]
key-files:
  created:
    - db/migrations/0034_plano-das-pecas.sql
    - db/migrations/meta/0034_snapshot.json
    - app/api/health/plano/route.ts
    - lib/producao/plano.ts
    - components/amassa/producao/editor-do-plano.tsx
    - components/amassa/producao/cabecalho-pecas-planejavel.tsx
    - tests/unit/producao-plano.test.ts
    - tests/unit/producao-material-por-item.test.ts
    - tests/e2e/producao-plano.spec.ts
    - tests/e2e/apoio/semear-plano.ts
  modified:
    - db/schema.ts
    - db/migrations/meta/_journal.json
    - db/limpeza/limpeza-geral.sql
    - lib/producao/{material,consultas,acoes,esquemas,textos,folhas}.ts
    - components/amassa/producao/{bloco-pecas,bloco-material,folha-baixa,folha-da-ordem}.tsx
    - app/gestao/(app)/producao/[id]/page.tsx
    - scripts/{testar-migracoes,provar-limpeza-geral}.mjs
    - scripts/semear-demo.ts
    - tests/unit/{arvore-de-rotas,migracoes-pendentes,conferir-migracoes-da-imagem,producao-folhas}.test.ts
    - tests/e2e/{producao-pecas,producao-material}.spec.ts
  deleted:
    - components/amassa/producao/campo-a-mais.tsx
decisions:
  - "Linhas do plano numa tabela filha de ordem_pecas (ordem_peca_linhas), id uuid estável por linha; posicao só ordena (sem unique, para regravar sem colisão)"
  - "Peça sem linha = sem plano (como antes); linha sem argila e sem esmalte não se grava — se nenhuma linha da peça tem escolha, a peça volta a não ter plano"
  - "A primeira linha fica com o resto; a soma é conferida no servidor (validarPlano) dentro da transação com travarOrdem"
  - "definirAMais continua existindo e reequilibra a primeira linha; recusa com frase humana se ela ficaria com menos de 1"
  - "Pintada põe o esmalte de código T00 (se existir), ainda trocável; desmarcar não mexe no esmalte"
  - "Material usado: uma linha por argila e por esmalte do plano; genéricas Argila/Esmalte só para peças sem plano (ou baixa sem item planejado); baixa de outro item (reagente) vira linha própria, só com o total"
  - "Material de etapa que o caminho não tem (argila no 'começa no biscoito', esmalte no 'termina no biscoito') não vira linha de item"
  - "Lista 'Baixas feitas' removida do card (Theo: total + faltam basta)"
  - "Planejar só com a ordem aguardando sinal ou ativa (o mesmo emAberto das outras edições)"
metrics:
  completed: 2026-12-11
actuals:
  tokens: 114000
  tasks: 7
  commits: 7
---

# Quick 261211-0zn: Esmaltação, entrega 2 — Planejar peças e Material usado por item Summary

Cada peça da ordem ganha um plano em linhas (quantidade, argila, esmalte, pintada) numa tabela nova
`ordem_peca_linhas` (migração `0034_plano-das-pecas`, automática pelo detector). O card Peças passou a
ter um botão "Planejar" que abre um editor pensado para o celular, e o Salvar grava tudo numa Server
Action só, com a trava da ordem. O card Material usado mostra uma linha por argila e por esmalte do
plano, cada uma com o previsto do item e os botões de baixa já com o item escolhido. A folha impressa
traz o plano.

## O que foi feito

1. **Tabela e migração** (`d3d688a`): `ordem_peca_linhas` com fks para `ordem_pecas` e
   `itens_catalogo` (argila e esmalte anuláveis), `pintada` default false, checks de posição e
   quantidade (1..200000), índice (peça, posição), gatilho de `atualizado_em` e grant para `amassa_app`.
   `classificarSql` → `{"destrutiva":false}`; prova em `migracoes-pendentes.test.ts` e no detector do
   `test:migracoes` ("0033 → 0034 automática"). `TABELAS_ESPERADAS` atualizada; `conferirPlanoDasPecas`
   confere colunas, default, gatilho, checks e fks. A rota `/api/health/plano` devolve 503 se a tabela
   não existir. A limpeza geral passa a apagar `ordem_peca_linhas` (33 apagadas, 48 tabelas).
2. **Regra pura** (`2af874d`): `lib/producao/plano.ts` (dividir, ajustar, remover, reequilibrar,
   marcarPintada, validarPlano, linhasParaGravar, textos "8× MA · B07 Verde lago · pintada") e, em
   `lib/producao/material.ts`, `previstoComPlano` e `linhasDoMaterialUsado`, que calculam o previsto
   por item (gramas da ficha × quantidade da linha) e as linhas do card.
3. **Servidor** (`efccbad`): `salvarPlanoDaOrdem` (`exigirUsuario` → Zod → transação → `travarOrdem` →
   status em aberto → peças e linhas da própria ordem → itens existem → a mais só em encomenda →
   `validarPlano` por peça → apaga as linhas removidas, atualiza e insere). `definirAMais`
   reequilibra o plano. `darBaixaNaOrdem` recebe `itemDaLinhaId`, e o "Baixa total" confere o baixado
   daquele item. As consultas carregam as linhas e as opções (argila/esmalte); a folha impressa
   mostra o plano.
4. **Interface** (`832e522`): "Planejar" no canto do card Peças. Na vista normal, o plano aparece em
   texto e o campo de a mais saiu. O editor tem "Peças de segurança", linhas com −/+, seletores de
   argila e esmalte (o código vem antes do nome; argilas e esmaltes aparecem primeiro), a caixa
   "Pintada", "+ Dividir em outra linha", remover com confirmação e Salvar/Cancelar fixos no rodapé.
   No Material usado, cada linha de item tem Baixa parcial e Baixa total com o item já escolhido;
   "+ Dar baixa de outro material" continua. O campo da folha de baixa agora se chama "Quantidade medida".
5. **Demonstração local** (`e7a76aa`): 6 ordens ativas com plano. "Biscoito comprado" virou 73 peças
   (20 pratos rasos, 15 de sobremesa/pires, 14 cumbucas, 12 xícaras, 12 copos) divididas em 15 linhas
   com MA/LO/BE, 9 esmaltes e algumas pintadas, mais baixas de B07, A25, T00, B13 e dos reagentes
   R40 e R25.
6. **Testes** (`e403aa7`): e2e novo `producao-plano.spec.ts` e os specs de peças e material ajustados
   à interface nova; unitários da folha com o plano e do esquema do Salvar.

## Verificação (comandos rodados de fato)

- `npm run verificar` → **exit 0**: lint limpo, `tsc --noEmit` limpo, verificar-acoes com 129 ações e
  0 violações, **159 arquivos e 3564 testes** passando, e o `test:migracoes` inteiro passando (detector
  "0033 → 0034 automática; 0034 → nenhuma", limpeza geral provada com 48 tabelas, 10 casos e 12 rotas
  de saúde). Na primeira rodada, `middleware-matcher.test.ts` deu *Hook timed out in 10000ms* com a
  máquina carregada; sozinho passou (14/14) e a segunda rodada completa passou.
- `npm run db:migrate` no banco LOCAL → "Migrações aplicadas com sucesso."
  `npm run semear-demo -- --limpar` → 32 ordens, 28 linhas de plano em 12 peças.
- psql local: 6 ordens com linhas e 0 peças com soma errada. O "Biscoito comprado" tem as 15 linhas
  previstas e as baixas por item (B07 690 g, A25 690 g, T00 850 g, B13 232 g; R40 e R25 como outro).
- curl no dev server (:3000, de outro processo, que não foi tocado): `/gestao/login` deu 200,
  `/api/health/plano` deu `{"status":"ok"}` e `/api/health/esmaltacao` respondeu ok. Com login, seis
  páginas de ordem deram 200. O Biscoito mostra 9 linhas de item, 2 de outro material, 15 linhas de
  plano e o botão Planejar. "Canecas Cerrado" (concluída) não tem Planejar e mantém as linhas genéricas.
- **E2E não rodado** (a :3000 é do `next dev` com o banco de demonstração, e o Playwright o
  reaproveitaria). Os specs estão prontos: `producao-plano.spec.ts` (novo) e os ajustados
  `producao-pecas.spec.ts` / `producao-material.spec.ts`. Conferi à mão que os testids e textos
  usados existem no código.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Bloqueio] Limpeza geral precisava classificar a tabela nova**
- A SQL da limpeza recusa tabela não classificada, e a prova (d) confere isso. `ordem_peca_linhas`
  entrou em APAGA, já que é dado de produção, e as contagens passaram de 47 para 48.
- Arquivos: `db/limpeza/limpeza-geral.sql`, `scripts/provar-limpeza-geral.mjs`. Commit `d3d688a`.

**2. [Rule 1 - Bug] Argila do plano numa ordem "começa no biscoito" virava linha com previsto 0**
- No caminho sem produção a argila não se gasta. A linha "MA · Marfim" com "0 g baixados" e botões
  de baixa confundia. Agora o material de etapa que o caminho não tem não vira linha de item, e uma
  baixa feita por engano fica na genérica, só com o real.
- Arquivos: `lib/producao/material.ts`, `tests/unit/producao-material-por-item.test.ts`. Commit `e7a76aa`.

**3. [Rule 3] Teste do jornal fixava a última migração**
- `conferir-migracoes-da-imagem.test.ts` esperava `0033_esmaltacao`; agora espera `0034_plano-das-pecas`. Commit `e403aa7`.

### Escolhas de desenho dentro do escopo

- A lista "Baixas feitas" do card saiu, a pedido do Theo ("o total e o faltam bastam"). Baixa de outro
  material (reagente) virou uma linha própria por item, só com o total, sem botão de baixa (o caminho
  continua sendo "+ Dar baixa de outro material").
- `campo-a-mais.tsx` foi apagado: o a mais mora no editor ("Peças de segurança"). A ação
  `definirAMais` continua, agora reequilibrando o plano.

## Known Stubs

Nenhum. As fotos por linha são da entrega 3, por desenho (a linha já tem id estável).

## Threat Flags

Nenhuma superfície nova além do previsto: uma Server Action (`salvarPlanoDaOrdem`, com `exigirUsuario`
na primeira linha e Zod no payload inteiro, ids conferidos contra a ordem travada) e uma rota de saúde
só de leitura que não expõe dado (devolve status e motivo).

## Estado

Feito no `main` local, **NÃO publicado**: `git log origin/main..main` lista 19 commits (origin/main =
`743bb39`, sem fetch, para não tocar no GitHub). A migração 0034 foi aplicada só no banco LOCAL de
demonstração.

## Self-Check: PASSED

- Arquivos criados existem: migração 0034 + snapshot, rota `/api/health/plano`, `lib/producao/plano.ts`,
  editor e cabeçalho, testes unitários e e2e.
- Commits existem: `d3d688a`, `2af874d`, `efccbad`, `832e522`, `e7a76aa`, `e403aa7`.
