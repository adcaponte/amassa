# Roteiro 26 — Informações e logins: a publicação e a migração `0032`

> **Desde 09/12/2026 (quick `261209-hwm`; sua regra no chat: "Boa. pode ser") o pipeline faz sozinho os Passos 2 a
> 4** — o backup (em `/opt/amassa/backups/antes-de-migrar/`, 30 dias, e o Drive do diário), a `0032` e o
> `implantar`, **nessa ordem** (migra antes de subir o app). O detector classifica a `0032` como **automática** (só
> cria e renomeia). Este roteiro virou conferência:
>
> 1. **Passo 1 (opcional, antes do push):** as contagens de antes — servem para comparar no 5.2.
> 2. **Push e esperar o run TODO verde** (os sete jobs). O Roteiro 27 diz o que ver no log do `implantar`: a linha
>    `0032_logins.sql — só acrescenta ou renomeia`, o `Backup de antes da migração: …antes-de-migrar/…`,
>    `Migrações aplicadas com sucesso.` e as rotas de saúde em 200 — inclusive `/api/health/logins`.
> 3. **Passos 5 e 6** como estão.
> 4. **Caminho de volta** como está, com o backup do pipeline (`antes-de-migrar/`, o caminho sai no log) no lugar
>    do backup do Passo 2.
>
> **Os Passos 2, 3 e 4 abaixo ficam como registro** — e como o caminho à mão se a variável `MIGRAR_NO_PIPELINE`
> estiver em `false` (Roteiro 27, "Caminho de volta"). O cabeçalho da `db/migrations/0032_logins.sql` ("NÃO APLICAR
> sem o Roteiro 26 … nunca pelo pipeline") é de antes da regra nova e **não se edita**: arquivo de migração commitado
> não muda (o hash dele vai para a tabela de controle do Drizzle).

**Quando rodar:** **uma vez**, para publicar a quick `261209-fxm` (a seção "Informações e logins" do Início e o
"Login" no cadastro de fornecedor) — desde 09/12/2026 como conferência, pela nota acima. Escrito em 09/12/2026 pela
própria quick, **sem ter sido rodado**. Se algum passo divergir do descrito, o erro pode ser do roteiro: **pare
naquele passo** e não improvise. *Até 09/12/2026 dizia: "**uma vez**, para publicar a quick `261209-fxm` (…), com o
backup feito por você e olhando. **Nunca pelo pipeline.**"*

---

## Resumo

**O que a `0032_logins.sql` faz no banco.** Nada é apagado.

- **Cria `logins_avulsos`** — os logins de sites que não são fornecedores (nome, site, login; **sem senha**). Nasce
  vazia; o app pode ler, gravar, mudar e apagar (login avulso se apaga de verdade, com confirmação na tela).
- **Renomeia `fornecedores.email` para `fornecedores.login`**, e o check `fornecedores_email_comprimento` para
  `fornecedores_login_comprimento`. **Os valores ficam**, agora como login.

**O que a publicação traz:** a seção "Informações e logins" no Início (os dados da empresa com um copiar por linha e
um "Copiar tudo"; os cartões de login dos fornecedores com Site ou Login e dos logins avulsos); no cadastro de
fornecedor, "E-mail" virou "Login" e vem depois de "Site / loja online". O bloco do canto de cima da primeira
versão (`d14e081`), que vai junto nesta publicação, já foi substituído — você não o verá no ar.

**O que NÃO muda:** `.env`, `compose.yml`, `Caddyfile`, as pastas do host, os scripts de backup e o cron.

**Provada, não aplicada:** rodou no Postgres efêmero de `npm run test:migracoes` (`conferirLoginsAvulsos` e
`provarRenomeacaoDoLoginEmBancoProprio`, que grava um fornecedor com `email = 'cnpj'` num banco parado na `0031`,
aplica a `0032` e confere `login = 'cnpj'`) e no e2e. Em produção, o pipeline a aplica desde 09/12/2026 (nota do topo; *até 09/12/2026: "só você a aplica"*). Comandos do servidor: SSH como
`theo`, em `/opt/amassa`.

**Por que push antes de migrar (e não o contrário):** a `0032` viaja **dentro** da imagem `:ferramentas`, que só
existe depois do push — a mesma ordem do Roteiro 22. Por isso há uma janela curta (abaixo) entre o `implantar` e o
`db:migrate`. Vá do Passo 3 ao Passo 4 sem pausa. *(Caminho à mão. Desde 09/12/2026 o pipeline migra antes de subir o app — nota do topo.)*

**Estado medido em 09/12/2026, 15:21 UTC, no computador, depois de `git fetch` e sem tocar o servidor:**
`git log origin/main..main --oneline` → `2a773e2`, `eb8afc1`, `d14e081` (os três da quick) e `860cd1b` (só
documentação, da quick 261123-w5l), mais o commit de documentação desta quick (`docs(quick-261209-fxm)…`, o
último); `gh run list --limit 3` → o último run é o `45316959058` (24/11, success); `curl` de
`https://amuleto.art.br/api/health/logins` → **`404`**, `/api/health/polimento` → `200`, `/api/health/backup` →
`200`.

---

## Passo 1 — Guarda e contagem ANTES (no servidor)

```bash
hostname
whoami
cd /opt/amassa
docker compose exec postgres psql -U amassa_owner -d amassa -c "select current_database();"
docker compose exec postgres psql -U amassa_owner -d amassa -c "select (select count(*) from fornecedores) as fornecedores, (select count(email) from fornecedores) as com_email, (select count(*) from drizzle.__drizzle_migrations) as migracoes_aplicadas;"
curl -s -o /dev/null -w "%{http_code}\n" https://amuleto.art.br/api/health/logins
```

**O que você deve ver:** o host do VPS, `theo`, `amassa`; três números — anote-os — com
**`migracoes_aplicadas = 32`** (`0000` a `0031`, desde o Roteiro 22); e **`404`** (a rota ainda não foi
publicada). `migracoes_aplicadas` diferente de 32, ou `200`/`503` no `curl`: **pare aqui** e chame.

---

## Passo 2 — Backup, antes de tocar em qualquer coisa

```bash
./scripts/backup.sh --agora
echo $?
docker compose exec postgres psql -U amassa_owner -d amassa -c "select quando, sucesso, destino_externo_ok, fotos_bytes, fotos_destino_externo_ok, anexos_bytes, anexos_destino_externo_ok from execucoes_backup order by quando desc limit 1;"
```

**O que você deve ver:** nenhuma saída do backup e **`0`** no `echo`; uma linha com o horário de agora,
**`sucesso = t`**, **`destino_externo_ok = t`**, `fotos_bytes` e `anexos_bytes` maiores que zero e os dois
`_destino_externo_ok = t` — como no Passo 2 do Roteiro 22.

`echo` diferente de `0`, `sucesso = f`, algum `_ok = f` ou bytes vazios ou `0`: **pare aqui** — sem backup
verificado, não siga.

---

## Passo 3 — Publicar (no seu computador) e esperar o `implantar` TERMINAR

```bash
git status
git checkout main
git fetch
git log origin/main..main --oneline
git push
gh run list --limit 3
gh run view <o número do run>
```

**O que você deve ver:** árvore limpa; no `log`, os commits medidos acima (um que não reconhece: **pare e
pergunte**); e, repetindo `gh run list`, o run **`completed  success`**, com os sete jobs verdes no `gh run view`
(Qualidade, Construir, as duas fatias do E2E, Banco, Publicar e Implantar — como no Roteiro 22).

Vermelho ou cancelado antes do `implantar`: o app no ar continua o antigo e o banco está intacto — **não migre**,
chame. **A janela abre quando o `implantar` fica verde — vá direto ao Passo 4.**

---

## Passo 4 — `db:migrate`, logo em seguida (no servidor)

```bash
cd /opt/amassa
docker compose pull ferramentas
docker compose run --rm ferramentas ls db/migrations | grep 0032
docker compose run --rm ferramentas npm run db:migrate
echo $?
```

**O que você deve ver:** `0032_logins.sql` no `grep` (**faltou? pare** — a imagem é velha e o `db:migrate` diria
sucesso sem aplicar nada); **`Migrações aplicadas com sucesso.`**; e **`0`**. Diferente de `0`: **pare**, copie a
saída e vá ao caminho de volta.

---

## A janela — entre o `implantar` verde e o fim do `db:migrate`

> **Desde 09/12/2026 (quick `261209-hwm`) a janela é do outro lado e de segundos:** o pipeline migra ANTES de subir
> o app, então o que fica no ar entre o fim da migração e o app novo atender (~10 a 30 s) é o app **velho** lendo
> `fornecedores.email`, que já se chama `login` — a ficha e a edição de fornecedor falham nesse intervalo, nada é
> gravado errado. A janela descrita abaixo (o código novo sobre o banco sem a `0032`) só acontece no caminho à mão.

O código novo roda sobre o banco sem a `0032` (a coluna ainda se chama `email` e `logins_avulsos` não existe):

- a **ficha de um fornecedor** mostra o erro de carregar;
- **cadastrar ou editar fornecedor** mostra "Não deu para salvar. Nada foi gravado" — **nada é gravado errado**;
- no **Início**, a seção "Informações e logins" mostra os dados da empresa e, no lugar dos logins, o erro com
  "Tentar de novo";
- `/api/health/logins` responde **`503`**.

**Nada mais para:** a lista de fornecedores, desativar/reativar, os anexos, o campo Fornecedor da Despesa, Caixa,
Agenda, Produção, Estoque, Queimas e Lembretes leem colunas que não mudam.

---

## Passo 5 — Conferir: de fora e de dentro

**5.1 — De fora (no seu computador):**

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://amuleto.art.br/api/health/logins
curl -s https://amuleto.art.br/api/health/logins
```

**O que você deve ver:** **`200`** e `{"status":"ok"}` — a rota só responde `200` se `fornecedores.login` e
`logins_avulsos` existem (as duas nascem na `0032`). Era `404` antes do Passo 3 e `503` na janela; **`503` agora:** a
migração não aplicou, volte ao Passo 4.

**5.2 — De dentro, por SQL (no servidor):**

```bash
docker compose exec postgres psql -U amassa_owner -d amassa -c "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'fornecedores' and column_name in ('email', 'login');"
docker compose exec postgres psql -U amassa_owner -d amassa -c "select conname from pg_constraint where conname in ('fornecedores_email_comprimento', 'fornecedores_login_comprimento');"
docker compose exec postgres psql -U amassa_owner -d amassa -c "select (select count(*) from fornecedores) as fornecedores, (select count(login) from fornecedores) as com_login, (select count(*) from logins_avulsos) as logins_avulsos, (select count(*) from drizzle.__drizzle_migrations) as migracoes_aplicadas;"
```

**O que você deve ver:**

- **uma linha só, `login`** — o `email` sumiu;
- **uma linha só, `fornecedores_login_comprimento`**;
- comparado com o Passo 1: `fornecedores` **igual**; `com_login` **igual** ao `com_email` de antes;
  `logins_avulsos = 0`; **`migracoes_aplicadas = 33`**.

Contagem diferente, coluna `email` ainda lá ou check faltando: **pare e chame**.

---

## Passo 6 — A caminhada, no celular

1. Início → "Informações e logins": toque no copiar do CNPJ e cole numa nota — só o número.
2. "Copiar tudo" e cole — as sete linhas, uma por linha.
3. Um fornecedor que tinha e-mail aparece como cartão, com o antigo e-mail no Login; toque no site — abre numa aba
   nova.
4. "Adicionar login": três campos (Nome, Site, Login), **nenhum de senha**; salve, edite, remova — a confirmação
   diz o que se perde.
5. Cadastros › Fornecedores › um fornecedor › Editar: "Site / loja online" antes de "Login", e o valor antigo do
   e-mail no Login.

---

## Se der errado: o caminho de volta

- **A migração falhou no pipeline** (desde 09/12/2026, quick `261209-hwm`: run vermelho em "Aplicar as migrações
  pendentes"). **Nada ficou aplicado** (transação única) e **o app anterior continua no ar** — o `up` não rodou, não
  há janela. Copie a mensagem do log e chame; Roteiro 27, "Se a migração falhar". O item abaixo é o caminho à mão.
- **A migração falhou (código diferente de `0`).** **Nada ficou aplicado** (transação única). O app novo está no ar
  sobre o banco velho — a janela acima continua. Corrija para a frente (copie a saída e chame) ou volte o app, no seu
  computador: `git log --oneline --grep 261209-fxm origin/main` lista os commits da quick, do mais novo ao mais
  velho; `git revert --no-edit` em cada um, nessa ordem; `git push`; espere o run verde.
- **Falha DEPOIS da migração** (`503` com o `db:migrate` em `0`, SQL que não bate, telas quebradas). **Reverter só o
  app NÃO basta:** o código antigo lê `email`, que agora se chama `login` — a ficha e a edição de fornecedor
  quebrariam. **Corrija para a frente** (chame). Desfazer a `0032` de vez é outra migração (renomeia de volta e tira
  `logins_avulsos`), escrita por um plano, provada no `test:migracoes` e aplicada por este mesmo caminho, com
  backup antes. Nunca à mão no `psql`.
- **Restaurar o backup do Passo 2** (Roteiro 3) **só se algum dado tiver sido estragado** — compare o 5.2 com o
  Passo 1: iguais, não restaure.

Se nenhum caso descreve o que você vê: **pare e chame** antes de improvisar em produção.
