---
quick_id: 261209-hwm
description: O pipeline aplica sozinho as migrações pendentes que só acrescentam ou renomeiam, com um backup do banco imediatamente antes (30 dias no servidor + a cópia no Drive do backup.sh), antes de implantar o app; migração que apaga dado para o pipeline antes do backup, da migração e do implantar, e só segue com o "sim" do Theo no chat, por workflow_dispatch com o nome do arquivo. Sem push, sem servidor.
mode: quick
phase: quick-261209-hwm
plan: 1
type: execute
wave: 1
depends_on: []
autonomous: true
requirements: [HWM-DETECTOR, HWM-PENDENTES, HWM-PORTAO, HWM-ORDEM, HWM-BACKUP, HWM-FALHA, HWM-SERVIDOR, HWM-DOCS, HWM-TESTES]
files_modified:
  # Tarefa 1 — traçador: o detector, do .sql à linha de decisão, contra um Postgres de verdade
  - scripts/migracoes-pendentes.mjs               # novo
  - tests/unit/migracoes-pendentes.test.ts        # novo
  - scripts/testar-migracoes.mjs
  # Tarefa 2 — o workflow: portão, backup, migração, implantar, conferência
  - .github/workflows/entrega.yml
  - tests/unit/entrega-digests.test.ts
  - tests/unit/entrega-migracao.test.ts           # novo
  # Tarefa 3 — a regra nova escrita onde a velha estava, Roteiro 27, estado
  - docs/operacao/27-migracao-no-pipeline.md      # novo
  - docs/operacao/26-migracao-logins.md
  - .claude/CLAUDE.md
  - .planning/PROJECT.md
  - README.md
  - amassa-plataforma/01-ARQUITETURA.md
  - db/migrate.ts                                 # só o comentário do topo de main()
  - .planning/STATE.md
  - .planning/PROXIMA-SESSAO.md
  - .planning/quick/261209-hwm-migracao-automatica-no-pipeline-com-back/261209-hwm-SUMMARY.md
  - ESTADO-ATUAL.md                               # fora do git
  - Claude outputs/RETOMAR-AQUI.md                # fora do git
  - Claude outputs/FILA-DO-CODE.md                # fora do git; item 15 novo

estimate:
  tokens: 85000
  raw_tokens: 170000
  tasks: 3
  confidence: high

must_haves:
  truths:
    - "HWM-DETECTOR: `classificarSql` (scripts/migracoes-pendentes.mjs, puro) diz `destrutiva` para DROP TABLE/COLUMN/TYPE/SCHEMA/SEQUENCE/MATERIALIZED VIEW e qualquer DROP fora da lista curta (TRIGGER, INDEX, CONSTRAINT, FUNCTION, PROCEDURE, POLICY, VIEW, DEFAULT, NOT NULL), DROP da lista com CASCADE, TRUNCATE, DELETE FROM, troca de tipo de coluna (ALTER COLUMN … TYPE / SET DATA TYPE), UPDATE … SET … = NULL, EXECUTE de SQL dinâmico e arquivo que não dá para ler com segurança; diz `automatica` para CREATE, ADD COLUMN/CONSTRAINT (inclusive `ON DELETE cascade`), RENAME, grant/revoke, `drop trigger if exists` + `create trigger`, ALTER TYPE … ADD VALUE, UPDATE de preenchimento e arquivo vazio; comentário e texto entre aspas nunca contam. Sobre o histórico do repositório, EXATAMENTE `0003`, `0021`, `0024` e `0025` saem destrutivas e a `0032_logins.sql` sai automática."
    - "HWM-PENDENTES: `node scripts/migracoes-pendentes.mjs` (modo servidor) lê `drizzle.__drizzle_migrations` SÓ LENDO (`default_transaction_read_only = on`) e o `_journal.json` da própria imagem, e trata como pendente exatamente o que o migrador do Drizzle aplicaria (`when` > maior `created_at`; sem a tabela, todas); imprime uma linha por pendente e uma linha `RESULTADO_JSON={...}` com `situacao` (`nenhuma`|`automatica`|`destrutiva`), `pendentes`, `destrutivas` e `motivos`. O `npm run test:migracoes` prova isso num Postgres de verdade: semeado até a 0031 → `automatica` com `[\"0032_logins.sql\"]`; até a 0032 → `nenhuma`; até a 0023 → `destrutiva` com `[\"0024_producao.sql\",\"0025_remover-encomendas.sql\"]`; sem a tabela → todas pendentes e o schema `drizzle` continua sem existir depois."
    - "HWM-PORTAO: com migração destrutiva pendente, um run de `push` fica VERMELHO no passo \"Portão das migrações que apagam dado\", ANTES do backup, da migração e do `up -d app` — o banco e o app no ar ficam como estavam —, e a mensagem (log com `::error::` e resumo do run) nomeia o(s) arquivo(s), o motivo e o comando exato `gh workflow run entrega.yml --ref main -f aplicar_destrutiva=sim -f migracao_destrutiva=<arquivos>`; um `workflow_dispatch` com `aplicar_destrutiva=sim` e o conjunto EXATO de arquivos destrutivos pendentes segue; nome diferente, a mais ou a menos, ou `nao`, para."
    - "HWM-ORDEM: o job `implantar` roda, nesta ordem: ressincronizar o `compose.yml` → descobrir as pendentes PELA `ferramentas` do commit (pelo digest) → portão → baixar a imagem `app` do commit pelo digest → backup → `db:migrate` pela `ferramentas` do commit (pelo digest) → conferir que não sobrou pendente → o `pull`/`up -d app` de sempre → `/api/health` → as rotas de saúde da estrutura; backup, migração e reconferência só rodam quando há pendente; com a variável `MIGRAR_NO_PIPELINE=false` o job volta a ser o de antes (só `pull`/`up`/`/api/health`)."
    - "HWM-BACKUP: o backup de antes da migração é o `/opt/amassa/scripts/backup.sh --agora` do host (o mesmo do cron de toda noite) com `BACKUP_DIR=/opt/amassa/backups/antes-de-migrar`, `BACKUP_RETENCAO_DIAS=30` e sem cópia mensal; o passo confere o arquivo novo (`-s` e `gzip -t`) e escreve o caminho no log; o dump vai também ao Drive pelo `RCLONE_REMOTE` do `.env`, como o diário; cópia externa que falha vira AVISO (o dump local íntegro basta para seguir); dump local que falha PARA antes de migrar."
    - "HWM-FALHA: se o `db:migrate` falhar, o run fica vermelho, o `up -d app` NÃO roda (produção segue com o app anterior) e o log diz, em português, que o banco continua como antes (o migrador aplica todas as pendentes numa transação só), onde está o backup e que o caminho é o Roteiro 27; depois do `up`, qualquer rota de `app/api/health/*/` (menos `backup`) que não dê 200 deixa o run vermelho, e `/api/health/backup` diferente de 200 vira só aviso."
    - "HWM-SERVIDOR: `docs/operacao/27-migracao-no-pipeline.md` diz, com a evidência dos roteiros, que NENHUM ajuste de servidor é necessário (o `implantar` entra como `theo`, do grupo `docker`, dono de `/opt/amassa` e de `/opt/amassa/backups`, cuja chave não tem `command=`, e cujo crontab já roda o `backup.sh`); traz uma conferência opcional só de leitura de um minuto, como aprovar uma destrutiva, onde ficam os backups e como restaurar, o que fazer quando a migração falha, e o caminho de volta (`MIGRAR_NO_PIPELINE=false`)."
    - "HWM-DOCS: `.claude/CLAUDE.md` e `.planning/PROJECT.md` (Constraints \"Migrações\"), `README.md`, `amassa-plataforma/01-ARQUITETURA.md` (Deploy e §8), o comentário de `db/migrate.ts`, os comentários do `entrega.yml` e o Roteiro 26 dizem a regra nova com a data e a citação do Theo, preservando a antiga em itálico datado; STATE, PROXIMA-SESSAO, ESTADO-ATUAL, RETOMAR-AQUI e FILA-DO-CODE (item 15, sem ✅ — não publicado) dizem o que foi feito, com a evidência medida."
    - "HWM-TESTES: `npm run verificar` exit 0 (lint, tsc, verificar-acoes, unitários com os dois arquivos novos, `test:migracoes` com a prova do detector); `actionlint` rodado se disponível (senão o YAML provado pelo `js-yaml` dos testes) e registrado no SUMMARY; nenhum e2e (nada do app muda); nada publicado, servidor intocado."
  artifacts:
    - path: "scripts/migracoes-pendentes.mjs"
      provides: "o detector: limparSql, classificarSql, migracoesPendentes, resumirClassificacao, decidirPortao, linhaDeResultado/lerLinhaDeResultado; modo servidor (lê o banco só lendo) e modo --portao (runner, sem pg)"
      exports: ["limparSql", "classificarSql", "migracoesPendentes", "resumirClassificacao", "decidirPortao", "linhaDeResultado", "lerLinhaDeResultado"]
    - path: "tests/unit/migracoes-pendentes.test.ts"
      provides: "os casos do detector, do portão e a fotografia do histórico (0003/0021/0024/0025 destrutivas)"
      contains: "0025_remover-encomendas.sql"
    - path: ".github/workflows/entrega.yml"
      provides: "workflow_dispatch com as duas entradas; banco roda o detector dentro da ferramentas; implantar com portão → backup → migração → implantar → conferência"
      contains: "antes-de-migrar"
    - path: "tests/unit/entrega-migracao.test.ts"
      provides: "as guardas do workflow novo: ordem dos passos, entradas só por env, alias de migração só no implantar"
      contains: "aplicar_destrutiva"
    - path: "docs/operacao/27-migracao-no-pipeline.md"
      provides: "o roteiro da regra nova: nada no servidor (com evidência), aprovar destrutiva, backups, falha, caminho de volta"
      contains: "MIGRAR_NO_PIPELINE"
  key_links:
    - from: ".github/workflows/entrega.yml (implantar, passo pendentes)"
      to: "scripts/migracoes-pendentes.mjs (modo servidor, dentro da ferramentas pelo digest)"
      via: "ssh → IMAGEM_FERRAMENTAS=<base>@<digest> docker compose run --rm -T ferramentas node scripts/migracoes-pendentes.mjs → linha RESULTADO_JSON= → outputs situacao/resultado"
      pattern: "RESULTADO_JSON="
    - from: ".github/workflows/entrega.yml (implantar, passo portão)"
      to: "scripts/migracoes-pendentes.mjs --portao (decidirPortao)"
      via: "env RESULTADO_JSON, EVENTO, APLICAR_DESTRUTIVA, MIGRACAO_DESTRUTIVA — entradas do dispatch nunca dentro do texto do run"
      pattern: "--portao"
    - from: ".github/workflows/entrega.yml (implantar, passo backup)"
      to: "/opt/amassa/scripts/backup.sh do host"
      via: "BACKUP_DIR=/opt/amassa/backups/antes-de-migrar BACKUP_RETENCAO_DIAS=30 … --agora, e a conferência gzip -t do arquivo novo"
      pattern: "BACKUP_RETENCAO_DIAS=30"
    - from: "scripts/testar-migracoes.mjs"
      to: "scripts/migracoes-pendentes.mjs"
      via: "provarDetectorDePendentesEmBancoProprio roda a CLI como processo filho contra um banco próprio com __drizzle_migrations semeada"
      pattern: "provarDetectorDePendentesEmBancoProprio"
---

<objective>
Trocar a regra das migrações pela que o Theo aceitou no chat em 09/12/2026 ("Boa. pode ser"): o pipeline passa a
aplicar sozinho, logo antes de implantar o app, as migrações pendentes que só acrescentam ou renomeiam, com um backup
do banco feito imediatamente antes (guardado 30 dias no servidor e copiado ao Drive pelo mesmo caminho do backup
diário). Se alguma pendente APAGA dado, o pipeline para antes do backup, da migração e do implantar, e só segue quando
o Code dispara o `workflow_dispatch` com `aplicar_destrutiva=sim` e o nome exato do arquivo — depois do "sim" do Theo no
chat. Quem decide o que é destrutivo é um script testado que lê só os `.sql` pendentes; na dúvida, destrutiva.

Purpose: cada migração custava ao Theo uma sessão de SSH seguindo um roteiro, e a janela entre o `implantar` e o
`db:migrate` deixava o app novo quebrado sobre o banco velho por minutos. Com a ordem backup → migrar → implantar, a
migração que só acrescenta não abre janela nenhuma, a que renomeia abre segundos, e a que falha não troca o app.

Output: `scripts/migracoes-pendentes.mjs` (+ unitário e a prova no `test:migracoes`), o `entrega.yml` novo (+ guardas),
o Roteiro 27, a regra reescrita onde a velha estava, e o estado. A primeira a passar pelo caminho novo é a `0032_logins`
da quick 261209-fxm (automática — só renomeia e cria). **Sem push, sem servidor.**
</objective>

<execution_context>
@C:/Users/apont/amassa/.claude/gsd-core/workflows/execute-plan.md
@C:/Users/apont/amassa/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/quick/261209-hwm-migracao-automatica-no-pipeline-com-back/261209-hwm-CONTEXT.md
@.claude/CLAUDE.md
@.planning/STATE.md

Ambiente desta máquina — vale para TODO comando node/npm/npx deste plano, inclusive os dos `<verify>`: rodar a partir
de `C:/Users/apont/amassa` com o prefixo
`eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null;`.
`.env.local` não pode ser lido. Docker aberto (o `test:migracoes` sobe um Postgres efêmero). Se o `tsc` acusar TS2307
em `.next/types`, apagar `.next/types` e repetir. `gh` pelo Git Bash precisa de
`export PATH="/c/Program Files/GitHub CLI:$PATH"`. `STATE.md` se edita À MÃO (os verbos de estado do gsd-tools estragam
o texto deste projeto). `actionlint` e `shellcheck` NÃO estão no PATH desta máquina (medido em 09/12).

Fatos medidos no código ao planejar (09/12/2026):

- **Como o `implantar` entra no servidor (e por que NÃO há ajuste de servidor):** `ssh -i ~/.ssh/id_ed25519` como
  `${{ secrets.VPS_USUARIO }}@${{ secrets.VPS_HOST }}` (entrega.yml ~546–569). Pelo Roteiro 01: `VPS_USUARIO` → `theo`
  (passo 9, ~539); `theo` no grupo `docker` (passo 7, ~388); `/opt/amassa` com `chown theo:theo` (passo 8, ~418); a
  chave de deploy entra com `cat ~/.ssh/deploy_amassa.pub >> ~/.ssh/authorized_keys`, SEM `command=` (passo 9). Pelo
  Roteiro 03: `/opt/amassa/scripts/backup.sh` e `restaurar.sh` extraídos da `ferramentas` e `chmod +x` (passo 6,
  ~351–380), `/opt/amassa/backups` com `chmod 700` de `theo` (~388), crontab de `theo` rodando
  `/opt/amassa/scripts/backup.sh` toda noite (passo 9, ~660–677; Roteiro 12 linha 94 confirma "roda pelo crontab do
  usuário `theo`"), `rclone` configurado para ele (passo 7). O Roteiro 26 diz "Comandos do servidor: SSH como `theo`, em
  `/opt/amassa`", e o Theo rodou `docker compose run --rm ferramentas npm run db:migrate` como `theo` nos Roteiros 3–26.
  Conclusão: o mesmo usuário e a mesma chave já conseguem `docker compose run … ferramentas`, `docker pull`, rodar o
  `backup.sh` e escrever em `/opt/amassa/backups/`. O que o executor NÃO consegue provar daqui (sem acesso ao servidor)
  vira a conferência opcional, só de leitura, do Roteiro 27 — e o primeiro push prova de vez.
- **`backup.sh` (scripts/backup.sh) por variável:** `BACKUP_DIR` (padrão `$AMASSA_DIR/backups`), `BACKUP_DIR_MENSAL`
  (padrão `$BACKUP_DIR/mensais`), `BACKUP_RETENCAO_DIAS` (padrão 14), `BACKUP_DIA_DO_MES` (cópia mensal só quando vale
  `01`), `--agora` (nome `amassa-AAAA-MM-DD-HHMM.sql.gz`). Essas quatro são lidas ANTES de carregar o `.env` (com
  `set -a`) — o `.env` só as sobrescreveria se as definisse, e o do Roteiro 01/03 não define. `RCLONE_REMOTE`,
  `POSTGRES_USER/DB` e `TZ` vêm do `.env` (por isso o pipeline NÃO consegue trocar o destino do Drive: o dump de antes da
  migração vai para a mesma pasta do diário, e lá nada é apagado). A rotação é
  `find "$BACKUP_DIR" -maxdepth 1 … -mtime +$BACKUP_RETENCAO_DIAS -delete`: com `BACKUP_DIR` apontando para
  `backups/antes-de-migrar`, ela vale 30 dias SÓ lá, e a rotação diária de 14 dias (`-maxdepth 1` em `backups/`) nunca
  desce nessa subpasta. Sai diferente de zero também quando só a cópia externa (Drive, fotos, anexos) falha, com o dump
  local íntegro — por isso o pipeline confere o arquivo por conta própria. Grava uma linha em `execucoes_backup` (é um
  backup de verdade; o `/api/health/backup` passa a vê-lo).
- **Migrador do Drizzle** (`node_modules/drizzle-orm/pg-core/dialect.js` 44–72): cria `drizzle.__drizzle_migrations` se
  faltar (FORA da transação), lê a maior `created_at`, e aplica numa transação SÓ todas as entradas do journal com
  `Number(created_at) < folderMillis` (`when`). Pendente = `when` > maior `created_at`; sem tabela, todas. Uma migração
  que falha desfaz TODAS as pendentes daquele `db:migrate`. `created_at` chega do `pg` como texto (bigint).
- **A `ferramentas`** (docker/Dockerfile, estágio final) copia `db`, `scripts` e `lib`, tem `pg` e `tsx`; `cwd` `/app`;
  `npm run db:migrate` = `tsx db/migrate.ts` (o `banco` confere isso). No compose do servidor a `ferramentas` usa
  `image: ${IMAGEM_FERRAMENTAS}` e `DATABASE_URL: ${DATABASE_URL_MIGRACAO}` (o dono). Variável do shell vence a do
  `.env` na interpolação do Compose — por isso `IMAGEM_FERRAMENTAS='<base>@<digest>' docker compose run --rm -T
  ferramentas …` roda a imagem EXATA que o `banco` testou, sem mexer na tag `:ferramentas`. `-T` sem pseudo-terminal é a
  forma já provada no Roteiro 03 (`docker compose run --rm -T ferramentas cat …`).
- **Moldes no código:** `scripts/conferir-migracoes-da-imagem.mjs` (exports puros + `main` guardado por
  `import.meta.url === pathToFileURL(process.argv[1]).href` + `lerJornalDoCheckout(pasta)` que devolve
  `{tag, when, hash}` com o mesmo sha256 do Drizzle — REUSAR na prova); `tests/unit/conferir-migracoes-da-imagem.test.ts`
  (importa `.mjs` de um teste `.ts`; vitest só pega `tests/unit/**/*.test.ts`); `tests/unit/entrega-digests.test.ts`
  (lê o workflow com `createRequire(import.meta.url)("js-yaml")`, helpers `job/needs/passos/runs/indiceDoPasso`; o caso
  "o texto não cita o alias de migração do npm (01-ARQUITETURA §8)" ~164 é a regra VELHA e sai; o caso "todo
  DATABASE_URL aponta para a URL efêmera de teste" continua valendo — nenhum passo novo escreve `DATABASE_URL=` com valor
  de produção, a de produção vem do `.env` do servidor pelo compose). Em `scripts/testar-migracoes.mjs`:
  `criarBancoProprio(sufixo)` ~4422 (devolve `{nome, url, apagar}`), `provarRenomeacaoDoLoginEmBancoProprio` ~7641 é o
  molde, a orquestração dos "Em banco PROPRIO" fica ~7790–7806, imports no topo (~12–15).
- **O que o histórico dá com as regras deste plano** (protótipo descartável rodado sobre `db/migrations/` em 09/12):
  destrutivas EXATAMENTE `0003_papel-amassa-app-e-grants.sql` (`execute format('grant …')` — SQL dinâmico),
  `0021_corrigir-fuso-da-semente-de-parametros.sql` (`delete from parametros_precificacao`), `0024_producao.sql`
  (`update … set encomenda_id = null`, duas vezes) e `0025_remover-encomendas.sql` (DROP TABLE … CASCADE ×3, DROP TYPE
  ×2); todas as outras automáticas, inclusive `0009/0024/0030/0031` (DROP CONSTRAINT), os `drop trigger if exists` de
  0002–0032, `ON DELETE cascade/set null` das chaves, `grant … delete`, `revoke delete`, `ALTER TYPE … ADD VALUE` (0026)
  e a `0032_logins.sql` (RENAME COLUMN/CONSTRAINT + CREATE + `drop trigger if exists`).
- **A ordem escolhida e a janela da 0032** (o CONTEXT pediu para avaliar): migrar ANTES de implantar. Com a imagem `app`
  já baixada pelo digest antes da migração, a janela da 0032 vai do commit da transação até o contêiner novo atender —
  a reconferência das pendentes, o `pull` (só manifesto, as camadas já estão lá) e o `up -d app` (para o velho, sobe o
  novo): da ordem de 10–30 s, com o app VELHO lendo `fornecedores.email`, que sumiu (a ficha e a edição de fornecedor
  falham; nada se grava errado — a escrita falha inteira). A ordem inversa (implantar → migrar) deixa o app NOVO quebrado
  durante o backup (dump + rclone do dump, das fotos e dos anexos) e a migração — mais longa —, e, se a migração falhar,
  o app novo fica no ar sobre o banco velho até alguém corrigir. Migrar antes: janela menor, e falha que não troca o
  app. Migração só de acréscimo: janela zero (o app velho lê colunas explícitas).
- **Outros lugares que afirmam a regra velha** (grep de 09/12 em arquivos versionados, fora de `.planning/phases/` e das
  migrações): `.claude/CLAUDE.md:90`, `.planning/PROJECT.md:220`, `README.md` ~133–136 ("Aplicar migração") e ~284–288
  (item 6, `implantar`), `amassa-plataforma/01-ARQUITETURA.md` ~279 (Deploy, item 4) e ~452–454 (§8), `db/migrate.ts`
  11–12, e os comentários do `entrega.yml` (~220–224 no `e2e`, ~369–372 e ~385–387 no `banco`, ~486–488 e ~555–560 no
  `implantar`). REQUIREMENTS INFRA-09 e o critério 10 da Fase 1 no ROADMAP são histórico de fase concluída (continua
  verdade: dá para migrar à mão) — não mexer. O cabeçalho de `db/migrations/0032_logins.sql` ("NÃO APLICAR sem o
  Roteiro 26 … nunca pelo pipeline") NÃO se edita: arquivo de migração commitado não muda (o hash entra no
  `__drizzle_migrations`); o Roteiro 26 explica a nota.
- **Estado de produção ao planejar** (do STATE e do Roteiro 26, medido pela 261209-fxm em 09/12 15:21 UTC): a 0031 é a
  última aplicada (`migracoes_aplicadas = 32`); `git log origin/main..main` tem os commits da 261209-fxm; o último run é
  o `45316959058` (24/11); `/api/health/logins` = 404. O executor MEDE de novo antes de escrever o estado (Tarefa 3).
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Tarefa 1 (traçador): o detector — do `.sql` pendente à linha de decisão, provado num Postgres de verdade</name>
  <precondition>Docker Desktop rodando (`docker info` exit 0) — o `test:migracoes` sobe um Postgres efêmero.</precondition>
  <files>scripts/migracoes-pendentes.mjs, tests/unit/migracoes-pendentes.test.ts, scripts/testar-migracoes.mjs</files>
  <read_first>scripts/conferir-migracoes-da-imagem.mjs (inteiro — molde de exports puros, main guardado e lerJornalDoCheckout), tests/unit/conferir-migracoes-da-imagem.test.ts (topo — import de .mjs), node_modules/drizzle-orm/pg-core/dialect.js linhas 44–72, db/migrations/0003_papel-amassa-app-e-grants.sql (1–45), 0021_corrigir-fuso-da-semente-de-parametros.sql (55–110), 0024_producao.sql (165–200), 0025_remover-encomendas.sql, 0032_logins.sql, scripts/testar-migracoes.mjs só nas faixas 1–40, 4380–4460 e 7636–7830</read_first>
  <behavior>
    - limparSql: tira `-- …` até o fim da linha e `/* … */` (aninhado, como no Postgres); troca literal `'…'` (com `''` dentro, e `E'…'` com `\'`) por `''` e identificador `"…"` (com `""` dentro) por `"x"`; corpo entre `$tag$ … $tag$` vira um literal opaco no comando de fora E é devolvido à parte para ser lido como SQL (recursivo); aspas, comentário ou `$tag$` sem fechar → ilegível.
    - classificarSql — automática, sem motivo: só CREATE TABLE/INDEX/ADD COLUMN; FK com `ON DELETE cascade`/`ON DELETE set null ON UPDATE no action`; `grant select, insert, update, delete …`; `revoke delete on x from amassa_app`; `drop trigger if exists t on x;` + `create trigger … execute function f()`; `ALTER TABLE … DROP CONSTRAINT "x"`; `ALTER COLUMN c DROP DEFAULT` / `DROP NOT NULL`; `DROP INDEX IF EXISTS`; `ALTER TYPE "public"."e" ADD VALUE 'x'`; `ALTER TABLE … RENAME COLUMN/CONSTRAINT`; `UPDATE t SET c = 'x' WHERE c IS NULL`; `create function … as $$ begin raise exception 'não pode apagar'; end $$`; texto vazio; só comentários.
    - classificarSql — destrutiva, com motivo em português que cita o comando: `ALTER TABLE "t" DROP COLUMN "c"`; `ALTER TABLE t DROP c` (sem COLUMN) e `DROP IF EXISTS c`; `DELETE FROM t WHERE …` (também dentro de `with x as (delete from …)`); `TRUNCATE t`; `DROP TABLE`, `DROP TYPE`, `DROP SCHEMA`, `DROP SEQUENCE`, `DROP MATERIALIZED VIEW`; `DROP CONSTRAINT x CASCADE`; `ALTER COLUMN c TYPE text USING …` e `ALTER COLUMN c SET DATA TYPE integer`; `UPDATE t SET c = NULL WHERE …`; `do $$ begin delete from t; end $$`; `do $$ begin execute 'drop table ' || x; end $$` (SQL dinâmico); `insert into t values ($$it's$$); drop table x;` (o DROP de fora continua visível); `'` sem fechar e `/*` sem fechar (ilegível); maiúsculas/minúsculas e quebras de linha entre DROP e TABLE indiferentes.
    - classificarSql — comentário e aspas não contam: `-- RENAME, nunca drop + add`, `/* DROP TABLE x */`, `insert into t values ('drop table x')` → automática.
    - Fotografia do histórico: classificar todo `db/migrations/*.sql` dá destrutivas EXATAMENTE `["0003_papel-amassa-app-e-grants.sql", "0021_corrigir-fuso-da-semente-de-parametros.sql", "0024_producao.sql", "0025_remover-encomendas.sql"]` e `0032_logins.sql` automática (a próxima migração destrutiva quebra este teste de propósito — é o aviso de que o pipeline vai parar nela).
    - migracoesPendentes(jornal, ultimaCreatedAt): `null`/`undefined` → todas, na ordem do journal; `"1791252700108"` (texto, a 0031) → só a 0032; igual à última → `[]`; maior que todas → `[]`.
    - resumirClassificacao: nenhuma pendente → `situacao "nenhuma"`; pendentes sem destrutiva → `"automatica"`; ao menos uma → `"destrutiva"` com `destrutivas` só as que apagam e `motivos` por arquivo; `linhaDeResultado` é uma linha só começando por `RESULTADO_JSON=` e `lerLinhaDeResultado` acha a ÚLTIMA dessas numa saída com outras linhas em volta (e erra, com frase humana, se não houver).
    - decidirPortao: `nenhuma`/`automatica` → segue (com nota se veio aprovação sem destrutiva pendente); `destrutiva` + `push` → para, e a mensagem nomeia os arquivos, os motivos, diz que nada foi migrado nem implantado e traz `gh workflow run entrega.yml --ref main -f aplicar_destrutiva=sim -f migracao_destrutiva=<arquivos separados por vírgula>` e o Roteiro 27; `destrutiva` + `workflow_dispatch` + `aplicar "nao"` → para; + `"sim"` + conjunto igual (ordem, espaços, vírgula e `.sql` opcional indiferentes) → segue; + `"sim"` + arquivo trocado, a mais ou a menos → para dizendo o que foi aprovado e o que está pendente.
    - CLI `--portao` (processo filho com `process.execPath`, sem banco): `RESULTADO_JSON` destrutivo + `EVENTO=push` → exit 1 e a saída tem `::error::` e o comando `gh workflow run`; automático → exit 0.
  </behavior>
  <action>
Criar `scripts/migracoes-pendentes.mjs` no molde de `scripts/conferir-migracoes-da-imagem.mjs` (comentário de topo em
português dizendo para que serve, a regra do Theo de 09/12/2026 e "na dúvida, destrutiva"; exports puros sem I/O; `main`
só quando é o script chamado). Exports: `limparSql`, `classificarSql`, `migracoesPendentes`, `resumirClassificacao`,
`decidirPortao`, `linhaDeResultado`, `lerLinhaDeResultado` — com os comportamentos do `<behavior>`. Regras do
`classificarSql`, por comando (o texto limpo partido em `;`, e cada corpo `$tag$` classificado à parte e somado):
TRUNCATE; DELETE FROM; todo DROP cujo alvo não esteja na lista curta TRIGGER/INDEX/CONSTRAINT/FUNCTION/PROCEDURE/
POLICY/VIEW/DEFAULT/NOT NULL (o alvo é a palavra logo depois de DROP; `"x"`, IF e COLUMN contam como fora da lista);
DROP da lista com CASCADE no mesmo comando; em comando que começa por ALTER TABLE, `ALTER [COLUMN] <nome> [SET DATA] TYPE`;
UPDATE (que não seja o `ON UPDATE` de chave) com `SET … = NULL`; EXECUTE que não seja `EXECUTE FUNCTION/PROCEDURE`; texto
ilegível. Cada achado vira um motivo curto em português com o começo do comando (até ~80 caracteres), por exemplo
"DROP COLUMN — apaga a coluna e o que está nela (ALTER TABLE "x" DROP COLUMN "x")". Nada fora dessas regras é
destrutivo: o Theo pôs CREATE, ADD COLUMN, RENAME, índices, constraints, grants, triggers e UPDATE de preenchimento no
automático (CONTEXT, regra 2); o UPDATE que zera valor, o SQL dinâmico e o ilegível entram no destrutivo pela regra "na
dúvida, destrutiva" (decisão deste plano, registrar no SUMMARY).

`migracoesPendentes` copia a regra do migrador (`Number(ultimaCreatedAt) < entrada.when`; sem valor, todas) — escrever no
comentário a referência a `drizzle-orm/pg-core/dialect.js`. `resumirClassificacao` recebe `[{arquivo, destrutiva,
motivos}]` e devolve `{situacao, pendentes, destrutivas, motivos, bancoAFrente}`. `decidirPortao({resultado, evento,
aplicar, aprovadas})` devolve `{seguir, mensagem}` com as frases humanas do `<behavior>` (a mensagem de parada diz também
que a imagem `:latest` do GHCR já é a deste commit e que ninguém deve rodar `docker compose pull app` à mão no servidor até
a migração ser aplicada).

Modo servidor (sem argumento; roda DENTRO da `ferramentas`, `cwd` `/app`): lê `db/migrations/meta/_journal.json` e os
`.sql` pendentes de `db/migrations/`; conecta com `process.env.DATABASE_URL` importando `pg` DINAMICAMENTE dentro do
`main` (o modo `--portao` roda no runner sem `npm ci` e não pode carregar `pg`); primeira consulta
`set default_transaction_read_only = on`; `to_regclass('drizzle.__drizzle_migrations')` e, só se existir,
`select max(created_at)`; nunca cria nada. Imprime: a última aplicada (traduzida para a tag pelo journal, quando casar),
uma linha por pendente ("0032_logins.sql — só acrescenta ou renomeia" / "0033_x.sql — APAGA: …"), um aviso quando o banco
tem `created_at` maior que o último `when` da imagem (`bancoAFrente: true` — implantar versão anterior sobre banco mais
novo; não para), e por último `linhaDeResultado(...)`. Exit 0 nos três casos; exit 1 com frase humana se não conectar ou
não ler (sem nunca imprimir a URL de conexão).

Modo `--portao` (roda no runner): lê do ambiente `RESULTADO_JSON` (o JSON, sem o prefixo), `EVENTO`,
`APLICAR_DESTRUTIVA` e `MIGRACAO_DESTRUTIVA`; chama `decidirPortao`; imprime a mensagem (cada linha de parada com
`::error::`); acrescenta a mensagem em `$GITHUB_STEP_SUMMARY` quando a variável existir; exit 0 segue / 1 para.
`RESULTADO_JSON` ausente ou inválido → para (exit 1) com frase humana.

Criar `tests/unit/migracoes-pendentes.test.ts` (RED primeiro, com os casos do `<behavior>`; o modo `--portao` testado como
processo filho via `spawnSync(process.execPath, ["scripts/migracoes-pendentes.mjs", "--portao"], {env})`).

Em `scripts/testar-migracoes.mjs`, acrescentar `provarDetectorDePendentesEmBancoProprio()` no molde de
`provarRenomeacaoDoLoginEmBancoProprio` e chamá-la junto das outras provas "Em banco PROPRIO" (com o comentário "Idem —"):
num `criarBancoProprio("pendentes")`, (a) sem schema `drizzle`, roda a CLI como processo filho
(`execFileSync(process.execPath, ["scripts/migracoes-pendentes.mjs"], {env: {...process.env, DATABASE_URL: banco.url},
encoding: "utf8"})`), lê com `lerLinhaDeResultado` e afirma 33 pendentes, `situacao "destrutiva"` e que o schema `drizzle`
continua NÃO existindo (prova de só leitura); (b) cria `drizzle.__drizzle_migrations` com a DDL do Drizzle (`id serial
primary key, hash text not null, created_at bigint`) e semeia as entradas 0..23 de `lerJornalDoCheckout("db/migrations")`
→ `destrutiva`, `destrutivas` = `["0024_producao.sql", "0025_remover-encomendas.sql"]`; (c) semeia até a 31 →
`automatica`, `pendentes` = `["0032_logins.sql"]`; (d) até a 32 → `nenhuma`. Mensagens de `afirmar` em português, no
padrão do arquivo; `banco.apagar()` no `finally`. Sem mudança em `TABELAS_ESPERADAS` (nenhuma tabela nova).

Não mexer em `scripts/conferir-migracoes-da-imagem.mjs` (só importar `lerJornalDoCheckout` dele). Sem pacote novo.
  </action>
  <verify>
    <automated>npx vitest run tests/unit/migracoes-pendentes.test.ts && npm run test:migracoes</automated>
  </verify>
  <done>Os casos do detector, do portão e a fotografia do histórico (0003/0021/0024/0025 destrutivas, 0032 automática) passam; `npm run test:migracoes` imprime a linha da prova nova e "Todas as afirmações passaram."; a CLI roda de ponta a ponta contra um Postgres de verdade e devolve a linha `RESULTADO_JSON=` que a Tarefa 2 vai ler. Se a fotografia do histórico der um conjunto diferente do esperado, PARAR e analisar arquivo por arquivo — nunca ajustar a expectativa à saída sem justificar no SUMMARY.</done>
</task>

<task type="auto" tdd="true">
  <name>Tarefa 2: o workflow — portão, backup, migração antes do implantar, conferência das rotas de saúde</name>
  <files>.github/workflows/entrega.yml, tests/unit/entrega-digests.test.ts, tests/unit/entrega-migracao.test.ts</files>
  <read_first>.github/workflows/entrega.yml (inteiro), tests/unit/entrega-digests.test.ts (inteiro), scripts/backup.sh linhas 1–40 e 105–150, scripts/migracoes-pendentes.mjs (o da Tarefa 1 — o formato de RESULTADO_JSON e as variáveis do --portao), docker/compose.yml (serviço ferramentas), ls app/api/health/</read_first>
  <behavior>
    - entrega-migracao.test.ts: `on.workflow_dispatch.inputs` tem `aplicar_destrutiva` (type `choice`, options `["nao", "sim"]`, default `nao`) e `migracao_destrutiva` (type `string`, default `""`).
    - Nenhum `run` de nenhum job contém `${{ inputs.` nem `github.event.inputs` (as entradas do dispatch só entram por `env:`).
    - O atalho de migração do npm (`"db:" + "migrate"`) aparece em exatamente UM passo do workflow inteiro, no job `implantar`.
    - No `implantar`, os índices dos passos crescem nesta ordem: ressincronizar compose.yml < pendentes (`scripts/migracoes-pendentes.mjs` sem `--portao`) < portão (`--portao`) < backup (`antes-de-migrar`) < migrar (o atalho) < reconferência (segunda chamada da CLI) < o passo com `docker compose up -d app` < `/api/health` < rotas de saúde da estrutura.
    - O passo do backup contém `BACKUP_RETENCAO_DIAS=30`, `--agora`, `backups/antes-de-migrar` e `gzip -t`; os passos backup, migrar e reconferência têm `if` que cita `steps.pendentes.outputs.situacao`; os passos pendentes, portão e estrutura têm `if` com `vars.MIGRAR_NO_PIPELINE != 'false'`.
    - O passo pendentes e o migrar usam `IMAGEM_FERRAMENTAS=` e o env com `needs.construir.outputs.digest_ferramentas`; `implantar` tem `construir` e `publicar` no `needs`.
    - O job `banco` roda `node scripts/migracoes-pendentes.mjs` dentro de `docker run` da ferramentas pelo digest, DEPOIS do passo que aplica o schema pela imagem, e confere `"situacao":"nenhuma"`.
    - entrega-digests.test.ts: o caso "o texto não cita o alias de migração do npm" sai (regra velha); todos os outros continuam passando sem mudança.
  </behavior>
  <action>
Escrever primeiro `tests/unit/entrega-migracao.test.ts` (RED) com os casos do `<behavior>`, no molde de
`tests/unit/entrega-digests.test.ts` (mesmos helpers `job/needs/passos/runs/indiceDoPasso`, `js-yaml` por `createRequire`;
o YAML do `js-yaml` 4 lê a chave `on` como texto). Em `tests/unit/entrega-digests.test.ts`, tirar o caso "o texto não cita
o alias de migração do npm (01-ARQUITETURA §8)" deixando no lugar um comentário datado ("até 09/12/2026 este caso exigia
que o workflow não citasse o atalho; a regra do Theo mudou — quick 261209-hwm; a guarda nova está em
entrega-migracao.test.ts").

Depois, `.github/workflows/entrega.yml`:

1. `on.workflow_dispatch.inputs`: `aplicar_destrutiva` (choice nao/sim, default nao; descrição "Aplicar migração que APAGA
   dado? Só 'sim' depois do sim do Theo no chat.") e `migracao_destrutiva` (string, default vazio; descrição "Nome exato
   do(s) arquivo(s) aprovado(s), ex. 0033_x.sql — vários separados por vírgula."). A concorrência do topo fica como está
   (anotar no comentário o resíduo aceito: um push no meio da migração cancela o run; o migrador usa uma transação só, e o
   run seguinte redetecta).
2. Job `banco`: logo depois de "Aplicar o schema no banco de teste PELA imagem ferramentas", um passo novo que roda, com
   `set -o pipefail`, `docker run --rm --network host -e DATABASE_URL="${{ env.DATABASE_URL_TESTE }}"
   "${{ env.IMAGEM_BASE }}@${{ needs.construir.outputs.digest_ferramentas }}" node scripts/migracoes-pendentes.mjs` e exige
   na linha `RESULTADO_JSON=` o `"situacao":"nenhuma"` — prova, antes do `publicar`, que a CLI que o servidor vai rodar
   existe na imagem, carrega o `pg` e escreve a linha que o `implantar` lê.
3. Job `implantar`: `needs: [construir, publicar]`; `timeout-minutes: 15` (o backup com rclone + a migração não cabem nos
   5 de antes); depois do checkout, `actions/setup-node@v5` com `node-version: "24.19.0"` sem cache e sem `npm ci` (só para
   o `--portao`). Mantidos como estão: "Configurar chave SSH", "Ressincronizar o compose.yml", "Publicar — pull e up
   nomeando o serviço app" e "Verificar /api/health pelo domínio". Novos, nesta ordem, entre o compose.yml e o "Publicar":
   - `id: pendentes`, "Descobrir as migrações pendentes do banco de produção (pela ferramentas do commit, só leitura)", `if:
     vars.MIGRAR_NO_PIPELINE != 'false'`: env `DIGEST_FERRAMENTAS` das saídas de `construir`; valida no runner o digest
     (`^sha256:[0-9a-f]{64}$`) e a base (`^ghcr\.io/[a-z0-9._/-]+$`) ANTES de compor o comando remoto; por ssh, em
     `/opt/amassa`, `docker pull -q` da referência `<base>@<digest>` e
     `IMAGEM_FERRAMENTAS='<ref>' docker compose run --rm -T ferramentas node scripts/migracoes-pendentes.mjs`, com a saída
     em `tee "$RUNNER_TEMP/pendentes.txt"` e `set -o pipefail`; pega a última linha `RESULTADO_JSON=`, extrai `situacao` com
     `jq`, exige um dos três valores (senão `::error::` e exit 1 — nunca seguir sem saber) e grava `situacao` e
     `resultado` em `$GITHUB_OUTPUT`.
   - "Portão das migrações que apagam dado", `if: vars.MIGRAR_NO_PIPELINE != 'false'`: `node scripts/migracoes-pendentes.mjs
     --portao` com env `RESULTADO_JSON: ${{ steps.pendentes.outputs.resultado }}`, `EVENTO: ${{ github.event_name }}`,
     `APLICAR_DESTRUTIVA: ${{ inputs.aplicar_destrutiva }}`, `MIGRACAO_DESTRUTIVA: ${{ inputs.migracao_destrutiva }}`.
   - "Baixar a imagem app do commit antes de migrar (pelo digest — encurta a janela)": por ssh, `docker pull -q` de
     `<base>@<digest_app>` (validado igual); NÃO move a tag `:latest` local.
   - `id: backup`, "Backup do banco antes de migrar (30 dias no servidor)": um script remoto por `ssh … 'sh -s'` com
     heredoc de delimitador entre aspas (nada se expande no runner), sem `set -x` e sem nunca ler o `.env`: entra em
     `/opt/amassa`; sem `scripts/backup.sh` executável, sai com a frase "o backup.sh do servidor sumiu — Roteiro 3, passo
     6"; `mkdir -p backups/antes-de-migrar`; uma marca com `mktemp` dentro da pasta; roda
     `BACKUP_DIR=/opt/amassa/backups/antes-de-migrar BACKUP_RETENCAO_DIAS=30 BACKUP_DIA_DO_MES=nunca
     ./scripts/backup.sh --agora` guardando o código de saída sem abortar; acha o `amassa-*.sql.gz` mais novo que a marca
     (`find -maxdepth 1 -newer`); apaga a marca; exige `-s` e `gzip -t` no arquivo (falhou → exit 1); imprime
     `BACKUP_ARQUIVO=<caminho absoluto>`; se o `backup.sh` saiu diferente de zero com o arquivo íntegro, imprime
     `AVISO_BACKUP=…` (cópia externa — Drive, fotos ou anexos — falhou; o dump local está íntegro) e sai 0. No runner:
     `arquivo` em `$GITHUB_OUTPUT`; `AVISO_BACKUP` vira `::warning::`; falha vira `::error::Backup antes de migrar falhou
     — nada foi migrado nem implantado; produção continua como estava. Roteiro 27.` e exit 1.
   - "Aplicar as migrações pendentes (pela ferramentas do commit)": por ssh, `IMAGEM_FERRAMENTAS='<ref>' docker compose run
     --rm -T ferramentas npm run db:migrate`; se falhar, `::error::` em português: a migração falhou; o banco continua como
     antes dela (o migrador aplica as pendentes numa transação só); o app novo NÃO foi implantado e produção segue com o
     anterior; backup de antes em `${{ steps.backup.outputs.arquivo }}` (via env); Roteiro 27, "Se a migração falhar"; exit 1.
   - "Conferir que não sobrou migração pendente": roda a CLI de novo como no passo pendentes; `situacao` tem de ser
     `nenhuma`, senão `::error::` e exit 1 (o app não sobe).
   Os passos "Baixar a imagem app…", backup, aplicar e conferir têm
   `if: steps.pendentes.outputs.situacao == 'automatica' || steps.pendentes.outputs.situacao == 'destrutiva'` (casamento
   positivo: sem saída, não migra; e o passo pendentes já falhou se a saída fosse inválida).
   - Depois de "Verificar /api/health pelo domínio", "Conferir as rotas de saúde da estrutura do banco", `if:
     vars.MIGRAR_NO_PIPELINE != 'false'`, env `SITE_URL` da `vars.NEXT_PUBLIC_SITE_URL`: para cada pasta de
     `app/api/health/*/` do checkout menos `backup`, até 3 tentativas de `curl -s -o /dev/null -w '%{http_code}'` com 3 s
     entre elas; junta as que não deram 200 e, se houver, `::error::` listando-as ("o app está no ar, mas estas rotas dizem
     que falta estrutura no banco …") e exit 1; depois, `/api/health/backup` diferente de 200 vira só `::warning::` (o
     motivo se lê com `curl`; não bloqueia a entrega).
   Variáveis com segredo só por `${{ secrets.* }}` (pode-se pôr `VPS_USUARIO@VPS_HOST` num env do job para não repetir);
   nenhum IP, senha ou URL de banco no arquivo.
4. Comentários: o cabeçalho do arquivo ganha a fila nova do `implantar` com data; e os trechos que afirmam a regra velha
   (`e2e` ~220–224, `banco` ~369–372 e ~385–387, `implantar` ~486–488 e ~555–560) ganham a regra nova com a data e a
   citação do Theo, preservando a frase antiga como "Até 09/12/2026 …". No `implantar`, um comentário com a ordem
   escolhida e por quê (a janela da 0032 de 10–30 s com o app velho; a ordem inversa e por que perde — ver `<context>`).
   Os comandos do `e2e` e do `banco` que usam `npx tsx db/migrate.ts` não mudam.

Por fim, `actionlint` se houver: no PATH, ou `MSYS_NO_PATHCONV=1 docker run --rm -v "C:/Users/apont/amassa:/repo" -w /repo
rhysd/actionlint:latest -color` (imagem oficial do actionlint; se não puder ser baixada, registrar no SUMMARY e confiar no
`js-yaml` dos testes). Nenhum push: o comportamento de verdade do `implantar` só se prova no primeiro run.
  </action>
  <verify>
    <automated>npx vitest run tests/unit/entrega-digests.test.ts tests/unit/entrega-migracao.test.ts tests/unit/migracoes-pendentes.test.ts</automated>
  </verify>
  <done>As guardas do workflow novo passam e as antigas (menos a da regra velha) continuam verdes; o `implantar` descobre as pendentes pela `ferramentas` do commit, para nas destrutivas sem aprovação exata, faz o backup de 30 dias, migra, reconfere, sobe o app e confere as rotas de saúde, nessa ordem; o `banco` prova a CLI dentro da imagem antes do `publicar`; `actionlint` rodado ou a ausência dele registrada.</done>
</task>

<task type="auto">
  <name>Tarefa 3: a regra nova onde a velha estava, o Roteiro 27, o Roteiro 26 e o estado — e o `npm run verificar` final</name>
  <files>docs/operacao/27-migracao-no-pipeline.md, docs/operacao/26-migracao-logins.md, .claude/CLAUDE.md, .planning/PROJECT.md, README.md, amassa-plataforma/01-ARQUITETURA.md, db/migrate.ts, .planning/STATE.md, .planning/PROXIMA-SESSAO.md, .planning/quick/261209-hwm-migracao-automatica-no-pipeline-com-back/261209-hwm-SUMMARY.md, ESTADO-ATUAL.md, Claude outputs/RETOMAR-AQUI.md, Claude outputs/FILA-DO-CODE.md</files>
  <read_first>docs/operacao/26-migracao-logins.md (inteiro), docs/operacao/22-migracao-polimento.md (só o Resumo e "Se der errado" — molde de tom e tamanho), docs/operacao/03-backup-e-restauracao.md (passo 6 ~345–395, seção 13 ~940–1080 — o restaurar.sh), docs/operacao/01-preparar-servidor.md (~380–420 e ~495–560), .claude/CLAUDE.md (Constraints), .planning/PROJECT.md 210–225, README.md 125–150 e 260–300, amassa-plataforma/01-ARQUITETURA.md 270–285 e 425–456, db/migrate.ts, .planning/STATE.md (frontmatter `stopped_at` e a tabela de quick tasks ~1818), .planning/PROXIMA-SESSAO.md (topo), Claude outputs/FILA-DO-CODE.md (item 14, ~401 até o fim)</read_first>
  <action>
Medir antes de escrever estado (regra do CLAUDE.md): `git fetch`; `git log origin/main..main --oneline`; `gh run list -L 3`;
`curl -s -o /dev/null -w "%{http_code}"` de `https://amuleto.art.br/api/health/logins` e `/api/health/backup`. Cada
afirmação de estado nova carrega essa evidência.

1. Criar `docs/operacao/27-migracao-no-pipeline.md` (no molde dos roteiros 22/26, até ~200 linhas, para o Theo):
   "Quando ler" (antes do primeiro push depois de 09/12/2026 — vai junto da 261209-fxm e do Roteiro 26 — e toda vez que o
   pipeline parar numa migração que apaga); Resumo (a regra nova com a citação "Boa. pode ser" e a data; a ordem e por quê;
   a janela da 0032 em segundos); **"O que você faz no servidor: nada"** — com a evidência do `<context>` (usuário `theo`,
   grupo `docker`, dono de `/opt/amassa` e de `backups/`, chave sem `command=`, crontab com o `backup.sh`, rclone dele) e
   uma conferência OPCIONAL de um minuto, só leitura, para rodar antes do push (`whoami`; `id -nG` com `docker`;
   `ls -l /opt/amassa/scripts/backup.sh` executável; `ls -ld /opt/amassa/backups` com `drwx------ theo`;
   `crontab -l | grep backup.sh`; `grep -c '^BACKUP_' /opt/amassa/.env` igual a 0 — com o que deve aparecer e "se não
   bater, pare e chame"); "O que o pipeline faz" (os passos novos pelo nome com que aparecem na aba Actions e o que cada um
   escreve no log — inclusive `BACKUP_ARQUIVO=` e "0032_logins.sql — só acrescenta ou renomeia"); "Como ele decide o que
   apaga" (as regras em linguagem simples, "na dúvida, destrutiva", e o resíduo: um UPDATE que sobrescreve valor sem
   zerá-lo passa como automático — o backup de antes cobre); "Quando ele para" (run vermelho no Portão; nada migrado nem
   implantado; `:latest` do GHCR já é o commit novo — não rodar `docker compose pull app` à mão; o push seguinte para de
   novo enquanto a destrutiva estiver pendente); "Aprovar uma migração que apaga" (o Theo diz "sim" no chat nomeando o
   arquivo; o Code roda `gh workflow run entrega.yml --ref main -f aplicar_destrutiva=sim -f migracao_destrutiva=<arquivo>`;
   o run refaz o pipeline inteiro, ~25 min; não aprovar = reescrever a migração num commit novo, que só é possível porque
   ela não foi aplicada); "Onde ficam os backups" (`/opt/amassa/backups/antes-de-migrar/amassa-AAAA-MM-DD-HHMM.sql.gz`, 30
   dias, nunca mensal; cópia no Drive na mesma pasta do diário, que não apaga nada); "Se a migração falhar" (banco como
   antes — transação única —, app anterior no ar, o que copiar e mandar; restaurar NÃO é o primeiro passo);
   "Restaurar o backup de antes" (só se algum dado tiver sido estragado: o comando do Roteiro 3 §13 com `--arquivo
   /opt/amassa/backups/antes-de-migrar/<arquivo>`); "Caminho de volta" (desligar sem mexer em código: variável de
   repositório `MIGRAR_NO_PIPELINE` = `false` em Settings → Secrets and variables → Actions → Variables — o `implantar`
   volta a só `pull`/`up`, e migração volta a ser à mão pelos roteiros antigos; religar: apagar a variável ou pôr `true`);
   "Resíduos aceitos" (push no meio da migração cancela o run — transação desfeita ou completa, o run seguinte redetecta;
   `/api/health/backup` fora de 200 só avisa). Sem IP, sem senha, sem conteúdo do `.env`.
2. `docs/operacao/26-migracao-logins.md`: nota datada no topo — desde 09/12/2026 (quick 261209-hwm) o pipeline faz
   sozinho os Passos 2 a 4 (backup em `antes-de-migrar/`, a 0032, o implantar, nessa ordem), e o roteiro vira: Passo 1
   opcional antes do push (as contagens), push e esperar o run TODO verde (Roteiro 27 diz o que ver no log), Passo 5 e 6
   como estão, e o caminho de volta com o backup do pipeline no lugar do Passo 2. Preservar o "Quando rodar" antigo em
   itálico datado ("Até 09/12/2026 dizia: … Nunca pelo pipeline."). Em "A janela" e no primeiro item de "Se der errado",
   notas datadas: a janela agora é do outro lado e de segundos (o app velho lendo `email`), e migração que falha não troca
   o app. Uma linha explicando que o cabeçalho da `0032_logins.sql` é de antes da regra nova e não se edita.
3. `.claude/CLAUDE.md` e `.planning/PROJECT.md`, Constraints "Migrações": a regra nova (pipeline aplica depois de backup
   de 30 dias, antes de implantar, confere a saúde; destrutiva para e só segue com o "sim" do Theo no chat via
   `workflow_dispatch` com o nome do arquivo; detector `scripts/migracoes-pendentes.mjs`; Roteiro 27), com "(regra do
   Theo, 09/12/2026, no chat: \"Boa. pode ser\" — quick 261209-hwm)" e, em itálico, "Até 09/12/2026 dizia: aplicadas à
   mão, depois de um backup, por alguém que está olhando. Nunca pelo pipeline automático."
4. `README.md`: "### Aplicar migração" passa a dizer a regra nova (o comando à mão continua como caminho de volta, com
   `MIGRAR_NO_PIPELINE=false`); o item 6 (`implantar`) da descrição do pipeline ganha os passos novos e perde "Nenhum passo
   deste pipeline aplica migração" (preservado em itálico datado); a lista de variáveis ganha `MIGRAR_NO_PIPELINE` (ausente
   = ligado; `false` = o `implantar` não migra). `amassa-plataforma/01-ARQUITETURA.md`: no Deploy (item 4) e na §8, nota
   datada com a regra nova, preservando o texto antigo. `db/migrate.ts`: só o comentário das linhas 11–12 (invocado pelo
   job `implantar` depois do backup, ou à mão pelo comando dos roteiros — Roteiro 27).
5. Estado (à mão): `.planning/STATE.md` — `stopped_at` ganha na frente a frase de 09/12 desta quick (feita no `main` local,
   NÃO publicada; vai junto da 261209-fxm; o primeiro push já aplica a 0032 pelo caminho novo; nada no servidor — Roteiro
   27; com a evidência medida) e "Antes:" para o resto; uma linha nova na tabela de quick tasks, no formato da 261209-fxm
   (se o fluxo do quick também acrescentar a linha depois, fica uma só). `.planning/PROXIMA-SESSAO.md` — topo atualizado:
   o próximo passo do Theo é o push (as duas quicks), opcionalmente depois da conferência de 1 minuto do Roteiro 27; o
   Roteiro 26 virou conferência. Fora do git: `ESTADO-ATUAL.md`, `Claude outputs/RETOMAR-AQUI.md` e
   `Claude outputs/FILA-DO-CODE.md` — item 15 novo "Migração automática no pipeline, com backup antes — 🟡 FEITO NO
   `main` LOCAL em 09/12/2026, NÃO PUBLICADO" (sem ✅ até o primeiro run verde depois do push), e no item 14 uma nota
   datada: o pipeline aplica a 0032; o Roteiro 26 virou conferência.
6. Rodar `npm run verificar` (uma vez, no fim — lint, tsc, verificar-acoes, unitários e test:migracoes). Nenhum
   `npm run test:e2e` (nada do app muda). Escrever o SUMMARY com: os comandos rodados de fato; o que está provado
   (unitários do detector e do portão, a CLI contra Postgres no `test:migracoes`, as guardas do YAML, actionlint ou a falta
   dele) e o que só o primeiro push prova (o ssh, o `docker compose run` com a imagem pelo digest, o `backup.sh` do host, a
   escrita em `antes-de-migrar/`, as rotas de saúde no domínio); as decisões deste plano (ordem migrar → implantar e a
   janela; backup pelo `backup.sh` do host; Drive que falha = aviso; UPDATE que zera, SQL dinâmico e ilegível =
   destrutivo; run vermelho quando para; variável `MIGRAR_NO_PIPELINE`; nenhum ajuste de servidor, com a evidência).
  </action>
  <verify>
    <automated>npm run verificar && grep -n "MIGRAR_NO_PIPELINE" docs/operacao/27-migracao-no-pipeline.md README.md && grep -n "09/12/2026" .claude/CLAUDE.md .planning/PROJECT.md docs/operacao/26-migracao-logins.md && grep -n "antes-de-migrar" docs/operacao/27-migracao-no-pipeline.md docs/operacao/26-migracao-logins.md</automated>
  </verify>
  <done>`npm run verificar` exit 0; o Roteiro 27 existe e diz, com evidência, que nada muda no servidor; a regra nova está em CLAUDE.md, PROJECT.md, README, 01-ARQUITETURA, `db/migrate.ts`, `entrega.yml` e Roteiro 26 com a antiga preservada e datada; STATE, PROXIMA-SESSAO, ESTADO-ATUAL, RETOMAR-AQUI e FILA (item 15, sem ✅) atualizados com a evidência medida; SUMMARY escrito; nada publicado.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| `workflow_dispatch` → runner | entradas digitadas por quem tem escrita no repositório entram num job que tem a chave SSH de produção |
| runner → VPS (ssh como `theo`) | comandos compostos no runner rodam no shell do servidor com acesso ao Docker e ao banco |
| `.sql` do commit → banco de produção | o SQL versionado passa a ser executado em produção sem uma pessoa olhando |
| log do Actions → internet | o repositório é público: tudo o que o job imprime é público |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-hwm-01 | Tampering / Elevation | entradas do dispatch nos `run:` (injeção de script) | high | mitigate | entradas só por `env:`; `entrega-migracao.test.ts` reprova qualquer `${{ inputs.` ou `github.event.inputs` em `run`; o `--portao` só compara texto |
| T-hwm-02 | Tampering | comando remoto do ssh composto com digest e base da imagem | high | mitigate | digest validado `^sha256:[0-9a-f]{64}$` e base `^ghcr\.io/[a-z0-9._/-]+$` no runner antes de compor; o script do backup vai por heredoc com delimitador entre aspas, sem interpolação |
| T-hwm-03 | Tampering (perda de dado) | detector classifica como automática uma migração que apaga | high | mitigate | regras conservadoras (DROP por lista curta, CASCADE, EXECUTE dinâmico, UPDATE que zera, ilegível = destrutiva; corpos `$tag$` lidos como SQL); fotografia do histórico no unitário; backup de 30 dias + Drive antes de TODA migração; transação única. Resíduo aceito: UPDATE que sobrescreve sem zerar |
| T-hwm-04 | Repudiation / Tampering | aprovação velha aplicada a outra migração destrutiva | medium | mitigate | `decidirPortao` exige o conjunto EXATO de arquivos destrutivos pendentes; diferente → para e diz os dois conjuntos |
| T-hwm-05 | Denial of Service | migração que falha deixa produção inconsistente | high | mitigate | migrar ANTES do `up -d app`; transação única; falha → `up` não roda, log com o backup e o Roteiro 27; reconferência de pendentes antes do `up`; rotas de saúde da estrutura depois |
| T-hwm-06 | Information Disclosure | log público (caminhos, erro do pg_dump/rclone, URL de banco) | medium | mitigate | a CLI nunca imprime `DATABASE_URL`; nenhum `set -x`, nenhum `cat`/`grep` do `.env` no pipeline; só caminhos já públicos nos roteiros; motivos citam SQL já público no repositório |
| T-hwm-07 | Elevation of Privilege | detector roda com o papel dono (`DATABASE_URL_MIGRACAO`) | medium | mitigate | `set default_transaction_read_only = on` + só `select`; a prova (a) do `test:migracoes` mostra que o schema `drizzle` não é criado |
| T-hwm-08 | Information Disclosure | dumps de antes da migração no disco do servidor | medium | mitigate | gravados dentro de `/opt/amassa/backups` (`chmod 700`, dono `theo` — Roteiro 03); rotação de 30 dias; Drive pelo mesmo caminho do diário |
| T-hwm-09 | Elevation of Privilege | quem pode disparar o dispatch | medium | accept | só quem tem escrita no repositório — que já pode publicar qualquer código na `main`; a regra do Roteiro 27 é que o Code só dispara depois do "sim" do Theo no chat nomeando o arquivo |
| T-hwm-10 | Denial of Service | `cancel-in-progress` cancela o run no meio da migração | low | accept | transação única (fica antes ou depois, nunca no meio); o run que cancelou redetecta e implanta; anotado no workflow e no Roteiro 27 |
| T-hwm-SC | Tampering | instalação de pacotes | low | accept | nenhum pacote novo (`pg` e `js-yaml` já instalados); `actionlint` opcional pela imagem oficial `rhysd/actionlint`, só leitura do repositório |
</threat_model>

<verification>
- `npx vitest run tests/unit/migracoes-pendentes.test.ts tests/unit/entrega-digests.test.ts tests/unit/entrega-migracao.test.ts` verde.
- `npm run test:migracoes` com a prova `provarDetectorDePendentesEmBancoProprio` (a CLI de verdade contra Postgres: 33 → destrutiva sem criar schema; até 0023 → [0024, 0025]; até 0031 → [0032] automática; até 0032 → nenhuma).
- `npm run verificar` exit 0 uma vez, no fim.
- `actionlint` (PATH ou imagem `rhysd/actionlint`) sem erro, ou a ausência registrada no SUMMARY.
- Sem e2e (nenhum arquivo de `app/`, `components/` ou `lib/` muda). Sem push. Servidor intocado.
- O SUMMARY separa o provado aqui do que só o primeiro run do `implantar` prova.
</verification>

<success_criteria>
- Um push com só migrações de acréscimo/renomeação faz, sem ninguém no terminal: backup de 30 dias → migração → app novo → rotas de saúde 200 (provado no primeiro run; aqui, pelas guardas e pela CLI contra Postgres).
- Um push com migração que apaga para vermelho antes de tocar no banco ou no app, e diz exatamente o comando de aprovação; o dispatch com o nome exato segue.
- A `0032_logins.sql` é classificada como automática e vai no primeiro push.
- O Theo não precisa mudar nada no servidor; o Roteiro 27 diz por quê e como desligar.
- A regra velha está preservada e datada onde estava; o estado diz a verdade medida.
</success_criteria>

<output>
Create `.planning/quick/261209-hwm-migracao-automatica-no-pipeline-com-back/261209-hwm-SUMMARY.md` when done
</output>
