---
phase: quick-261209-hwm
plan: 1
subsystem: pipeline, banco, operação
tags: [pipeline, migracao, backup, entrega-yml, detector, roteiro-27, 0032]
status: complete
requires:
  - "0032_logins da quick 261209-fxm (no main local, não aplicada) — a primeira a passar pelo caminho novo"
  - "scripts/backup.sh e o crontab de theo no servidor (Roteiro 3)"
provides:
  - "scripts/migracoes-pendentes.mjs: detector de migrações pendentes que apagam dado + portão"
  - "entrega.yml: implantar que migra a produção depois do backup, antes de subir o app"
  - "workflow_dispatch com aplicar_destrutiva / migracao_destrutiva"
  - "variável de repositório MIGRAR_NO_PIPELINE (false = implantar de antes)"
  - "Roteiro 27 (docs/operacao/27-migracao-no-pipeline.md)"
affects:
  - ".github/workflows/entrega.yml (jobs banco e implantar, on.workflow_dispatch)"
  - "test:migracoes (prova nova em banco próprio)"
  - "a regra das Migrações em .claude/CLAUDE.md e .planning/PROJECT.md"
  - "Roteiro 26 (vira conferência)"
tech-stack:
  added: []
  patterns:
    - "CLI .mjs com exports puros + main guardado por import.meta.url (molde de conferir-migracoes-da-imagem.mjs); pg importado dinamicamente só no modo que precisa"
    - "entradas de workflow_dispatch só por env:, guardadas por teste que reprova ${{ inputs. em run"
    - "script remoto por ssh 'sh -s' com heredoc de delimitador entre aspas; < /dev/null no comando que usa docker compose exec"
key-files:
  created:
    - scripts/migracoes-pendentes.mjs
    - tests/unit/migracoes-pendentes.test.ts
    - tests/unit/entrega-migracao.test.ts
    - docs/operacao/27-migracao-no-pipeline.md
  modified:
    - .github/workflows/entrega.yml
    - scripts/testar-migracoes.mjs
    - tests/unit/entrega-digests.test.ts
    - docs/operacao/26-migracao-logins.md
    - .claude/CLAUDE.md
    - .planning/PROJECT.md
    - README.md
    - amassa-plataforma/01-ARQUITETURA.md
    - db/migrate.ts
    - .planning/STATE.md
    - .planning/PROXIMA-SESSAO.md
decisions:
  - "Ordem migrar → implantar: janela da 0032 de ~10–30 s com o app VELHO lendo fornecedores.email; a inversa deixaria o app novo quebrado durante backup e migração, e no ar sobre o banco velho se a migração falhasse"
  - "Backup pelo backup.sh --agora do host com BACKUP_DIR=…/antes-de-migrar, BACKUP_RETENCAO_DIAS=30, BACKUP_DIA_DO_MES=nunca; Drive pelo RCLONE_REMOTE do .env (mesma pasta do diário)"
  - "Cópia externa que falha = aviso (o pipeline confere -s e gzip -t do dump local); dump local que falha = para antes de migrar"
  - "UPDATE … SET … = NULL, EXECUTE de SQL dinâmico e arquivo ilegível = destrutivo (na dúvida, destrutiva); grant/revoke, ON DELETE cascade, DROP TRIGGER/INDEX/CONSTRAINT/FUNCTION/…, ALTER TYPE ADD VALUE = automático"
  - "Portão que para deixa o run VERMELHO (não pulado), com ::error:: e resumo do run"
  - "Variável MIGRAR_NO_PIPELINE=false como caminho de volta sem mexer em código"
  - "Nenhum ajuste de servidor (evidência dos Roteiros 1, 3 e 12 no Roteiro 27)"
  - "Saída do backup.sh fica em antes-de-migrar/ultimo-backup.log no servidor, nunca no log público do Actions"
metrics:
  duration: "~20 min"
  completed: "2026-12-09"
actuals:
  tokens: 32000
  tasks: 3
  commits: 7
---

# Quick 261209-hwm: Migração automática no pipeline, com backup antes — Summary

O job `implantar` passa a migrar a produção antes de subir o app. A ordem é: backup de 30 dias com `backup.sh --agora`
em `antes-de-migrar/` (com cópia no Drive), migração pela `ferramentas` do commit, depois o app. Um detector testado
(`scripts/migracoes-pendentes.mjs`) para o run, em vermelho, se uma migração pendente apaga dado. O run só segue com
o `workflow_dispatch` `aplicar_destrutiva=sim` e o nome exato do arquivo. A regra é do Theo, dita no chat em
09/12/2026: "Boa. pode ser". **Nada foi publicado e o servidor não foi tocado.**

## O que foi feito

| Tarefa | O quê | Commits |
|---|---|---|
| 1 (traçador, TDD) | Detector puro com `limparSql`, `classificarSql`, `migracoesPendentes`, `resumirClassificacao`, `decidirPortao` e a linha `RESULTADO_JSON=`. Tem um modo servidor só de leitura e o modo `--portao`. 45 casos unitários. `provarDetectorDePendentesEmBancoProprio` no `test:migracoes`. | `4b8a654` (RED), `cbe21e8` (GREEN), `08913de` (tipos para o `tsc`) |
| 2 (TDD) | No `entrega.yml`: as entradas do dispatch; o `banco` prova a CLI dentro da `ferramentas`; o `implantar` novo; os comentários da regra velha ficam em itálico datado. No `entrega-migracao.test.ts`: as guardas. Sai o caso da regra velha do `entrega-digests.test.ts`. | `af26781` (RED), `a51b76d` (GREEN) |
| 3 | Roteiro 27 novo. O Roteiro 26 vira conferência. A regra nova entra em CLAUDE.md, PROJECT.md, README, 01-ARQUITETURA e `db/migrate.ts`. STATE e PROXIMA-SESSAO atualizados. Fora do git: ESTADO-ATUAL, RETOMAR-AQUI e FILA-DO-CODE (nota no item 14 e o item 15 novo, sem ✅). | `eb3a0ba` |

### A fila do `implantar` (como ficou)

1. Ressincroniza o `compose.yml`.
2. Pendentes (id `pendentes`): roda `IMAGEM_FERRAMENTAS='<base>@<digest>' docker compose run --rm -T ferramentas node scripts/migracoes-pendentes.mjs`. Antes, valida o digest e a base no runner. A saída que não dá para ler para o run.
3. Portão: `node scripts/migracoes-pendentes.mjs --portao`, com as entradas passadas só por env.
4. Baixa a imagem app pelo digest.
5. Backup.
6. `npm run db:migrate` pela `ferramentas` do commit.
7. Reconfere que não sobrou pendente.
8. `pull` e `up -d app`, como antes.
9. `/api/health`.
10. Confere as rotas de `app/api/health/*/`, menos `backup`. Fora de 200, o run fica vermelho. Em `/backup`, só avisa.

Os passos 4 a 7 só rodam quando a situação é `automatica` ou `destrutiva`. Os passos 2, 3 e 10 respeitam
`MIGRAR_NO_PIPELINE != 'false'`. O job agora espera `construir` e `publicar` e tem `timeout-minutes: 15` (antes eram 5).

## Comandos rodados de fato

- `npx vitest run tests/unit/migracoes-pendentes.test.ts`: RED antes (falhou ao importar), depois 45 passed.
- `npm run test:migracoes` (Tarefa 1): "Todas as afirmações passaram.", com a linha da prova nova.
- `npx vitest run tests/unit/entrega-digests.test.ts tests/unit/entrega-migracao.test.ts`: RED antes (10 failed),
  depois, com o detector junto, 67 passed (3 arquivos).
- `MSYS_NO_PATHCONV=1 docker run --rm -v "C:/Users/apont/amassa:/repo:ro" -w /repo rhysd/actionlint:latest -color=false`:
  sobraram 2 avisos SC2034 (`tentativa` sem uso). São PRÉ-EXISTENTES, nas linhas 297 (e2e, "Esperar /api/health
  responder") e 833 ("Verificar /api/health pelo domínio"), e ficaram fora do escopo. Havia um terceiro, no passo
  novo; foi corrigido (`for _ in 1 2 3`). Não restou nenhum erro de sintaxe nem de expressão.
- Simulação do script remoto do backup: extraído do YAML com `js-yaml` e rodado com `sh -s` em `alpine:3.20`, contra
  um `backup.sh` de mentira que também LÊ a entrada padrão. Os cinco casos deram o esperado:
  - ok: `BACKUP_ARQUIVO=…`, saída 0;
  - Drive falhou: `AVISO_BACKUP=…`, saída 0;
  - dump quebrado: `FALHA_BACKUP`, saída 1;
  - nenhum dump: `FALHA_BACKUP`, saída 1;
  - sem `backup.sh`: "o backup.sh do servidor sumiu — Roteiro 3, passo 6", saída 1.

  Isso prova também que o `< /dev/null` impede o `backup.sh` de comer o resto do script. `bash -n` passou no passo
  inteiro.
- `npm run verificar`: a 1ª rodada parou no `tsc` (TS7006/TS2769 no teste novo); corrigido em `08913de`. A 2ª rodada
  deu **exit 0**: lint, tsc, verificar-acoes com 128 ações e 0 violações, 154 arquivos e 3464 testes, e
  `test:migracoes` verde com `provarDetectorDePendentesEmBancoProprio` e "Limpeza geral provada: 47 tabelas".
- **Nenhum `npm run test:e2e`**, porque nada de `app/`, `components/` ou `lib/` mudou.
- Medições para o estado, em 09/12/2026 às 16:21 UTC, com `git fetch`:
  - `origin/main` = `9e1dce0`;
  - `git log origin/main..main` = os commits desta quick, os da 261209-fxm e o `860cd1b`;
  - `gh run list -L 3`: o último run é o `45316959058` (24/11);
  - `curl https://amuleto.art.br/api/health/logins` = 404, `/api/health/backup` = 200, `/api/health/fornecedores` = 200.

## O que está provado aqui e o que só o primeiro push prova

**Provado aqui:**
- As regras do detector e do portão, nos 45 unitários.
- A fotografia do histórico: destrutivas são EXATAMENTE `0003` (EXECUTE dinâmico), `0021` (DELETE FROM), `0024`
  (UPDATE … = null, duas vezes) e `0025` (DROP TABLE … CASCADE, DROP TYPE). A `0032` é automática. Isso bateu com o
  protótipo do planejador sem ajuste nenhum.
- A CLI de verdade contra Postgres:
  - sem a tabela, 33 pendentes, situação destrutiva, e o schema `drizzle` continua sem existir, porque só lê;
  - semeado até a 0023, destrutivas `0024` e `0025`;
  - até a 0031, só a `0032`, automática;
  - até a 0032, nenhuma.
- As guardas do YAML:
  - a ordem dos passos;
  - os `if`;
  - o atalho de migração em exatamente um passo, no `implantar`;
  - nenhum `${{ inputs.` em `run`;
  - `DATABASE_URL` só a efêmera.
- O actionlint.
- O script remoto do backup, num contêiner.

**Só o primeiro run do `implantar` prova:**
- o ssh com os passos novos;
- o `docker compose run` com `IMAGEM_FERRAMENTAS` pelo digest, incluindo o profile `ferramentas` ativado pelo `run`;
- o `backup.sh` do host escrevendo em `antes-de-migrar/`, com a cópia no Drive;
- a `0032` aplicada pelo pipeline;
- as rotas de saúde no domínio, inclusive `/api/health/logins` passando de 404 para 200.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Tipos do teste do detector reprovavam o `tsc --noEmit`**
- **Found during:** Tarefa 3 (`npm run verificar`)
- **Issue:** o vitest não checa tipos. O `tsc` acusou dois problemas: o parâmetro `e` sem tipo nos `.map` (o `.mjs` não tem
  `.d.ts`), e o `env` do `spawnSync` sem `NODE_ENV`, que a augmentação do Next exige em `ProcessEnv`.
- **Fix:** `(e: { tag: string })` e `NODE_ENV: "test"` no env do processo filho. Não troquei por `...process.env`:
  no CI isso herdaria o `GITHUB_STEP_SUMMARY` e escreveria no resumo do job `qualidade`.
- **Files modified:** tests/unit/migracoes-pendentes.test.ts
- **Commit:** `08913de`

**2. [Rule 2 - Segurança/robustez] Proteções do backup e do ssh que o plano não pedia**
- `< /dev/null` no `backup.sh` remoto: o `docker compose exec` dele consumiria o resto do script que chega pela entrada
  do `sh -s`. A simulação provou a proteção.
- `sleep 1` depois do `mktemp` da marca, para o `find -newer` não depender da precisão do relógio do arquivo.
- A saída do `backup.sh` vai para `antes-de-migrar/ultimo-backup.log` no servidor, e não para o log público do
  Actions, porque o rclone pode citar o nome do remoto (T-hwm-06).
- `ssh -n` nos comandos remotos sem heredoc.
- O passo pendentes ganhou uma mensagem `::error::` humana quando o ssh ou o detector falha. Sem ela, o `bash -e`
  só mostraria o código de saída.
- Commits: `a51b76d`

**3. [Rule 1] `exclude` de `EXECUTE ON` no detector**
- O plano manda tratar como destrutivo todo `EXECUTE` que não seja `EXECUTE FUNCTION/PROCEDURE`. Excluí também
  `EXECUTE ON`, porque `grant execute on function …` é privilégio, não SQL dinâmico. O histórico não tem nenhum caso
  desses, e a fotografia não muda.
- Commit: `cbe21e8`

**4. [Rule 3] Line endings do PROXIMA-SESSAO.md**
- Esse arquivo está guardado no repositório com CRLF. Um `sed -i` meu o reescreveu em LF, e o commit de docs
  aparecia com 627/620 linhas mudadas. Voltei o arquivo para CRLF, adicionei com `core.autocrlf=false` e fiz amend do
  meu commit de docs, que não tinha sido publicado. O diff ficou em 9/2 linhas. O hash do commit de docs final é
  `eb3a0ba`.

**5. Documentos a mais, pela regra "documento desatualizado é defeito"**
- O README dizia "roteiros (01 a 24)" e passou a "(01 a 27)".
- No Roteiro 26, além da nota do topo, das notas em "A janela" e "Se der errado" e do "Quando rodar" velho guardado
  em itálico datado, ganharam data duas frases que estavam no presente: "Em produção, só você a aplica" e "Vá do
  Passo 3 ao Passo 4 sem pausa".
- Na 01-ARQUITETURA §8, uma nota de que o comando original (`docker compose exec app …`) não é o que funciona.

**Não mexido, de propósito:**
- O cabeçalho da `0032_logins.sql`: arquivo de migração commitado não muda, e o Roteiro 26 explica a nota.
- REQUIREMENTS INFRA-09 e o critério 10 da Fase 1 no ROADMAP: são histórico.
- O ROADMAP.md, por instrução do orquestrador.

## Known Stubs

Nenhum.

## Threat Flags

Nenhuma superfície nova fora do `<threat_model>` do plano. As mitigações T-hwm-01 a T-hwm-08 estão no código:
- entradas do dispatch só por env, com teste;
- digest e base validados antes do ssh;
- heredoc com aspas;
- regras conservadoras e fotografia do histórico;
- conjunto exato no portão;
- migração antes do `up` e reconferência;
- nenhum `set -x` nem leitura do `.env`, e saída do backup fora do log público;
- `default_transaction_read_only = on`, com a prova (a) do `test:migracoes`.

## TDD Gate Compliance

- Tarefa 1: `test(…)` em `4b8a654`, falhando ao importar, depois `feat(…)` em `cbe21e8`, com 45 passando.
- Tarefa 2: `test(…)` em `af26781`, com 10 falhando, depois `feat(…)` em `a51b76d`, com 67 passando.

## Self-Check: PASSED

- FOUND: scripts/migracoes-pendentes.mjs, tests/unit/migracoes-pendentes.test.ts, tests/unit/entrega-migracao.test.ts,
  docs/operacao/27-migracao-no-pipeline.md
- FOUND commits: 4b8a654, cbe21e8, af26781, a51b76d, 08913de, eb3a0ba
