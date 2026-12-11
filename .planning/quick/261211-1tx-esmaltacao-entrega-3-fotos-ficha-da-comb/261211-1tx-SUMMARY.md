---
quick: 261211-1tx
status: complete
subsystem: producao, combinacoes, banco
tags: [esmaltacao, combinacoes, fotos, migracao, demo-local]
requires: [0033_esmaltacao, 0034_plano-das-pecas, quick 261211-0fm, quick 261211-0zn]
provides:
  - tabelas combinacoes e combinacao_fotos (migração 0035_combinacoes, automática pelo detector)
  - /api/health/combinacoes
  - lib/combinacoes/regras.ts (regra pura: código, capa, filtro, irmãs)
  - "Fotos" por linha do plano no card Peças da ordem
  - páginas /gestao/combinacoes e /gestao/combinacoes/<id> (ficha com capa)
  - rota do byte /gestao/api/combinacoes/fotos/<id>
affects: [navegação (lateral com 9 itens), índice do Início, cabeçalho da Produção]
key-files:
  created:
    - db/migrations/0035_combinacoes.sql
    - db/migrations/meta/0035_snapshot.json
    - app/api/health/combinacoes/route.ts
    - app/gestao/api/combinacoes/fotos/[id]/route.ts
    - app/gestao/(app)/combinacoes/{page,loading,error}.tsx
    - app/gestao/(app)/combinacoes/[id]/{page,loading,error}.tsx
    - lib/combinacoes/{regras,textos,caminho-fotos,esquemas,consultas,acoes,urls}.ts
    - components/amassa/combinacoes/{fotos-da-linha,grade-de-combinacoes,foto-da-ficha,observacoes-da-combinacao,confirmar-remover-foto}.tsx
    - tests/unit/combinacoes-regras.test.ts
    - tests/unit/combinacoes-caminho-e-esquemas.test.ts
    - tests/e2e/combinacoes.spec.ts
  modified:
    - db/schema.ts
    - db/migrations/meta/_journal.json
    - db/limpeza/limpeza-geral.sql
    - scripts/provar-limpeza-geral.mjs
    - scripts/testar-migracoes.mjs
    - scripts/semear-demo.ts
    - components/amassa/producao/bloco-pecas.tsx
    - app/gestao/(app)/producao/[id]/page.tsx
    - app/gestao/(app)/producao/page.tsx
    - lib/navegacao/itens.ts
    - components/amassa/navegacao/{barra-lateral,barra-inferior}.tsx
    - components/amassa/inicio/indice-dos-modulos.tsx
    - tests/unit/{navegacao,migracoes-pendentes,arvore-de-rotas,conferir-migracoes-da-imagem}.test.ts
    - tests/e2e/apoio/arquivos-sinteticos.ts
    - tests/e2e/casca.spec.ts
decisions:
  - "Fotos das combinações na subpasta combinacoes/ da pasta de fotos dos orçamentos (CAMINHO_FOTOS; em produção /opt/amassa/dados/fotos-orcamentos/combinacoes): o backup.sh (find recursivo + rclone) e o restaurar.sh já cobrem, sem mexer em servidor, compose nem backup"
  - "A ficha continua existindo quando a última foto dela é removida (some a capa, fica a observação geral); a grade mostra a ficha sem foto com o quadro vazio"
  - "Combinações na lateral logo depois de Produção, e um botão Combinações no cabeçalho da Produção; no celular fica nas pílulas do Início (a barra de baixo segue com 4)"
  - "A linha do plano que some leva o ordem_peca_linha_id da foto a null (a foto fica, com a ordem e a descrição da peça gravadas nela)"
metrics:
  completed: 2026-12-11
actuals:
  tokens: 110000
  tasks: 6
  commits: 8
---

# Quick 261211-1tx: Esmaltação, entrega 3: fotos por linha, ficha da combinação e página Combinações

**Cada linha do plano com argila e esmalte ganha "Fotos" no card Peças da ordem. A primeira foto do par cria
a ficha da combinação (código "MAB07" = código da argila + código do esmalte), com galeria, capa
escolhida (senão a mais recente), observação por foto e geral, e o mesmo esmalte em outras argilas. A página
"Combinações" mostra a grade de fichas com a capa.** Tudo foi feito no `main` local e **não foi publicado**.

## Commits

| Commit | O quê |
|---|---|
| `c5da2b0` | Tabelas `combinacoes` e `combinacao_fotos`, migração `0035_combinacoes`, `/api/health/combinacoes`, `TABELAS_ESPERADAS` e `conferirCombinacoes` no `test:migracoes`, limpeza geral (50 tabelas) |
| `04645ed` | Regras puras `lib/combinacoes/regras.ts` + 17 testes |
| `7ab0c41` | Servidor: esquemas Zod, consultas, Server Actions (`exigirUsuario()` na 1ª linha), rota do byte, caminho das fotos + 6 testes |
| `f27b540` | Telas: "Fotos" por linha no card Peças, grade, ficha, navegação |
| `c452a02` | Demonstração local: 6 fichas, 10 fotos sintéticas |
| `d09e041` | e2e `tests/e2e/combinacoes.spec.ts` (4 testes), `jpegDeCor` |
| `450d792` | Título do teste da casca (lateral com 9 itens) |

## Migração 0035 e a classificação

- `0035_combinacoes.sql` faz CREATE TABLE ×2, índices, FKs, checks, gatilhos `tocar_atualizado_em_*` e `grant`
  para `amassa_app`. É só aditiva.
- `classificarSql` devolve `{"destrutiva":false,"motivos":[]}`, com prova no unitário
  (`tests/unit/migracoes-pendentes.test.ts`: "a 0035_combinacoes.sql é automática") e no `test:migracoes`
  (banco parado na 0034 → só a 0035, automática; na 0035 → nenhuma).
- O push aplica a 0035 pelo pipeline (Roteiro 27), depois do backup, junto com a 0033 e a 0034.
- FKs:
  - `combinacoes.capa_foto_id` → `combinacao_fotos.id` ON DELETE SET NULL (remover a capa faz a capa voltar a ser a
    mais recente).
  - `combinacao_fotos.ordem_peca_linha_id` → ON DELETE SET NULL (reescrever o plano não apaga foto; provado no
    `test:migracoes`).
  - `combinacao_fotos.ordem_id` → `ordens_producao`.
- O par (argila, esmalte) é `unique` (`combinacoes_par_uk`). A ficha nasce no `insert … on conflict do nothing`
  da primeira foto, sob a trava da ordem. Nenhuma ficha é pré-criada.
- Limpeza geral: as duas tabelas entram em APAGA (35 de 50), provado em `scripts/provar-limpeza-geral.mjs`.

## Desvios do plano

- **[Regra 1]** O regex do check de `arquivo` perdia a barra no drizzle (`{12}.jpg$`). Corrigido com `\\.jpg` no
  schema; a migração foi regerada antes do commit. A prova "arquivo com ponto trocado" no `test:migracoes`
  segura isso daqui em diante.
- **[Regra 2]** O título de um teste de `casca.spec.ts` dizia "8" itens na lateral; agora são 9. A asserção já
  lia da constante.
- Fora isso, nada além do planejado.

## Verificação (comandos rodados de fato)

- `npm run verificar` → exit 0: lint, `tsc --noEmit`, `verificar-acoes` (134 ações, 0 violações),
  161 arquivos / 3588 testes, `test:migracoes` ("Limpeza geral provada: 50 tabelas, 10 casos").
- `npm run db:migrate` no banco LOCAL (127.0.0.1:5433/amassa) e `npm run semear-demo -- --limpar` (três vezes).
  - O resumo traz "Combinações — fichas / fotos (com capa escolhida) 6 / 10 (1)".
  - Uma 2ª semeadura regravou os mesmos 10 arquivos.
  - A 3ª apagou o arquivo da foto que a sonda tinha mandado ("1 antigas apagadas").
- `curl` contra o `next dev` em :3000, logado:
  - `/gestao/combinacoes` = 200, com os 6 códigos.
  - A ficha MAB07 = 200: 3 fotos, 1 selo de capa, 1 irmã (LOB07), observação geral.
  - A foto pela rota = `200 image/jpeg`; sem sessão = `401 {"erro":"Não autorizado."}`.
  - `/api/health/combinacoes` = `200 {"status":"ok"}`.
  - As ordens "Canecas Cerrado — novembro" e "Jogo de mesa — Família Siqueira" mostram os botões
    "Fotos de MAB07: 2 fotos" etc.
- Sonda Playwright avulsa (fora da suíte, no scratchpad), contra o `next dev`: na ordem "Biscoito comprado",
  mandou 1 foto pela folha de MAB07. Toast certo, 1 foto na folha, "Abrir a ficha" foi para MAB07 com 4 fotos.
  Os screenshots foram conferidos a olho. A demo foi re-semeada depois.
- **e2e NÃO rodado** (a :3000 é o `next dev` da demonstração). Specs prontos: `combinacoes.spec.ts`.

## E2E único das três entregas (rodar com a :3000 livre)

```
npm run test:e2e -- --grep "estoque-material|producao-nova-ordem|producao-quadro|polimento-producao-avisos|producao-plano|producao-pecas|producao-material|combinacoes|casca|inicio"
```

O `--grep` do Playwright casa com o nome do arquivo. Os quatro primeiros são da entrega 1 (sugestão do SUMMARY da
261211-0fm); `producao-plano|producao-pecas|producao-material` são da entrega 2; `combinacoes` é desta entrega.
`casca|inicio` entram porque a lateral ganhou "Combinações": o índice do Início e as pílulas leem da constante.
Atenção: há um `docker ps` a fazer antes (contêiner `amassa_app_e2e` velho na :3000; ver a memória do projeto).

## Known Stubs

Nenhum.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: upload | lib/combinacoes/acoes.ts | Upload de imagem novo. Passa pelo mesmo tratamento das fotos de orçamento (`file-type` + `sharp`, teto, regravado como JPEG), nome `uuid.jpg` gerado no servidor, caminho validado por regex antes de tocar o disco |
| threat_flag: rota | app/gestao/api/combinacoes/fotos/[id]/route.ts | Rota nova de byte: sessão obrigatória (401), id validado, `Cache-Control: private` |
| threat_flag: rota | app/api/health/combinacoes/route.ts | Rota pública de saúde: só "ok"/503 com frase fixa, sem dado |

## Self-Check: PASSED

Os arquivos criados existem, e os commits `c5da2b0`, `04645ed`, `7ab0c41`, `f27b540`, `c452a02`, `d09e041` e `450d792`
estão em `git log`.
