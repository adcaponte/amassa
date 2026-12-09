# Roteiro 27 — Migração no pipeline, com backup antes

**Quando ler:** **antes do primeiro push depois de 09/12/2026** — ele vai junto da quick `261209-fxm` e do
Roteiro 26, e é o primeiro a aplicar uma migração (a `0032_logins`) pelo caminho novo —, e **toda vez que o
pipeline parar numa migração que apaga dado**. Escrito em 09/12/2026 pela quick `261209-hwm`, **sem ter rodado em
produção**: o comportamento de verdade do `implantar` só se prova no primeiro run. Se algo divergir do descrito,
**pare e chame**.

---

## Resumo

**A regra nova** (sua, no chat, em 09/12/2026: **"Boa. pode ser"**): o pipeline aplica sozinho, logo antes de
implantar o app, as migrações pendentes que só **acrescentam ou renomeiam** (CREATE, ADD COLUMN, RENAME, índices,
constraints, grants, gatilhos, UPDATE de preenchimento), com um **backup do banco feito imediatamente antes**,
guardado **30 dias** no servidor e copiado ao Drive pelo mesmo caminho do backup diário. Se alguma pendente **apaga**
dado, o pipeline **para antes do backup, da migração e do app**, e só segue depois do seu **"sim" no chat** — o Code
dispara a aplicação pelo GitHub com o nome exato do arquivo. *Até 09/12/2026 a regra era: migrações aplicadas à mão,
depois de um backup, por alguém que está olhando; nunca pelo pipeline automático.*

**A ordem: backup → migrar → implantar o app.** Assim a migração que só acrescenta **não abre janela nenhuma** (o app
velho lê colunas explícitas e não enxerga o que nasceu), a que renomeia abre **segundos**, e a que falha **não troca o
app**. Na `0032` (renomeia `fornecedores.email` → `login`) a janela vai do fim da migração até o app novo atender —
da ordem de **10 a 30 segundos**, com o app velho procurando `email`: a ficha e a edição de fornecedor falham nesse
intervalo, e nada é gravado errado (a escrita falha inteira). A ordem inversa deixaria o app novo quebrado durante o
backup e a migração inteiros, e no ar sobre o banco velho se a migração falhasse.

---

## O que você faz no servidor: nada

O `implantar` entra no servidor como `theo` (o segredo `VPS_USUARIO` — Roteiro 1, passo 9), com a chave de deploy,
e esse usuário já faz tudo o que os passos novos pedem:

- **está no grupo `docker`** (Roteiro 1, passo 7: `sudo usermod -aG docker theo`) — roda `docker pull` e
  `docker compose run … ferramentas`, como você fez em todos os roteiros de migração (3 a 26);
- **é dono de `/opt/amassa`** (Roteiro 1, passo 8: `sudo chown theo:theo /opt/amassa`) e de `/opt/amassa/backups`
  (Roteiro 3, passo 6: `chmod 700`) — cria `backups/antes-de-migrar/` e escreve lá;
- **a chave de deploy entra sem restrição de comando** (Roteiro 1, passo 9: `cat ~/.ssh/deploy_amassa.pub >>
  ~/.ssh/authorized_keys`, sem `command=`) — roda o que o job mandar, como já roda o `pull`/`up`;
- **o crontab dele já roda `/opt/amassa/scripts/backup.sh` toda noite** (Roteiro 3, passo 9; Roteiro 12) com o
  `rclone` configurado para ele (Roteiro 3, passo 7) — o mesmo script, chamado com `--agora`, faz o backup de antes.

**Conferência opcional, só leitura, de um minuto** (no servidor, antes do push, se quiser certeza antes do primeiro
run — nada aqui muda coisa alguma):

```bash
whoami
id -nG
ls -l /opt/amassa/scripts/backup.sh
ls -ld /opt/amassa/backups
crontab -l | grep backup.sh
grep -c '^BACKUP_' /opt/amassa/.env
```

**O que você deve ver:** `theo`; uma lista com **`docker`**; o `backup.sh` com **`x`** nas permissões (`-rwx…`); a
pasta como **`drwx------ … theo theo`**; a linha do cron com o `backup.sh`; e **`0`** (o `.env` não define nenhuma
variável `BACKUP_…` — se definisse, mudaria o destino ou a retenção do backup de antes). **Se algo não bater, pare e
chame** antes do push.

---

## O que o pipeline faz (aba Actions → o run → job "Implantar no VPS")

1. **Ressincronizar o compose.yml do servidor** — como sempre.
2. **Descobrir as migrações pendentes do banco de produção** — roda a imagem `ferramentas` **deste commit** (pelo
   digest) e lê a tabela de controle do Drizzle **só lendo**. O log diz a última aplicada e uma linha por pendente:
   `0032_logins.sql — só acrescenta ou renomeia`, ou `0033_x.sql — APAGA: DROP COLUMN — …`.
3. **Portão das migrações que apagam dado** — passa direto se nada apaga; senão, **para** (abaixo).
4. **Baixar a imagem app do commit antes de migrar** — encurta a janela.
5. **Backup do banco antes de migrar (30 dias no servidor)** — escreve `Backup de antes da migração:
   /opt/amassa/backups/antes-de-migrar/amassa-AAAA-MM-DD-HHMM.sql.gz`. Se só a cópia ao Drive falhar, vira **aviso
   amarelo** e segue (o dump local passou no `gzip -t`); se o dump falhar, **para** sem migrar.
6. **Aplicar as migrações pendentes** — `Migrações aplicadas com sucesso.`
7. **Conferir que não sobrou migração pendente** — `Banco em dia com o commit — segue para implantar o app.`
8. **Publicar — pull e up nomeando o serviço app** e **Verificar /api/health pelo domínio** — como sempre.
9. **Conferir as rotas de saúde da estrutura do banco** — uma linha `/api/health/<rota>: 200` por rota (agenda,
   estoque, fornecedores, lembretes, logins, polimento, producao, queimas). Qualquer uma fora de 200: run vermelho.
   `/api/health/backup` fora de 200 só avisa.

Sem migração pendente, os passos 4 a 7 aparecem **pulados** e o job leva o minuto de sempre.

---

## Como ele decide o que apaga

`scripts/migracoes-pendentes.mjs` lê **só os `.sql` pendentes**, sem os comentários e sem o que está entre aspas, e
marca como **destrutiva** quando acha: `DROP TABLE`, `DROP COLUMN` (com ou sem a palavra COLUMN), `DROP TYPE`,
`SCHEMA`, `SEQUENCE` ou `MATERIALIZED VIEW` — na prática, todo `DROP` que não seja de gatilho, índice, constraint,
função, procedimento, política, visão, default ou NOT NULL —; qualquer `DROP … CASCADE`; `TRUNCATE`; `DELETE FROM`;
troca de tipo de coluna (`ALTER COLUMN … TYPE`); `UPDATE … SET … = NULL`; `EXECUTE` de SQL montado na hora; e arquivo
que não dá para ler com segurança. **Na dúvida, destrutiva.** No histórico, isso marca exatamente a `0003`, a `0021`,
a `0024` e a `0025` — e a `0032` sai automática.

**Resíduo aceito:** um `UPDATE` que sobrescreve valor sem zerá-lo (`set preco = preco * 2`) passa como automático. O
backup de antes cobre.

---

## Quando ele para

O run fica **vermelho** no passo **"Portão das migrações que apagam dado"**, e o log e o resumo do run dizem o arquivo,
o motivo e o comando de aprovação. **Nada foi migrado nem implantado** — o banco e o app no ar continuam como
estavam. A imagem `:latest` do GHCR, porém, **já é a deste commit**: **ninguém rode `docker compose pull app` à mão no
servidor** até a migração ser aplicada. Todo push seguinte para no mesmo lugar enquanto a destrutiva estiver pendente.

---

## Aprovar uma migração que apaga

1. Você lê o motivo e diz **"sim"** no chat, **nomeando o arquivo**.
2. O Code roda, no computador:
   `gh workflow run entrega.yml --ref main -f aplicar_destrutiva=sim -f migracao_destrutiva=<arquivo>`
   (vários: separados por vírgula). O nome tem de ser **exatamente** o conjunto das pendentes que apagam — um
   arquivo trocado, a mais ou a menos, e o run para de novo dizendo o que foi aprovado e o que está pendente.
3. O run refaz o pipeline inteiro (~25 min) e, no `implantar`, faz backup, migra e implanta.

**Não aprovar** = reescrever a migração num commit novo — só é possível porque ela ainda não foi aplicada.

---

## Onde ficam os backups

`/opt/amassa/backups/antes-de-migrar/amassa-AAAA-MM-DD-HHMM.sql.gz` — **30 dias**, nunca cópia mensal; a saída do
último backup fica em `/opt/amassa/backups/antes-de-migrar/ultimo-backup.log` (no servidor, não no log público). A
cópia vai ao Drive **na mesma pasta do diário**, onde nada é apagado. Cada um também aparece em `execucoes_backup` e
em `/api/health/backup`, como o diário.

---

## Se a migração falhar

O run fica vermelho em **"Aplicar as migrações pendentes"**. **O banco continua como antes** (o migrador aplica todas
as pendentes numa transação só) e **o app anterior continua no ar** — o `up` não rodou. O log diz onde está o backup.
**Copie a mensagem de erro do log e mande ao Code** — a correção é uma migração nova, por um commit. **Restaurar não é
o primeiro passo**: nada foi mudado.

---

## Restaurar o backup de antes

**Só se algum dado tiver sido estragado** (por uma migração que passou e fez o que não devia). No servidor, o comando
do Roteiro 3, §13, com o arquivo de antes da migração:

```bash
docker compose stop app
gzip -t /opt/amassa/backups/antes-de-migrar/<ARQUIVO> && echo "arquivo íntegro"
/opt/amassa/scripts/restaurar.sh --arquivo /opt/amassa/backups/antes-de-migrar/<ARQUIVO> --banco amassa --confirmar
docker compose up -d app
```

Leia o Roteiro 3, §13, antes — ele diz o que conferir em cada passo. O app que sobe tem de ser o de antes da
migração (reverter o commit e esperar o run verde), senão ele procura a estrutura nova num banco velho.

---

## Caminho de volta: desligar sem mexer em código

No GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**, nome
**`MIGRAR_NO_PIPELINE`**, valor **`false`**. O `implantar` volta a ser o de antes (só `pull`/`up`/`/api/health`), e
migração volta a ser à mão pelos roteiros antigos (backup com `./scripts/backup.sh --agora`, depois
`docker compose run --rm ferramentas npm run db:migrate`). Religar: apagar a variável ou pôr `true`.

---

## Resíduos aceitos

- **Push no meio da migração cancela o run** (o pipeline cancela o run anterior da mesma branch). A transação fica
  inteira ou desfeita, nunca pela metade, e o run seguinte redetecta o que está pendente.
- **`/api/health/backup` fora de 200** depois do implantar só avisa — fala do backup diário, não da estrutura.
- **O que só o primeiro run prova:** o ssh com os passos novos, o `docker compose run` com a imagem pelo digest, o
  `backup.sh` do host em `antes-de-migrar/` e as rotas de saúde no domínio. Daqui, sem acesso ao servidor, foram
  provados o detector (testes e um Postgres de verdade), as guardas do workflow e o script do backup num contêiner
  com um `backup.sh` de mentira.
