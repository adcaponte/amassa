---
quick: 261211-0fm
status: complete
subsystem: estoque, producao, banco
tags: [esmaltacao, estoque, producao, migracao, demo-local]
requires: [0032_logins]
provides:
  - itens_catalogo.tipo_material / itens_catalogo.codigo
  - caminho_ordem comeca_no_biscoito
  - /api/health/esmaltacao
affects: [entregas 2 e 3 da esmaltação]
key-files:
  created:
    - db/migrations/0033_esmaltacao.sql
    - db/migrations/meta/0033_snapshot.json
    - app/api/health/esmaltacao/route.ts
    - lib/estoque/tipo-material.ts
    - components/amassa/estoque/campos-tipo-e-codigo.tsx
    - tests/unit/estoque-tipo-material.test.ts
    - tests/unit/producao-comeca-no-biscoito.test.ts
  modified:
    - db/schema.ts
    - lib/producao/{etapas,material,folhas,textos,esquemas,gravacao}.ts
    - lib/estoque/{acoes,consultas,esquemas,saldo,textos}.ts
    - components/amassa/estoque/{aba-saldos,barra-ferramentas-saldos,cartao-saldo,tabela-saldos,seletor-material,folha-editar-material,folha-novo-material,provedor-estoque}.tsx
    - components/amassa/producao/{folha-nova-ordem,folha-da-ordem,folha-baixa}.tsx
    - scripts/{testar-migracoes,provar-limpeza-geral}.mjs
    - scripts/semear-demo.ts
decisions:
  - "Código do material gravado sem espaço e em MAIÚSCULAS; check ^[A-Z0-9]{1,6}$ + unique (o único já é sem caixa)"
  - "Caminho novo = valor comeca_no_biscoito; biscoito continua sendo 'termina no biscoito'"
  - "Previsto de argila zero no caminho que começa no biscoito (caminhoPassaPor(caminho, 'producao'))"
  - "Tipo e código editados nas folhas Editar e Novo material do Estoque (nome/unidade/categoria continuam do Cadastros)"
  - "Pílulas de tipo na lista do Estoque só aparecem quando algum material tem tipo"
  - "Seletor da baixa da ordem: argila → argilas; esmalte → esmaltes e reagentes, numa seção no topo; sem item tipado, igual a antes"
metrics:
  completed: 2026-12-11
actuals:
  tasks: 5
  commits: 6
---

# Quick 261211-0fm: esmaltação, entrega 1 — tipo e código no Estoque, caminho "Começa no biscoito"

O item do Estoque passou a ter **tipo** (argila, esmalte, reagente, insumo) e **código** curto (MA, B07,
R40). As ordens de produção ganharam o caminho **"Começa no biscoito"**: esmaltação, queima de esmalte e
entrega, sem argila no previsto. A migração nova é a `0033_esmaltacao`, **só acréscimos** e classificada
**automática**. Tudo foi feito no `main` local, **sem push**. A migração só foi aplicada no banco local
de demonstração, que foi semeado de novo.

## O que mudou

- **Banco (0033_esmaltacao):** `CREATE TYPE tipo_material`, `ALTER TYPE caminho_ordem ADD VALUE
  'comeca_no_biscoito'`, colunas anuláveis `itens_catalogo.tipo_material` e `itens_catalogo.codigo`, o
  `unique` `itens_catalogo_codigo_uk` e o check `itens_catalogo_codigo_formato`. Gerada por
  `npx drizzle-kit generate --name esmaltacao`. A única edição à mão foi o cabeçalho de comentário. O
  valor novo do enum não é usado dentro da transação do migrador.
- **Classificação:** `classificarSql` dá `{"destrutiva":false,"motivos":[]}`. Isso está provado no teste
  unitário (`migracoes-pendentes.test.ts`) e contra o Postgres no `test:migracoes`
  (`provarDetectorDePendentesEmBancoProprio`): 0031 → 0032+0033 automática, 0032 → 0033 automática,
  0033 → nenhuma.
- **Rota de saúde:** `/api/health/esmaltacao` segue o molde de `/logins`. Ela entrou na lista de
  `arvore-de-rotas.test.ts` e nas consultas de saúde de `provar-limpeza-geral.mjs`. O `entrega.yml` já
  percorre `app/api/health/*/`. No dev local ela respondeu `{"status":"ok"}`.
- **test:migracoes:** a nova `conferirEsmaltacao` confere a ordem dos valores dos dois enums, as colunas
  e o `udt_name`. Confere também o código repetido (23505), minúsculo, com 7 caracteres, vazio ou com
  hífen (23514), o tipo fora do enum (22P02) e uma ordem `comeca_no_biscoito` com três etapas. Tudo roda
  em `begin … rollback`.
- **Produção:** `CaminhoOrdem` e `CAMINHOS_DE_ORDEM` ganharam o valor novo, e
  `ETAPAS_DO_CAMINHO.comeca_no_biscoito` = `esmaltacao → queima2 → entrega`. A função
  `caminhoPassaPor` decide argila e esmalte no `materialPrevisto` e na folha impressa: nesse caminho a
  linha de argila some e a argila por peça fica "—". A "Nova ordem" tem 3 opções, empilhadas abaixo de
  480px. O subtítulo da ordem diz "começa no biscoito", e o Zod e o tipo de `OrdemTravada` também foram
  atualizados. Transições, quadro, fila do forno, linha do tempo e previsão já leem
  `ETAPAS_DO_CAMINHO` e não precisaram de caso especial (há teste para isso).
- **Estoque:** o módulo puro `lib/estoque/tipo-material.ts` concentra tipos, rótulos, normalização e
  validação do código, os tipos preferidos por material da ordem e a separação dos preferidos.
  - **Zod:** código de 1 a 6 letras sem acento ou dígitos; o tipo aceita "" ou nulo como "Sem tipo".
    Campo ausente não mexe na coluna.
  - **Ações:** `criarMaterial` e `salvarMaterial` conferem antes de gravar se o código já está em uso, e
    a frase diz qual material o usa: *O código B07 já é de “Verde lago”…*. Uma corrida que bate no
    `unique` vira a frase própria.
  - **Formulários:** campos Tipo (`select`) e Código nas folhas "Editar material" e "+ Novo material".
  - **Lista:** o código aparece antes do nome (cartão, tabela e seletor) e o tipo entra na linha de
    metadados. A busca casa o código. As pílulas "Todos os tipos · Argila · Esmalte · Reagente · Insumo"
    só aparecem quando algum material tem tipo.
  - **Baixa na ordem:** o seletor "Qual material?" mostra primeiro uma seção "Argilas" (baixa de
    argila) ou "Esmaltes e reagentes" (baixa de esmalte).
- **Demonstração local:** `semear-demo.ts` agora cria as argilas MA Marfim, LO Londres e BE Branco
  everest (kg), os esmaltes B07/B06/B30/B13/B32/B75/A25/A08/T00 e os reagentes R25/R64/R10/R28/R40 (kg),
  todos com tipo e código. O óxido entra como reagente sem código; cone e papel de seda como insumo.
  - **Itens substituídos:** a "Argila de alta temperatura (grês)", a "Massa de porcelana" e os quatro
    esmaltes genéricos saíram. As cores das peças passaram a ser os nomes dos esmaltes.
  - **Ordens no caminho novo:** "Biscoito comprado — 73 peças para esmaltar" (casa, na esmaltação) e
    "Pratos em biscoito — Pousada Vila do Sol" (encomenda, na queima de esmalte, com a baixa de B13
    Pitanga).
  - **Correção no semeador:** a baixa de argila não roda quando o previsto é zero.

## Comandos rodados

- `npx drizzle-kit generate --name esmaltacao`
- `npm run db:migrate` no banco **local** → "Migrações aplicadas com sucesso."
- `npm run semear-demo -- --limpar` no banco local (127.0.0.1:5433/amassa) → 32 ordens. A conferência no
  banco deu 3 argilas, 9 esmaltes, 6 reagentes (5 com código) e 2 insumos; as duas ordens
  `comeca_no_biscoito` estão lá, com as etapas certas.
- `curl http://localhost:3000/api/health/esmaltacao` → `{"status":"ok"}` (no servidor de desenvolvimento
  que já estava rodando, sem reiniciar).
- `npm run verificar` → **exit 0**: lint e tsc limpos, verificar-acoes com 128 ações e 0 violações,
  157 arquivos com 3516 testes, `test:migracoes` com "Todas as afirmações passaram". Depois disso, só a
  mensagem do caso (g) da prova da limpeza mudou (`4760d43`, conta as rotas em vez de dizer "10"); o
  `node --check` e o lint dela passaram.
- **e2e não rodado:** o `playwright.config.ts` usa `baseURL` `localhost:3000` com
  `reuseExistingServer: true`, e o `next dev` de outro processo já ocupa a :3000 apontando para o banco
  de demonstração. A suíte reaproveitaria esse servidor contra o banco errado. Por ordem do pedido,
  nada foi derrubado.

## Deviations from Plan

- **[Rule 2] Contagem fixa na prova da limpeza:** a frase do caso (g) dizia "10 rotas de saúde"; agora
  conta as entradas (`4760d43`).
- **[Rule 1] Baixa de argila com previsto zero no semeador:** o caminho novo daria uma baixa de 0. Agora
  ela é pulada.

## Deferred

- Entregas 2 e 3 (Planejar nas Peças, Material usado por argila/esmalte, quantidade medida, fotos,
  página Combinações) ficam para depois, como combinado.
- e2e com `--grep` (sugestão: `estoque-material|producao-nova-ordem|producao-quadro|polimento-producao-avisos`)
  quando a :3000 estiver livre.
- Publicação: depois do OK do Theo. O pipeline aplica a 0033 sozinho, depois do backup (classificada
  automática).

## Self-Check: PASSED

Arquivos criados existem; commits `9a79a61`, `22a6dac`, `accedc8`, `fc92101`, `4760d43` estão no `main`.
