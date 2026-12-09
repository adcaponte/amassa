---
phase: quick-261209-fxm
plan: 1
subsystem: inicio, fornecedores, banco
tags: [inicio, logins, fornecedores, migracao, 0032, roteiro-26]
status: complete
requires:
  - "0031_polimento aplicada em produção (Roteiro 22)"
  - "MARCA.empresa (d14e081)"
provides:
  - "seção Informações e logins no Início (6º bloco)"
  - "logins_avulsos + fornecedores.login (migração 0032, NÃO aplicada em produção)"
  - "/api/health/logins"
  - "Roteiro 26"
affects:
  - "app/gestao/(app)/page.tsx"
  - "cadastro de fornecedores (E-mail → Login, depois do Site)"
  - "test:migracoes e limpeza geral (47 tabelas)"
tech-stack:
  added: []
  patterns:
    - "migração com rename gerada em dois passos do drizzle-kit e juntada à mão (snapshot do passo B com id/prevId do passo A)"
    - "bloco duplo do Início com erro só numa coluna (molde BlocoAnotacoes)"
key-files:
  created:
    - db/migrations/0032_logins.sql
    - db/migrations/meta/0032_snapshot.json
    - app/api/health/logins/route.ts
    - lib/logins/textos.ts
    - lib/logins/esquemas.ts
    - lib/logins/cartoes.ts
    - lib/logins/consultas.ts
    - lib/logins/acoes.ts
    - lib/inicio/dados-da-empresa.ts
    - components/amassa/inicio/botao-copiar-icone.tsx
    - components/amassa/inicio/cartoes-de-login.tsx
    - components/amassa/inicio/folha-login-avulso.tsx
    - components/amassa/inicio/confirmar-remover-login.tsx
    - components/amassa/inicio/bloco-informacoes-e-logins.tsx
    - tests/unit/logins-esquemas.test.ts
    - tests/unit/logins-cartoes.test.ts
    - tests/unit/inicio-dados-da-empresa.test.ts
    - tests/e2e/inicio-logins.spec.ts
    - docs/operacao/26-migracao-logins.md
  modified:
    - db/schema.ts
    - db/migrations/meta/_journal.json
    - lib/fornecedores/textos.ts
    - lib/fornecedores/esquemas.ts
    - lib/fornecedores/acoes.ts
    - lib/fornecedores/consultas.ts
    - components/amassa/cadastros/fornecedores/folha-fornecedor.tsx
    - components/amassa/cadastros/fornecedores/contatos-fornecedor.tsx
    - components/amassa/cadastros/fornecedores/ficha-fornecedor.tsx
    - components/amassa/inicio/dados-da-empresa.tsx
    - app/gestao/(app)/page.tsx
    - conteudo/marca.ts
    - scripts/testar-migracoes.mjs
    - scripts/provar-limpeza-geral.mjs
    - db/limpeza/limpeza-geral.sql
    - tests/unit/fornecedores-esquemas.test.ts
    - tests/unit/fornecedores-textos.test.ts
    - tests/unit/conferir-migracoes-da-imagem.test.ts
    - tests/unit/arvore-de-rotas.test.ts
    - tests/e2e/inicio.spec.ts
    - tests/e2e/fornecedores-lista.spec.ts
    - tests/e2e/apoio/semear-fornecedores.ts
    - docs/operacao/24-limpeza-geral.md
decisions:
  - "Ordem da publicação: push → implantar → db:migrate (a do Roteiro 22), não migrar antes do deploy como o CONTEXT sugeria — a 0032 viaja dentro da imagem :ferramentas, que só existe depois do push; a janela está escrita no Roteiro 26"
  - "logins_avulsos em FICA na limpeza geral (configuração da casa, não dado de uso) — 47 tabelas"
  - "Só fornecedor ATIVO com Site ou Login vira cartão de login"
  - "O Copiar tudo inclui a linha do nome (o texto colado num cadastro fica completo)"
  - "Login avulso se apaga de verdade (delete para amassa_app), com confirmação na tela"
metrics:
  duration: "~25 min (12:08–12:33 de Brasília)"
  completed: 2026-12-09
  tasks: 3
estimate:
  tokens: 150000
actuals:
  tokens: 96000
  tasks: 3
  commits: 3
---

# Quick 261209-fxm: Informações e logins no Início Summary

Seção "Informações e logins" no Início: os dados da empresa de `MARCA` com um copiar só-ícone por linha e um
"Copiar tudo", e os cartões de login (fornecedores ativos com Site ou Login, mais logins avulsos com
Nome/Site/Login que se adicionam, editam e removem com confirmação). No cadastro de fornecedor o "E-mail" virou
"Login" (texto livre) depois do "Site". Migração `0032_logins` (cria `logins_avulsos`, renomeia
`fornecedores.email` → `login` com o dado junto), `/api/health/logins` e o Roteiro 26. **Nada publicado,
servidor intocado, nenhum campo de senha.** A `0032` está provada no Postgres efêmero e NÃO foi aplicada em
produção.

## O que foi feito

**Tarefa 1 (traçador), `eb8afc1`.** Os quatro unitários em RED primeiro (15 falhas). Depois o rename no código
(`ROTULO_LOGIN`, `PLACEHOLDER_LOGIN` "cnpj, email ou usuário", `ROTULO_CARTAO_LOGIN`, `ariaCopiarLogin`; o Zod
`login` como texto livre, só o teto 160; a folha com Site onde era o E-mail e Login onde era o Site, sem teclado
de e-mail; o cartão Login depois do Site na ficha; `criarFornecedor` e `revalidarTelasDoFornecedor` passam a
revalidar o Início). Mais a tabela `loginsAvulsos` no schema, a `0032_logins.sql`, a rota
`/api/health/logins`, `conferirLoginsAvulsos` e `provarRenomeacaoDoLoginEmBancoProprio` no `test:migracoes`, e a
limpeza geral com `logins_avulsos` em FICA (guarda `<> 47`, prova com 47 tabelas e 10 rotas de saúde no caso (g)).

**Tarefa 2, `2a773e2`.** Os três unitários em RED primeiro. Depois `lib/logins/` (textos, esquemas, `cartoes`
puro, consultas, ações com `exigirUsuario()` na 1ª linha), `lib/inicio/dados-da-empresa.ts` puro e os
componentes: `BotaoCopiarIcone` (44×44, toast e fallback humano), `DadosDaEmpresa` reescrito, `CartoesDeLogin`,
`FolhaLoginAvulso` (exatamente três campos), `ConfirmarRemoverLogin` e `BlocoInformacoesELogins` (`try` próprio
só para os logins). Na página, sai o invólucro `md:flex-row` da `d14e081`: saudação e pílulas voltaram a ser
filhas diretas da coluna, como antes (`git diff d14e081~1 -- "app/gestao/(app)/page.tsx"` só mostra os imports,
os comentários e o 6º `Suspense`). Entra o sexto `Suspense`, com `BlocoEsqueleto` de 7 linhas e
`md:col-span-2`. Specs: `inicio.spec.ts` (6 blocos, `inicio-logins-vazio` no `@vazio-global`, sai o caso da
`d14e081`) e `inicio-logins.spec.ts` novo (a–e).

**Tarefa 3, docs.** Roteiro 26 (189 linhas), nota datada no Roteiro 24, verificação final e estado (STATE à mão,
PROXIMA-SESSAO, ESTADO-ATUAL, RETOMAR-AQUI e FILA-DO-CODE item 14, sem ✅).

## A condição de parada do `fornecedores.email` não disparou

Grep de 09/12/2026 em `app lib components scripts tests db` antes de renomear: o campo só era mostrado e copiado
(`lib/fornecedores/{esquemas,textos,acoes,consultas}.ts`, os três componentes do cadastro, dois unitários, a
semente e uma spec e2e, `scripts/testar-migracoes.mjs`). Nenhum `mailto:` (os do projeto são de `MARCA.email`),
nenhum PDF, importação ou envio de e-mail; a busca não lê o campo; o Zod nunca validou formato. Depois do rename,
o grep negativo do critério de aceite (`ROTULO_EMAIL`, `ROTULO_CARTAO_EMAIL`, `PLACEHOLDER_EMAIL`,
`ariaCopiarEmail`, `fornecedor-contato-email`, `fornecedores.email` em `app lib components tests`) não imprime
nada.

## O `db:generate` em dois passos

1. **Passo A**: schema com `logins_avulsos` e `fornecedores.login` + `fornecedores_login_comprimento`, mantendo
   `email`. `npm run db:generate -- --name logins` (só acréscimos, sem prompt) gerou `0032_logins.sql`,
   `meta/0032_snapshot.json` (id `f08c7b2c…`, prevId `75233cf4…` = o da 0031) e a entrada idx 32 do journal.
2. **Passo B**: sem `email` e o check dele. `npm run db:generate -- --name logins-passo-b` (só remoções, sem
   prompt) gerou `0033_logins-passo-b.sql` (`DROP CONSTRAINT` + `DROP COLUMN`) e `meta/0033_snapshot.json`
   (prevId = `f08c7b2c…`, conferido).
3. **Juntar**: `0032_snapshot.json` = conteúdo do 0033 com `id`/`prevId` do 0032 original; apagados o
   `0033_*.sql` e o `0033_snapshot.json`; tirada a entrada idx 33 do journal. `0032_logins.sql` reescrito à mão:
   cabeçalho, `CREATE TABLE` e FKs como o Passo A gerou, `RENAME COLUMN "email" TO "login"` e `RENAME CONSTRAINT`
   no lugar do `ADD COLUMN`/`ADD CONSTRAINT`, gatilho e grant.
4. **Prova**: `npm run db:generate -- --name conferencia` respondeu "No schema changes, nothing to migrate" (duas
   vezes: logo depois de juntar e de novo antes do `verificar`); `git status --porcelain db/migrations` só listou
   `0032_logins.sql`, `meta/0032_snapshot.json` e `meta/_journal.json`. O drizzle-kit nunca pediu terminal.

## Comandos rodados de fato (e o que deram)

| Comando | Resultado |
|---|---|
| `npx vitest run` nos 4 unitários da Tarefa 1 (RED) | 15 failed / 74 passed |
| idem, depois do rename | 89 passed |
| `npm run db:generate` com `--name logins`, `--name logins-passo-b` e `--name conferencia` (2×) | ver acima |
| `npm run verificar` (fim da Tarefa 1) | exit 0 em 58 s: 149 arquivos, 3369 testes; `conferirLoginsAvulsos` e `provarRenomeacaoDoLoginEmBancoProprio` ok; "Limpeza geral provada: 47 tabelas, 10 casos." |
| `npx vitest run` nos 3 unitários da Tarefa 2 (RED, depois GREEN) | 3 arquivos falhando (módulos inexistentes), depois 40 passed |
| `npm run lint`, `npx tsc --noEmit`, `npm run verificar-acoes`, `npm test` (fim da Tarefa 2) | exit 0; 128 ações, 0 violações; 152 arquivos, 3409 testes |
| `npm run verificar` (Tarefa 3) | exit 0 em 56 s: 152 arquivos, 3409 testes; `test:migracoes` verde (47 tabelas) |
| `docker ps` antes do e2e | nenhum `amassa_app_e2e` |
| `npm run test:e2e -- --grep "inicio\|fornecedores\|acessibilidade"`, a ÚNICA invocação | **339 passed, 2 skipped, 0 failed** em 2m29s (inclui os `vazio-*` inteiros, `inicio-logins.spec` a–e nos dois projetos, `fornecedores-*` e `acessibilidade` com o axe em `/gestao`) |
| `git fetch`; `git log origin/main..main`; `gh run list --limit 3`; `curl` das rotas de saúde (15:21 UTC) | `2a773e2`, `eb8afc1`, `d14e081`, `860cd1b` não publicados; último run `45316959058` (24/11); `/api/health/logins` 404, `/polimento` e `/backup` 200 |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Acessibilidade] O nome acessível do "Copiar tudo" começa pelo texto visível.** O plano não fixava
o `aria-label`; um rótulo como "Copiar todos os dados da empresa" não contém o texto visível "Copiar tudo" (WCAG
2.5.3). Ficou `ARIA_COPIAR_TUDO = "Copiar tudo: os dados da empresa"`. Commit `2a773e2`.

**2. [Rule 1 - Teste] Inputs da folha por `data-testid` no e2e.** `getByLabel("Login")` casaria também o próprio
diálogo (rotulado "Adicionar login"); a spec usa `login-avulso-nome` e `login-avulso-login`. Commit `2a773e2`.

**3. A dica "Sem senha…" fica visível no cabeçalho da folha** (`FolhaCabecalho descricaoVisivel`) em vez de
repetida no corpo: leitor de tela não a ouve duas vezes. Commit `2a773e2`.

### Decisões tomadas sem o Theo (registradas)

- **Ordem push → `implantar` → `db:migrate`**, desvio consciente da sugestão do CONTEXT ("migração antes do
  deploy"): a migração viaja dentro da imagem `:ferramentas`, que só existe depois do push. É a ordem de todos os
  roteiros desde o 15 (o Roteiro 22 é o molde). A janela entre os dois está escrita no Roteiro 26 e na `0032`: só
  a ficha e o cadastrar/editar fornecedor, os logins do Início e a rota de saúde falham; nada é gravado errado.
- `logins_avulsos` em **FICA** na limpeza geral; só fornecedor **ativo** vira cartão; o "Copiar tudo" **inclui o
  nome**.
- O tracer da Tarefa 1 foi conferido pelo próprio `<verify>` automatizado (`npm run verificar` exit 0) e a
  execução seguiu, porque o plano é `autonomous: true` e o pedido foi executar as três tarefas.

## Aviso ao Theo: dado pessoal no repositório público

`MARCA.empresa` (já na `d14e081`, a pedido seu) traz a razão social, que é um nome de pessoa, e o endereço. São
dados do registro público da empresa, e a plataforma é privada; mas o **repositório é público**. A decisão de
mantê-los no código é sua (alternativa: ler de uma variável de ambiente no servidor).

## Known Stubs

Nenhum.

## Threat Flags

Nenhuma superfície fora do `<threat_model>` do plano: `/api/health/logins` (T-fxm-05), as três ações
(T-fxm-01/02/07), o link do site (T-fxm-03) e a ausência de senha (T-fxm-04) estão nele.

## Self-Check: PASSED

Arquivos criados conferidos com `test -f` (0032, rota de saúde, `lib/logins/*`, bloco, Roteiro 26, spec nova); commits `d14e081`, `eb8afc1`, `2a773e2` no `git log`; `grep -rn "password" components/amassa/inicio lib/logins app/api/health/logins` vazio; `git status` sem `.env*`.
