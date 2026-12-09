---
quick_id: 261209-fxm
description: Seção "Informações e logins" no Início (dados da empresa com copiar por linha e copiar tudo; cartões de login dos fornecedores + logins avulsos com Nome/Site/Login); no cadastro de fornecedor, E-mail vira Login e troca de lugar com Site. Migração 0032 (aplicada à mão pelo Theo, Roteiro 26). Sem push, sem servidor, sem senha em lugar nenhum.
mode: quick
phase: quick-261209-fxm
plan: 1
type: execute
wave: 1
depends_on: []
autonomous: true
requirements: [FXM-SECAO, FXM-EMPRESA, FXM-CARTOES, FXM-AVULSOS, FXM-FORNECEDOR, FXM-MIGRACAO, FXM-ROTEIRO, FXM-TESTES, FXM-DOCS]
files_modified:
  # Tarefa 1 — traçador: o Login do fornecedor do formulário ao banco renomeado, a 0032 e a prova de fora
  - db/schema.ts
  - db/migrations/0032_logins.sql                 # novo
  - db/migrations/meta/0032_snapshot.json         # novo
  - db/migrations/meta/_journal.json
  - lib/fornecedores/textos.ts
  - lib/fornecedores/esquemas.ts
  - lib/fornecedores/acoes.ts
  - lib/fornecedores/consultas.ts
  - components/amassa/cadastros/fornecedores/folha-fornecedor.tsx
  - components/amassa/cadastros/fornecedores/contatos-fornecedor.tsx
  - components/amassa/cadastros/fornecedores/ficha-fornecedor.tsx
  - app/api/health/logins/route.ts                # novo
  - tests/unit/fornecedores-esquemas.test.ts
  - tests/unit/fornecedores-textos.test.ts
  - tests/unit/conferir-migracoes-da-imagem.test.ts
  - tests/unit/arvore-de-rotas.test.ts
  - tests/e2e/apoio/semear-fornecedores.ts
  - tests/e2e/fornecedores-lista.spec.ts
  - scripts/testar-migracoes.mjs
  - db/limpeza/limpeza-geral.sql
  - scripts/provar-limpeza-geral.mjs
  # Tarefa 2 — a seção "Informações e logins" no Início
  - lib/logins/textos.ts                          # novo
  - lib/logins/esquemas.ts                        # novo
  - lib/logins/cartoes.ts                         # novo (puro)
  - lib/logins/consultas.ts                       # novo
  - lib/logins/acoes.ts                           # novo ("use server")
  - lib/inicio/dados-da-empresa.ts                # novo (puro)
  - components/amassa/inicio/botao-copiar-icone.tsx        # novo
  - components/amassa/inicio/dados-da-empresa.tsx          # reescrito (era o bloco do canto de cima, d14e081)
  - components/amassa/inicio/cartoes-de-login.tsx          # novo
  - components/amassa/inicio/folha-login-avulso.tsx        # novo
  - components/amassa/inicio/confirmar-remover-login.tsx   # novo
  - components/amassa/inicio/bloco-informacoes-e-logins.tsx # novo
  - app/gestao/(app)/page.tsx
  - conteudo/marca.ts                             # só o comentário de `empresa`
  - tests/unit/logins-esquemas.test.ts            # novo
  - tests/unit/logins-cartoes.test.ts             # novo
  - tests/unit/inicio-dados-da-empresa.test.ts    # novo
  - tests/e2e/inicio.spec.ts
  - tests/e2e/inicio-logins.spec.ts               # novo
  # Tarefa 3 — Roteiro 26, verificação final, estado
  - docs/operacao/26-migracao-logins.md           # novo
  - docs/operacao/24-limpeza-geral.md             # nota datada (46 → 47 tabelas)
  - .planning/STATE.md
  - .planning/PROXIMA-SESSAO.md
  - .planning/quick/261209-fxm-dados-da-empresa-no-inicio-da-gestao/261209-fxm-SUMMARY.md
  - ESTADO-ATUAL.md                               # fora do git
  - Claude outputs/RETOMAR-AQUI.md                # fora do git
  - Claude outputs/FILA-DO-CODE.md                # fora do git; item 14 novo

estimate:
  tokens: 150000
  raw_tokens: 300000
  tasks: 3
  confidence: high

must_haves:
  truths:
    - "FXM-SECAO: no Início (`/gestao`), logo abaixo do bloco \"Anotações e lembretes\", existe o bloco \"Informações e logins\" (`data-testid=\"inicio-bloco-logins\"`), sexto filho da grade `inicio-blocos`, ocupando as duas colunas a partir de 768px, com esqueleto próprio em `Suspense`; o bloco de dados da empresa no canto de cima (d14e081) sumiu e a saudação + pílulas voltam ao desenho de antes."
    - "FXM-EMPRESA: a coluna \"Dados da empresa\" (esquerda a partir de 1024px; em cima no celular) mostra 7 linhas lidas de `MARCA` — nome em frase, razão social, `CNPJ - …`, `IE - …`, e-mail, endereço, CEP e cidade —, cada uma com um botão só-ícone (`aria-label` \"Copiar …\", 44×44px) que copia SÓ o valor, e um botão \"Copiar tudo\" que copia as 7 linhas como aparecem, uma por linha; o retorno é um toast (\"Copiado: …\" / \"Dados da empresa copiados.\") ou, se a área de transferência falhar, uma frase humana que diz o que fazer."
    - "FXM-CARTOES: cada fornecedor ATIVO do cadastro com Site ou Login preenchido aparece como cartão de login (nome, Site como link `target=_blank` + `rel=\"noopener noreferrer\"` só quando `urlDoSite` aceita — senão texto —, Login, um botão de copiar no Site e outro no Login, e o link \"editar no cadastro\" para a ficha); fornecedor sem os dois, ou desativado, não aparece; os valores são lidos do cadastro a cada visita (nenhuma cópia)."
    - "FXM-AVULSOS: \"Adicionar login\" abre uma folha com exatamente três campos — Nome, Site, Login — e nenhum campo de senha; Nome é obrigatório e Site ou Login também (um dos dois); o cartão avulso tem Editar e Remover; Remover abre uma confirmação que diz o que se perde, e só apaga depois do toque em \"Remover login\"."
    - "FXM-FORNECEDOR: na folha \"Novo/Editar fornecedor\" o campo \"E-mail\" virou \"Login\" (texto livre, placeholder \"cnpj, email ou usuário\", teto 160, sem teclado de e-mail) e vem DEPOIS de \"Site / loja online\"; na ficha, o cartão \"Login\" vem logo depois do cartão \"Site\" e o copiar dele diz \"Copiar o login de {nome}\"; o que estava no e-mail continua lá, como login (provado em banco próprio)."
    - "FXM-MIGRACAO: `db/migrations/0032_logins.sql` cria `logins_avulsos` (checks, chaves, gatilho de `atualizado_em`, `amassa_app` com delete) e renomeia `fornecedores.email` → `login` e o check `fornecedores_email_comprimento` → `fornecedores_login_comprimento`, sem perder dado; depois dela `npm run db:generate` não gera nada; `npm run test:migracoes` prova a tabela, o rename com dado e a limpeza geral com 47 tabelas (`logins_avulsos` em FICA); `GET /api/health/logins` dá 200 `{\"status\":\"ok\"}` só com a 0032 aplicada (503 com `motivo` fixo sem ela)."
    - "FXM-ROTEIRO: `docs/operacao/26-migracao-logins.md` (no molde do Roteiro 22, até 200 linhas) leva o Theo de `migracoes_aplicadas = 32` a 33: guarda e contagem, backup, push, `implantar` verde, `db:migrate` pela `ferramentas`, a janela escrita, a conferência `/api/health/logins` 404 → 503 → 200 e por SQL (contagens iguais, `email` sumiu, `login` existe), a caminhada no celular e o caminho de volta — com a ressalva de que, depois da 0032, reverter só o app NÃO basta."
    - "FXM-TESTES: `npm run verificar` exit 0 (inclui `test:migracoes`); UMA invocação `npm run test:e2e -- --grep \"inicio|fornecedores|acessibilidade\"` com 0 failed; os comandos rodados de fato estão no SUMMARY."
    - "FXM-DOCS: STATE, PROXIMA-SESSAO, ESTADO-ATUAL, RETOMAR-AQUI e FILA-DO-CODE (item 14, sem ✅ até o Theo publicar e migrar) dizem o que foi feito, com a evidência medida (`git log origin/main..main`, `gh run list`, `curl /api/health/logins` = 404); nada publicado, servidor intocado."
  artifacts:
    - path: "db/migrations/0032_logins.sql"
      provides: "a migração: logins_avulsos + rename da coluna e do check de fornecedores, gatilho e grant"
      contains: "RENAME COLUMN \"email\" TO \"login\""
    - path: "lib/logins/cartoes.ts"
      provides: "montarCartoesDeLogin — a regra dos cartões (quem entra, link seguro, ordem), módulo puro"
      exports: ["montarCartoesDeLogin", "CartaoDeLogin"]
    - path: "lib/logins/acoes.ts"
      provides: "criarLoginAvulso, editarLoginAvulso, removerLoginAvulso — exigirUsuario() na 1ª linha, Zod no servidor"
      exports: ["criarLoginAvulso", "editarLoginAvulso", "removerLoginAvulso"]
    - path: "lib/inicio/dados-da-empresa.ts"
      provides: "linhasDaEmpresa e textoParaCopiarTudo — as 7 linhas e o texto do copiar tudo, módulo puro"
      exports: ["linhasDaEmpresa", "textoParaCopiarTudo"]
    - path: "components/amassa/inicio/bloco-informacoes-e-logins.tsx"
      provides: "o bloco do Início: dados da empresa (sempre) + logins (com erro próprio)"
      exports: ["BlocoInformacoesELogins"]
    - path: "app/api/health/logins/route.ts"
      provides: "prova de fora da 0032 — 200 só com fornecedores.login e logins_avulsos"
      contains: "status: 503"
    - path: "docs/operacao/26-migracao-logins.md"
      provides: "o roteiro do Theo para publicar e aplicar a 0032"
      contains: "api/health/logins"
  key_links:
    - from: "app/gestao/(app)/page.tsx"
      to: "components/amassa/inicio/bloco-informacoes-e-logins.tsx"
      via: "sexto Suspense da grade, depois de BlocoAnotacoes, com BlocoEsqueleto md:col-span-2"
      pattern: "<BlocoInformacoesELogins"
    - from: "components/amassa/inicio/bloco-informacoes-e-logins.tsx"
      to: "lib/logins/consultas.ts"
      via: "lerLoginsDoInicio() dentro de try/catch próprio — a falha vira EstadoErro só na coluna dos logins"
      pattern: "lerLoginsDoInicio"
    - from: "lib/logins/consultas.ts"
      to: "db/schema.ts (fornecedores.login, loginsAvulsos)"
      via: "select de fornecedores ativos com site ou login + select de logins_avulsos, entregues a montarCartoesDeLogin"
      pattern: "fornecedores\\.login"
    - from: "components/amassa/inicio/cartoes-de-login.tsx"
      to: "lib/logins/acoes.ts"
      via: "a folha e a confirmação chamam criar/editar/removerLoginAvulso e depois router.refresh()"
      pattern: "removerLoginAvulso"
    - from: "components/amassa/cadastros/fornecedores/folha-fornecedor.tsx"
      to: "lib/fornecedores/esquemas.ts"
      via: "o campo `login` (rótulo ROTULO_LOGIN) depois de `site` na grade e em ORDEM_DOS_CAMPOS; o Zod valida `login` como texto livre"
      pattern: "ROTULO_LOGIN"
    - from: "scripts/testar-migracoes.mjs"
      to: "db/migrations/0032_logins.sql"
      via: "conferirLoginsAvulsos (banco comum) e provarRenomeacaoDoLoginEmBancoProprio (0031 → dado → 0032)"
      pattern: "provarRenomeacaoDoLoginEmBancoProprio"
---

<!-- planner-discipline-allow: ROTULO_EMAIL -->
<!-- planner-discipline-allow: ROTULO_CARTAO_EMAIL -->
<!-- planner-discipline-allow: PLACEHOLDER_EMAIL -->
<!-- planner-discipline-allow: ariaCopiarEmail -->
<!-- planner-discipline-allow: fornecedor-contato-email -->
<!-- planner-discipline-allow: fornecedores.email -->

<objective>
Trocar a primeira versão do pedido do Theo (d14e081, já commitada no `main` local, NÃO publicada: os dados da empresa
num bloco só-leitura no canto de cima do Início) pela segunda: uma seção nova **"Informações e logins"** no Início,
abaixo de "Anotações e lembretes" — os dados da empresa com um copiar por linha e um "Copiar tudo", e ao lado os
cartões de login (os fornecedores do cadastro que têm Site ou Login, mais os logins avulsos com Nome/Site/Login, que se
adicionam, editam e removem ali). De carona, no cadastro de fornecedor o campo "E-mail" vira "Login" (texto livre) e
passa a vir depois de "Site". Nada de senha em lugar nenhum: o Login é só o lembrete do que se digita.

Purpose: a casa digita CNPJ, razão social e endereço em cadastro de fornecedor e orçamento toda semana, e entra em
vários sites de fornecedor com um login que ninguém lembra qual é. Copiar com um toque, de pé, no celular, é o uso todo.

Output: migração `0032_logins.sql` (aplicada à mão pelo Theo, depois de backup, pelo Roteiro 26), `lib/logins/`,
`lib/inicio/dados-da-empresa.ts`, os componentes do bloco, a rota `/api/health/logins`, o rename no cadastro de
fornecedor, `test:migracoes` e a limpeza geral atualizados, specs, Roteiro 26 e estado. **Sem push, sem servidor, sem
campo de senha.**
</objective>

<execution_context>
@C:/Users/apont/amassa/.claude/gsd-core/workflows/execute-plan.md
@C:/Users/apont/amassa/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/quick/261209-fxm-dados-da-empresa-no-inicio-da-gestao/261209-fxm-CONTEXT.md
@.claude/CLAUDE.md
@.planning/STATE.md

Ambiente desta máquina — vale para TODO comando node/npm/npx deste plano, inclusive os dos `<verify>`: rodar a partir
de `C:/Users/apont/amassa` com o prefixo
`eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null;`.
`.env.local` não pode ser lido (o drizzle-kit e os scripts o carregam sozinhos). Se o `tsc` acusar TS2307 em
`.next/types`, apagar `.next/types` e repetir. Antes do e2e, `docker ps` para conferir que não há contêiner
`amassa_app_e2e` velho na porta 3000. `gh` pelo Git Bash precisa de `export PATH="/c/Program Files/GitHub CLI:$PATH"`.
`STATE.md` se edita À MÃO (os verbos de estado do gsd-tools estragam o texto deste projeto).

Fatos medidos no código ao planejar (09/12/2026):

- **O que a d14e081 fez (vai ser substituído editando para a frente, não com `git revert`):** `MARCA.empresa` em
  `conteudo/marca.ts` (razão social, CNPJ, IE, endereço, CEP e cidade — FICA), `components/amassa/inicio/dados-da-empresa.tsx`
  (um `<address>` só-leitura — é reescrito), um invólucro `md:flex-row` na saudação de `app/gestao/(app)/page.tsx`
  (sai — volta a saudação e as pílulas como irmãs diretas da coluna, como antes) e o caso "os dados da empresa aparecem
  no topo do Início…" em `tests/e2e/inicio.spec.ts` (sai).
- **`fornecedores.email` — a condição de parada do CONTEXT NÃO dispara.** Grep de 09/12 em `app lib components scripts
  tests db`: o campo só é mostrado e copiado (`lib/fornecedores/{esquemas,textos,acoes,consultas}.ts`,
  `components/amassa/cadastros/fornecedores/{folha-fornecedor,contatos-fornecedor,ficha-fornecedor}.tsx`,
  `tests/unit/fornecedores-{esquemas,textos}.test.ts`, `tests/e2e/apoio/semear-fornecedores.ts`,
  `tests/e2e/fornecedores-lista.spec.ts`, `scripts/testar-migracoes.mjs` ~6012). Nenhum `mailto:` (os dois do projeto são
  de `MARCA.email`, no site), nenhum PDF, nenhuma importação, nenhum envio de e-mail, a busca não lê o campo. O Zod
  NUNCA validou formato (é `textoOpcional`); o único traço de e-mail é `inputMode: "email"` na folha. Renomear é seguro.
- **Migrações ficam em `db/migrations/`** (não `drizzle/`); a última é `0031_polimento.sql` (journal idx 31).
  `drizzle-kit` 0.31.10, `npm run db:generate -- --name X`. Com uma coluna sumindo e outra nascendo na MESMA tabela, o
  drizzle-kit pergunta num prompt interativo se é rename — e o executor não tem terminal. Daí o procedimento em dois
  passos da Tarefa 1.
- **Produção hoje:** `0031` aplicada (Roteiro 22 — STATE); limpeza geral rodada em 08/10 (Roteiro 24); domínio
  `amuleto.art.br` (Roteiro 25). Esperado no Roteiro 26: `migracoes_aplicadas = 32` antes, 33 depois.
- **A janela entre o `implantar` e o `db:migrate`** (o código novo sobre o banco sem a 0032) quebra exatamente:
  `obterFornecedor` (seleciona `login` → a ficha mostra o erro de carregar), `criarFornecedor` (o insert do Drizzle lista
  TODAS as colunas → "Não deu para salvar. Nada foi gravado"), `editarFornecedor` (grava `login`), a leitura dos logins
  do Início (erro só na coluna dos logins) e `/api/health/logins` (503). Continuam funcionando, porque selecionam colunas
  explícitas sem o e-mail: `listarFornecedores`, `listarFornecedoresParaSeletor` (campo Fornecedor da Despesa),
  `lib/financeiro/gravacao.ts` ~286, a rota dos anexos, `situacaoParaEnvio`, `definirFornecedorAtivo`. Como em todos os
  roteiros desde o 15, a migração viaja DENTRO da imagem `:ferramentas`, que só existe depois do push — por isso a ordem
  é push → `implantar` → `db:migrate` (a do Roteiro 22), não "migrar antes do deploy" como o CONTEXT sugeria. Registrar
  essa escolha no SUMMARY.
- **Reaproveitáveis:** `BotaoCopiar` (`components/amassa/cadastros/fornecedores/botao-copiar.tsx`: toast do sonner
  "Copiado: {valor}" / "Não deu para copiar. Está aqui: {valor}"; botão de TEXTO "copiar" — o Início pede só-ícone, por
  isso um componente novo no mesmo molde); `urlDoSite` (`lib/fornecedores/contato.ts`, puro, sem import: só http/https
  com host, põe `https://` quando falta, devolve `null` para `javascript:` e afins); `rotaDeGestao`
  (`lib/rotas/gestao.ts`, puro). **`enderecoDoFornecedor` mora num arquivo `"use client"`
  (`lista-fornecedores.tsx`)** — importado num Server Component ou módulo puro ele chega como referência de cliente; monte
  o endereço da ficha com `rotaDeGestao(\`/cadastros?sub=fornecedores&fornecedor=${encodeURIComponent(id)}\`)`.
- **Início:** `BlocoDoInicio` (envelope com `titulo`, `dataTestId`, `className`), `BlocoEsqueleto` (`titulo`, `linhas`,
  `className`), `TentarDeNovo`, `EstadoErro` (`titulo`, `corpo`, `acao`, `dataTestId`); `BlocoAnotacoes` é o molde de
  bloco duplo com erro por coluna. `ordemDosBlocos` em `tests/e2e/inicio.spec.ts` conta os filhos diretos
  `[data-testid^="inicio-bloco-"]` de `inicio-blocos` (hoje 5) no teste `@vazio-global`.
- **Guardas que pegam arquivo novo:** `tests/unit/marca-fonte-unica.test.ts` varre `app components lib conteudo scripts`
  — COMENTÁRIOS inclusive — atrás de `/AMULETO/`, `/amuletoartecafe/i` (o e-mail da casa casa com isso!) e
  `/amuleto\s+arte/i`: nenhum arquivo novo dessas pastas escreve o nome nem o e-mail; quem precisa lê `MARCA`.
  `tests/unit/conferir-migracoes-da-imagem.test.ts:74` espera a última tag `0031_polimento` e exige uma entrada do
  journal por `.sql`. `tests/unit/arvore-de-rotas.test.ts` lista as rotas públicas explicitamente. `npm run
  verificar-acoes` cobra `exigirUsuario()` na 1ª linha de toda ação.
- **Limpeza geral:** `db/limpeza/limpeza-geral.sql` recusa rodar com tabela não classificada (guarda: 32 APAGA, 46 ao
  todo) e `scripts/provar-limpeza-geral.mjs` repete as listas, exige 46 tabelas populadas e roda as consultas das rotas
  de saúde (caso (g), "9 rotas"). A recomendação do CONTEXT, adotada: `logins_avulsos` é configuração da casa → FICA.
- **test:migracoes:** `TABELAS_ESPERADAS` no topo; `conferirFornecedores` (o caso "e-mail com 161" ~linha 6012);
  `conferirLembretes` é o molde de tabela que se apaga de verdade; `aplicarMigracoesAte(cliente, idxFinal, idxInicial)` e
  `criarBancoProprio(sufixo)` são os auxiliares do banco próprio; `conferirBanco` chama tudo em ordem.
- **Moldes:** rota de saúde `app/api/health/polimento/route.ts`; roteiro `docs/operacao/22-migracao-polimento.md`;
  folha de formulário `components/amassa/cadastros/fornecedores/folha-fornecedor.tsx` (`Dialog` + `Folha*`); confirmação
  `components/amassa/cadastros/fornecedores/confirmar-tirar-anexo.tsx` (`AlertDialog`); ações
  `lib/fornecedores/acoes.ts` (envelope com erro por campo).
- **e2e:** o `--grep` do Playwright casa também com o NOME DO ARQUIVO; `scripts/testar-e2e.mjs` já protege a alternância
  `|` no Windows. `"inicio|fornecedores|acessibilidade"` pega `inicio.spec`, `inicio-logins.spec` (novo),
  `inicio-agenda-de-hoje`, `lembretes-inicio`, todos os `fornecedores-*.spec` e `acessibilidade.spec` (que roda o axe
  em `/gestao`). Os projetos `vazio-*` sempre rodam inteiros (dependência). Os `@vazio-global` de fornecedores afirmam
  "nenhum fornecedor" — na cadeia do vazio não existe fornecedor nem login avulso.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Tarefa 1 (traçador): o Login do fornecedor do formulário ao banco renomeado — migração 0032, prova de fora e as guardas do banco</name>
  <precondition>Docker Desktop rodando (`docker info` exit 0) — o `test:migracoes` sobe um Postgres efêmero.</precondition>
  <files>db/schema.ts, db/migrations/0032_logins.sql, db/migrations/meta/0032_snapshot.json, db/migrations/meta/_journal.json, lib/fornecedores/textos.ts, lib/fornecedores/esquemas.ts, lib/fornecedores/acoes.ts, lib/fornecedores/consultas.ts, components/amassa/cadastros/fornecedores/folha-fornecedor.tsx, components/amassa/cadastros/fornecedores/contatos-fornecedor.tsx, components/amassa/cadastros/fornecedores/ficha-fornecedor.tsx, app/api/health/logins/route.ts, tests/unit/fornecedores-esquemas.test.ts, tests/unit/fornecedores-textos.test.ts, tests/unit/conferir-migracoes-da-imagem.test.ts, tests/unit/arvore-de-rotas.test.ts, tests/e2e/apoio/semear-fornecedores.ts, tests/e2e/fornecedores-lista.spec.ts, scripts/testar-migracoes.mjs, db/limpeza/limpeza-geral.sql, scripts/provar-limpeza-geral.mjs</files>
  <read_first>db/schema.ts (o bloco de `fornecedores`, ~2150–2245, e o de `lembretes` como molde de tabela nova), db/migrations/0029_lembretes.sql e 0031_polimento.sql (cabeçalho, gatilho, grant), db/migrations/meta/_journal.json (fim), lib/fornecedores/{textos,esquemas,acoes,consultas}.ts, components/amassa/cadastros/fornecedores/{folha-fornecedor,contatos-fornecedor,ficha-fornecedor}.tsx, app/api/health/polimento/route.ts, tests/unit/{fornecedores-esquemas,fornecedores-textos,conferir-migracoes-da-imagem,arvore-de-rotas}.test.ts, scripts/testar-migracoes.mjs (só as faixas: topo até ~135, `conferirFornecedores` ~5774–6160, `conferirLembretes` ~6159–6440, os auxiliares ~4378–4447, `provarJanelaDoPolimentoEmBancoProprio` ~7291–7420 e `conferirBanco`/`main` ~7462–fim), db/limpeza/limpeza-geral.sql, scripts/provar-limpeza-geral.mjs (listas ~30–50, semente FICA ~236–282, caso (g) ~764–812, contagens 46)</read_first>
  <behavior>
    - fornecedores-esquemas.test.ts: o campo `login` aceita texto livre exatamente como digitado depois de aparado (`"cnpj"`, `"email"`, `"loja.ceramica_01"`); 160 caracteres aceito, 161 recusado com "Login pode ter até 160 caracteres." e `path` `["login"]`; vazio/espaços/nulo/ausente → `null`; `site` e `login` nesta ordem na lista dos opcionais (RED antes do rename).
    - fornecedores-textos.test.ts: `ariaCopiarLogin("Loja X")` é "Copiar o login de Loja X"; `ROTULO_LOGIN` e `ROTULO_CARTAO_LOGIN` são "Login"; `PLACEHOLDER_LOGIN` é "cnpj, email ou usuário" (RED).
    - conferir-migracoes-da-imagem.test.ts: a última tag do journal é `0032_logins` e há uma entrada por `.sql` (RED até a migração existir).
    - arvore-de-rotas.test.ts: `app/api/health/logins/route.ts` está na lista pública explícita (RED assim que a rota existir sem a entrada).
    - test:migracoes: no banco comum, `logins_avulsos` tem as colunas e os checks esperados, o gatilho atualiza `atualizado_em`, `amassa_app` apaga; `fornecedores` tem `login` e não tem `email`, e o check se chama `fornecedores_login_comprimento`; em banco próprio parado na 0031, um fornecedor gravado com `email = 'cnpj'` aparece com `login = 'cnpj'` depois da 0032; a limpeza geral passa com 47 tabelas.
  </behavior>
  <action>
    **Testes primeiro (RED).** Atualize os quatro testes unitários do `<behavior>` (em `fornecedores-esquemas.test.ts` troque cada `email` do cadastro por `login`, mova `site` para antes de `login` na lista dos opcionais e acrescente o caso de texto livre; em `fornecedores-textos.test.ts` troque o teste da função de copiar o e-mail pelo de `ariaCopiarLogin` e acrescente os três textos; em `conferir-migracoes-da-imagem.test.ts` a tag final vira `0032_logins`; em `arvore-de-rotas.test.ts` acrescente `app/api/health/logins/route.ts` com comentário no molde dos outros: decidida na quick 261209-fxm (09/12/2026), pública de propósito no molde de `/api/health/polimento`, é a conferência de fora do Roteiro 26 — prova que o app publicado enxerga a 0032 — e o monitor externo; corpo só `{ status }` e `motivo` fixo). Rode `npx vitest run` nesses quatro arquivos e veja falhar.

    **O rename no código (CONTEXT §3 "Mudança no cadastro do fornecedor").** Em `lib/fornecedores/textos.ts`: `ROTULO_EMAIL` → `ROTULO_LOGIN = "Login"`; `PLACEHOLDER_EMAIL` → `PLACEHOLDER_LOGIN = "cnpj, email ou usuário"`; `ROTULO_CARTAO_EMAIL` → `ROTULO_CARTAO_LOGIN = "Login"`; `ariaCopiarEmail` → `ariaCopiarLogin(nome)` = "Copiar o login de {nome}"; ajuste os comentários de ordem ("Os dez rótulos", "Cartões de contato, nesta ordem") para Site antes de Login e cite a quick 261209-fxm com a data. Em `lib/fornecedores/esquemas.ts`: a chave `email` vira `login` (mesmo `textoOpcional(TETO_DO_TEXTO_CURTO, fraseTextoLongo(ROTULO_LOGIN, …))` — texto livre, só o teto, como já era; nenhuma validação de formato), declarada DEPOIS de `site`. Em `lib/fornecedores/acoes.ts`: `CAMPOS_DO_FORNECEDOR` com `site` antes de `login`; `criarFornecedor` passa a revalidar também `rotaDeGestao("/")` e `revalidarTelasDoFornecedor` também (os cartões de login do Início leem o cadastro). Em `lib/fornecedores/consultas.ts`: `FichaDoFornecedor.login` e o `select` de `obterFornecedor` com `login: fornecedores.login`; o comentário do topo que fala em "telefone, e-mail e observações" passa a dizer "telefone, login e observações". Em `folha-fornecedor.tsx`: `VALORES_VAZIOS`, o estado inicial e `ORDEM_DOS_CAMPOS` com `login`; em `CAMPOS_DA_GRADE` a ordem fica Cidade/entrega, WhatsApp, Pessoa de contato, **Site / loja online, Login** (Site onde hoje está o E-mail, Login onde hoje está o Site — o Theo: "só pra ficar organizadinho"); o campo Login sem `inputMode` (sai o teclado de e-mail) e o tipo `inputMode` perde a opção de e-mail; o comentário "Os nove campos de texto" continua certo. Em `contatos-fornecedor.tsx`: a chave do cartão `email` vira `login`, o cartão Login (rótulo `ROTULO_CARTAO_LOGIN`, copiar com `ariaCopiarLogin`) passa a vir DEPOIS do cartão Site, e o comentário da ordem vira "WhatsApp · Contato · Site · Login · Pagamento e prazo · Cidade / entrega". Em `ficha-fornecedor.tsx`: `paraAsAcoes` com `login: fornecedor.login ?? ""`. Nenhum campo de senha em lugar nenhum (decisão do Theo: o Login é só o lembrete do que se digita).

    **O schema e a migração (CONTEXT §Banco).** Em `db/schema.ts`, depois do bloco de fornecedores, a tabela nova `loginsAvulsos` = `logins_avulsos`, com comentário (quick 261209-fxm, 09/12/2026: os logins de sites que não são fornecedores, mostrados no Início; sem senha — a casa sabe de cor; se apaga de verdade, com confirmação na tela; os tetos são os MESMOS de `lib/logins/esquemas.ts`, mudar um é mudar os dois): `id` uuid pk `gen_random_uuid()`, `nome` text not null, `site` text, `login` text, `criado_por` uuid not null → `usuarios.id`, `criado_em` timestamptz not null default now, `atualizado_por` uuid not null → `usuarios.id`, `atualizado_em` timestamptz not null default now; checks `logins_avulsos_nome_comprimento` (`length(trim(nome)) between 1 and 120`), `logins_avulsos_site_comprimento` (nulo ou trim entre 1 e 300), `logins_avulsos_login_comprimento` (nulo ou trim entre 1 e 160) e `logins_avulsos_site_ou_login` (`site is not null or login is not null`). Gere em DOIS passos, porque o rename faria o drizzle-kit parar num prompt interativo: **Passo A** — acrescente a tabela e, em `fornecedores`, uma coluna `login: text("login")` com o check `fornecedores_login_comprimento` (`login is null or length(trim(login)) between 1 and 160`), MANTENDO `email` e o check dele; rode `npm run db:generate -- --name logins` (só acréscimos — não pergunta nada) e confira que nasceram `0032_logins.sql`, `meta/0032_snapshot.json` e a entrada idx 32 no journal. **Passo B** — tire `email` e o check `fornecedores_email_comprimento` do schema (o `login` fica no lugar onde estava o `email`, e o comentário dos tetos continua valendo) e rode `npm run db:generate -- --name logins-passo-b` (só remoções — não pergunta nada). **Juntar numa migração só:** `meta/0032_snapshot.json` passa a ser o conteúdo de `meta/0033_snapshot.json` com `id` e `prevId` trocados pelos do 0032 ORIGINAL (o `prevId` aponta para o snapshot da 0031); apague `0033_logins-passo-b.sql` e `meta/0033_snapshot.json`; tire a entrada idx 33 do `_journal.json`. Reescreva `0032_logins.sql` à mão: cabeçalho no molde da 0029/0031 (NÃO APLICAR sem o Roteiro 26, `docs/operacao/26-migracao-logins.md` — backup antes; APLICADA À MÃO pelo dono, nunca pelo pipeline; vem depois da 0031; o que faz, um item por linha; a janela entre o `implantar` e o `db:migrate` — quais telas falham e que nada é gravado errado; "gerada em dois passos de `npm run db:generate` porque o drizzle-kit pergunta num terminal interativo se a coluna é renomeada, e completada à mão: o rename da coluna e do check, o gatilho e o grant"; desfazer = outra migração, também à mão); depois os `CREATE TABLE "logins_avulsos"` e as FKs exatamente como o Passo A gerou; `ALTER TABLE "fornecedores" RENAME COLUMN "email" TO "login";` e `ALTER TABLE "fornecedores" RENAME CONSTRAINT "fornecedores_email_comprimento" TO "fornecedores_login_comprimento";` (o Postgres já reescreve a expressão do check para a coluna nova — nada é revalidado, nada é perdido), no lugar do `ADD COLUMN`/`ADD CONSTRAINT` que o Passo A gerou; o gatilho `tocar_atualizado_em_logins_avulsos` no molde da 0029 (`drop trigger if exists` antes do `create trigger`, função `tocar_atualizado_em()` da 0002); e `grant select, insert, update, delete on logins_avulsos to amassa_app;` com o comentário de que login avulso se apaga de verdade (decisão do Theo, 09/12/2026), como os lembretes — não acrescente retirada do delete. Separe as instruções com `--> statement-breakpoint` como as outras. **Prova do snapshot:** `npm run db:generate -- --name conferencia` tem de responder que não há mudança e não criar arquivo (se criar, apague e corrija o snapshot); `git status --porcelain db/migrations` lista só `0032_logins.sql`, `meta/0032_snapshot.json` e `meta/_journal.json`. Se, mesmo assim, o drizzle-kit pedir terminal em algum passo, pare o passo, edite o snapshot à mão (tire do `0032_snapshot.json` a coluna `email` e o check dela) e use a mesma prova; registre no SUMMARY.

    **A prova de fora (`app/api/health/logins/route.ts`)**, no molde exato de `/api/health/polimento`: `runtime = "nodejs"`, `dynamic = "force-dynamic"`; lê uma linha qualquer de `fornecedores.login` e uma de `loginsAvulsos.id` com `limit(1)`, descarta o resultado; falha → `console.error` com o motivo e `503` com `{ status: "erro", motivo }`, onde o motivo fixo diz "a coluna fornecedores.login ou a tabela logins_avulsos não estão no banco — a migração 0032 foi aplicada?"; sucesso → `{ status: "ok" }`. Comentário do topo dizendo os dois usos (conferência do Roteiro 26: 404 antes do deploy, 503 na janela, 200 depois; e o monitor externo: um backup restaurado de antes da 0032 a deixa 503) e que o corpo nunca diz quantos logins existem.

    **test:migracoes (`scripts/testar-migracoes.mjs`; CLAUDE.md: "Toda fase que mexe em `db/schema.ts` atualiza essa constante").** `TABELAS_ESPERADAS` ganha `"logins_avulsos"` com comentário (quick 261209-fxm, migração 0032_logins; permanente; não entra em `TABELAS_DA_REMOCAO_ABERTURA`; `amassa_app` mantém o delete — `conferirLoginsAvulsos` prova). Em `conferirFornecedores`, o caso de 161 caracteres passa a usar a coluna `login` e a restrição `fornecedores_login_comprimento`, e a lista de aceitos ganha "login com 160" e "login 'cnpj'". Nova `conferirLoginsAvulsos(conexao)` no molde de `conferirLembretes` (com faxina própria `apagarDadosDeProvaDosLoginsAvulsos` que nunca relança): (1) colunas e tipos exatos; (2) `fornecedores` tem `login` e não tem `email` em `information_schema.columns`, e em `pg_constraint` existe `fornecedores_login_comprimento` (com `login` no `pg_get_constraintdef`) e não existe a de e-mail; (3) recusas 23514 com o nome certo: nome de 121, nome só com espaços, site de 301, login de 161, site `""`, site e login os dois nulos (`logins_avulsos_site_ou_login`); aceitos: só site, só login, os dois; (4) FK de `criado_por` com uuid inexistente → 23503; (5) o gatilho: um `update` comitado depois do insert comitado deixa `atualizado_em` maior que `criado_em` (copie a técnica que `conferirLembretes` usa para o gatilho dela); (6) `has_table_privilege('amassa_app', 'logins_avulsos', 'delete')` verdadeiro e um `delete` como `amassa_app` (`set local role`) funciona. Chame-a em `conferirBanco` depois de `conferirPolimento`. Nova `provarRenomeacaoDoLoginEmBancoProprio()` no molde de `provarJanelaDoPolimentoEmBancoProprio`: `criarBancoProprio("logins")`; `aplicarMigracoesAte(cliente, 31)`; um usuário de prova e dois fornecedores — um com `email = 'cnpj'`, outro com `email` nulo; `aplicarMigracoesAte(cliente, 32, 32)`; afirma que o primeiro tem `login = 'cnpj'`, o segundo `login` nulo, a contagem de fornecedores é a mesma de antes e `logins_avulsos` existe e está vazia; apaga o banco no `finally`. Chame-a em `conferirBanco` depois da janela do Polimento, com comentário no molde dos outros. Mensagens de falha em português dizendo o que veio.

    **Limpeza geral (CONTEXT §Banco: "decidir se é apagada pela limpeza; recomendação: é configuração da casa, fica" — adotada).** Em `db/limpeza/limpeza-geral.sql`: `'logins_avulsos'` entra no array `fica`; a guarda passa a exigir 47 ao todo (APAGA continua 32) e a frase do `raise` diz "47 ao todo"; o cabeçalho diz FICA (11) e "47 tabelas", com uma linha datada: "09/12/2026 (quick 261209-fxm): `logins_avulsos` entrou em FICA — são os logins de sites que a casa guarda no Início, configuração e não dado de uso". A chave `logins_avulsos → usuarios` é FICA → FICA, a guarda de chaves não reclama. Em `scripts/provar-limpeza-geral.mjs`: `FICA` ganha `"logins_avulsos"`; a semente FICA insere uma linha (`nome`, `site`, `login`, `criado_por`, `atualizado_por`); toda contagem e frase de 46 vira 47 (o comentário do topo, a afirmação do total, a mensagem final); o caso (g) ganha `"/api/health/logins": "select (select login from fornecedores limit 1), (select id from logins_avulsos limit 1)"` e a frase do caso passa a dizer 10 rotas.

    **e2e (escrito aqui, roda só na Tarefa 3).** `tests/e2e/apoio/semear-fornecedores.ts`: o campo `email` vira `login` no tipo e na coluna do insert. `tests/e2e/fornecedores-lista.spec.ts`: o fornecedor completo é semeado com `login: "vendas@example.com"`, a ficha mostra o cartão `fornecedor-contato-login` com esse texto, e a ordem dos 6 cartões fica conferida também nas posições do meio (`nth(2)` = site, `nth(3)` = login); o comentário do topo que cita "e-mails" passa a dizer "logins".
  </action>
  <verify>
    <automated>cd C:/Users/apont/amassa && eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null; npm run db:generate -- --name conferencia; test -z "$(git status --porcelain db/migrations | grep -v -E '0032_logins\.sql|0032_snapshot\.json|_journal\.json')" && npm run verificar</automated>
  </verify>
  <acceptance_criteria>
    - `ls db/migrations/*.sql | tail -1` termina em `0032_logins.sql`; não existe `0033_*` nem `meta/0033_snapshot.json`.
    - `grep -c 'RENAME COLUMN "email" TO "login"' db/migrations/0032_logins.sql` devolve 1; `grep -c 'RENAME CONSTRAINT "fornecedores_email_comprimento" TO "fornecedores_login_comprimento"' db/migrations/0032_logins.sql` devolve 1; `grep -c 'ADD COLUMN "login"' db/migrations/0032_logins.sql` devolve 0.
    - `npm run db:generate -- --name conferencia` não cria arquivo (a primeira parte do `<automated>`).
    - `grep -rnE "ROTULO_EMAIL|ROTULO_CARTAO_EMAIL|PLACEHOLDER_EMAIL|ariaCopiarEmail|fornecedor-contato-email|fornecedores\.email" app lib components tests` não imprime nada.
    - `grep -c '"logins_avulsos"' scripts/testar-migracoes.mjs` devolve 1 ou mais; `grep -c "provarRenomeacaoDoLoginEmBancoProprio" scripts/testar-migracoes.mjs` devolve 2 ou mais (definição e chamada).
    - `grep -c "'logins_avulsos'" db/limpeza/limpeza-geral.sql` devolve 1 ou mais e `grep -c "<> 47" db/limpeza/limpeza-geral.sql` devolve 1.
    - `npm run verificar` exit 0, com o `test:migracoes` imprimindo a prova da limpeza com 47 tabelas.
  </acceptance_criteria>
  <done>A folha do fornecedor grava e mostra "Login" depois de "Site"; a 0032 cria `logins_avulsos` e renomeia coluna e check sem perder dado (provado em banco próprio); `/api/health/logins` existe; `npm run verificar` exit 0. Commit local, sem push.</done>
</task>

<task type="auto" tdd="true">
  <name>Tarefa 2: a seção "Informações e logins" no Início — dados da empresa com copiar, cartões dos fornecedores e logins avulsos</name>
  <files>lib/logins/textos.ts, lib/logins/esquemas.ts, lib/logins/cartoes.ts, lib/logins/consultas.ts, lib/logins/acoes.ts, lib/inicio/dados-da-empresa.ts, components/amassa/inicio/botao-copiar-icone.tsx, components/amassa/inicio/dados-da-empresa.tsx, components/amassa/inicio/cartoes-de-login.tsx, components/amassa/inicio/folha-login-avulso.tsx, components/amassa/inicio/confirmar-remover-login.tsx, components/amassa/inicio/bloco-informacoes-e-logins.tsx, app/gestao/(app)/page.tsx, conteudo/marca.ts, tests/unit/logins-esquemas.test.ts, tests/unit/logins-cartoes.test.ts, tests/unit/inicio-dados-da-empresa.test.ts, tests/e2e/inicio.spec.ts, tests/e2e/inicio-logins.spec.ts</files>
  <read_first>app/gestao/(app)/page.tsx, components/amassa/inicio/{bloco-anotacoes,bloco-do-inicio,bloco-esqueleto,tentar-de-novo,dados-da-empresa}.tsx, components/amassa/estado-erro.tsx, components/amassa/folha.tsx, components/amassa/cadastros/fornecedores/{botao-copiar,folha-fornecedor,confirmar-tirar-anexo}.tsx, lib/fornecedores/contato.ts, lib/fornecedores/acoes.ts (envelope e `recusaDeValidacao`), lib/lembretes/textos.ts (`TITULO_DO_BLOCO`), lib/inicio/textos.ts, conteudo/marca.ts, tests/unit/lembretes-lista.test.ts (~305–335, a guarda de pureza), tests/e2e/inicio.spec.ts, tests/e2e/apoio/{semear-fornecedores,medir-caixa}.ts</read_first>
  <behavior>
    - inicio-dados-da-empresa.test.ts: `linhasDaEmpresa(MARCA)` devolve 7 linhas nesta ordem — nome em frase, razão social, CNPJ, IE, e-mail, endereço, CEP e cidade —; a do CNPJ mostra `CNPJ - {cnpj}` e copia só `{cnpj}`; a do IE mostra `IE - {ie}` e copia só `{ie}`; as outras mostram e copiam o mesmo valor; `textoParaCopiarTudo` são os 7 textos mostrados, um por linha (`\n`), sem linha vazia; os valores vêm de `MARCA` (nenhum literal da marca no teste).
    - logins-esquemas.test.ts: Nome aparado e obrigatório ("Diga o nome do site."), até 120; Site até 300 e Login até 160, aparados, vazios → `null`; Site e Login os dois vazios → recusa com "Preencha o site ou o login — um dos dois basta." no `path` `["site"]`; editar exige `id` uuid; remover exige `id` uuid.
    - logins-cartoes.test.ts: fornecedor ativo com só site, só login ou os dois vira cartão `origem: "fornecedor"` com `editarHref` da ficha; sem os dois (ou só espaços) não entra; desativado não entra; avulso vira cartão `origem: "avulso"` sem `editarHref`; `siteHref` é o de `urlDoSite` (`"example.com"` → `"https://example.com/"`; `"javascript:alert(1)"` → `null`, o texto continua em `site`); a ordem é alfabética pt-BR sem caixa nem acento ("argila" junto de "Árvore"), desempate fornecedor antes de avulso e depois id; `lib/logins/cartoes.ts` só importa `@/lib/fornecedores/contato` e `@/lib/rotas/gestao` (guarda de pureza no molde de `lembretes-lista.test.ts`).
  </behavior>
  <action>
    **Testes unitários primeiro (RED):** os três arquivos do `<behavior>`; rode e veja falhar.

    **Módulos (CONTEXT §UI e §Server Actions; CLAUDE.md: regra de negócio em módulo puro e testado).** `lib/logins/textos.ts` (sem import): `TITULO_DO_BLOCO_LOGINS = "Informações e logins"`, `TITULO_DADOS_DA_EMPRESA = "Dados da empresa"`, `TITULO_LOGINS = "Logins"`, `ROTULO_ADICIONAR_LOGIN = "Adicionar login"` (o "Add login" do Theo, em português), `ROTULO_COPIAR_TUDO = "Copiar tudo"`, `ariaCopiarDaEmpresa(rotulo)` ("Copiar {rotulo}" — "Copiar CNPJ", "Copiar razão social"…), `ariaCopiarSite(nome)` e `ariaCopiarLogin(nome)` ("Copiar o site de {nome}", "Copiar o login de {nome}"), `ariaAbrirSite(nome)` ("Abrir o site de {nome} numa aba nova"), `ariaEditarLogin(nome)`, `ariaRemoverLogin(nome)`, `ariaEditarNoCadastro(nome)` ("Editar {nome} no cadastro de fornecedores"), `ROTULO_EDITAR_NO_CADASTRO = "editar no cadastro"`, `ETIQUETA_FORNECEDOR = "fornecedor"`, os toasts (`toastCopiado(valor)` "Copiado: {valor}", `toastNaoDeuParaCopiar(valor)` "Não deu para copiar. Está aqui: {valor}", `TOAST_EMPRESA_COPIADA = "Dados da empresa copiados."`, `TOAST_EMPRESA_NAO_COPIADA = "Não deu para copiar. Selecione o texto e copie à mão."`, "Login adicionado.", "Login atualizado.", "Login removido."), `FRASE_VAZIO_LOGINS` ("Nenhum login guardado ainda. Toque em “Adicionar login” ou preencha o Site ou o Login de um fornecedor no cadastro."), `FRASE_ERRO_LOGINS` ("Não deu para carregar os logins. Verifique a internet e tente de novo."), os da folha ("Adicionar login" / "Editar login", rótulos "Nome", "Site", "Login", placeholders "Nome do site ou serviço", "https://…", "cnpj, email ou usuário", a dica "Sem senha: o login é só o lembrete do que se digita para entrar.", "Salvar login", "Salvando…", "Voltar", "Fechar"), os erros ("Diga o nome do site.", "O nome pode ter até 120 caracteres.", "O site pode ter até 300 caracteres.", "O login pode ter até 160 caracteres.", "Preencha o site ou o login — um dos dois basta.", "Esse login não está mais na lista. Feche e confira o Início.", "Não deu para salvar. Nada foi gravado — verifique a internet e tente de novo.") e os da confirmação (`tituloRemoverLogin(nome)` "Remover o login de {nome}?", `CORPO_REMOVER_LOGIN` "Some do Início o cartão com o nome, o site e o login anotados aqui. Não dá para desfazer — para ter de volta, é preciso adicionar de novo.", "Remover login", "Removendo…", "Não deu para remover. Nada foi apagado — verifique a internet e tente de novo."). `lib/logins/esquemas.ts`: tetos 120/300/160 com o comentário "os MESMOS dos checks `logins_avulsos_*` da 0032 — mudar um é mudar os dois"; um objeto base (nome/site/login, `textoOpcional` no molde do de fornecedores) e a regra "site ou login" aplicada por uma função compartilhada ao `esquemaLoginAvulso` e ao `esquemaEditarLoginAvulso` (base estendida com `id` uuid) — o Zod 4 recusa `.extend` sobre objeto já refinado, então estenda o base e refine os dois; `esquemaRemoverLoginAvulso` (`id` uuid); tipo `CampoDoLogin`. `lib/logins/cartoes.ts` (puro; importa só `urlDoSite` e `rotaDeGestao`): tipos `FornecedorComLogin` (`id, nome, site, login, ativo`), `LoginAvulso` (`id, nome, site, login`) e `CartaoDeLogin` (`chave`, `origem`, `id`, `nome`, `site`, `siteHref`, `login`, `editarHref`) e `montarCartoesDeLogin(fornecedores, avulsos)` com as regras do `<behavior>` (o `editarHref` do fornecedor monta o endereço da ficha com `rotaDeGestao` — nada importado de componente: a função de endereço que já existe mora num arquivo `"use client"` e chegaria aqui como referência de cliente). `lib/logins/consultas.ts` (SEM a diretiva de ação — chamado por Server Component que já passou por `exigirUsuario()`; comentário dizendo isso, molde de `lib/fornecedores/consultas.ts`): `lerLoginsDoInicio()` lê, em paralelo, os fornecedores ativos com `site` ou `login` não nulos (colunas explícitas) e todos os `logins_avulsos`, e devolve `montarCartoesDeLogin(...)`. `lib/logins/acoes.ts` (`"use server"`): `criarLoginAvulso`, `editarLoginAvulso` e `removerLoginAvulso`, cada uma com `exigirUsuario()` na PRIMEIRA linha, Zod no servidor, envelope `{ ok, dados } | { ok: false, erro, campos? }` com erro por campo (molde `recusaDeValidacao`), autoria (`criadoPor`/`atualizadoPor`) sempre da sessão, `revalidatePath(rotaDeGestao("/"))` no sucesso, `console.error` com `codigoDoErroPostgres` na falha e a frase humana; editar que não acha o id → a frase "não está mais na lista"; remover com `delete … returning` — se o id já sumiu, responde `ok` (o estado pedido já vale). Nenhuma exportação além das três ações (cada exportação do arquivo vira endpoint).

    **Dados da empresa (CONTEXT §2, Claude's Discretion: o "copiar tudo" INCLUI a linha do nome — o texto colado fica completo para um cadastro).** `lib/inicio/dados-da-empresa.ts` (puro; recebe o objeto da marca como parâmetro, para o teste): `linhasDaEmpresa(marca)` → `{ chave, rotulo, valor, texto }[]` nas 7 linhas do `<behavior>` (rótulos "nome", "razão social", "CNPJ", "IE", "e-mail", "endereço", "CEP e cidade"; o `texto` do CNPJ e do IE traz o prefixo `CNPJ - `/`IE - ` como o Theo escreveu, e o `valor` não); `textoParaCopiarTudo(linhas)`. `components/amassa/inicio/botao-copiar-icone.tsx` (`"use client"`, molde de `BotaoCopiar`): props `valor`, `rotuloAcessivel`, `rotuloVisivel?` (com ele, ícone + texto — o "Copiar tudo"), `avisoAoCopiar?`, `avisoSeFalhar?`, `dataTestId?`; ícone `Copy` do lucide `aria-hidden`; só-ícone mede `size-11` (44×44), com texto `min-h-[44px]`; anel de foco visível; `navigator.clipboard.writeText` com o toast de sucesso, e na ausência ou falha da área de transferência o toast de falha (nunca erro mudo). `components/amassa/inicio/dados-da-empresa.tsx` (reescrito, Server Component, sem estado): `<section data-testid="inicio-dados-da-empresa">` com o `h3` "Dados da empresa" no estilo do `h3` da folha da casa; uma lista com uma linha por item (`data-testid="inicio-empresa-linha"`, `data-chave`), o `texto` selecionável com `[overflow-wrap:anywhere]` e `min-w-0`, e o `BotaoCopiarIcone` com o `valor` e `ariaCopiarDaEmpresa(rotulo)`; embaixo, o "Copiar tudo" (`dataTestId="inicio-empresa-copiar-tudo"`, `TOAST_EMPRESA_COPIADA` / `TOAST_EMPRESA_NAO_COPIADA`). Tudo lido de `MARCA` (guarda `marca-fonte-unica`: nem o nome nem o e-mail escritos à mão, nem em comentário).

    **Cartões e logins avulsos.** `components/amassa/inicio/cartoes-de-login.tsx` (`"use client"`, recebe `cartoes: CartaoDeLogin[]`): cabeçalho com o `h3` "Logins" e o botão "Adicionar login" (`data-testid="inicio-adicionar-login"`, 44 px); vazio → `<p data-testid="inicio-logins-vazio">` com `FRASE_VAZIO_LOGINS`; senão `<ul data-testid="inicio-logins">`, um `<li data-testid="inicio-login-cartao" data-origem data-id>` por cartão, uma coluna no celular e duas a partir de `sm`: o nome (semibold, `[overflow-wrap:anywhere]`) e, no de fornecedor, a etiqueta "fornecedor"; a linha "Site" — `<a>` com `siteHref`, `target="_blank"`, `rel="noopener noreferrer"`, `aria-label` de `ariaAbrirSite`, ou só o texto quando `siteHref` é nulo — e o copiar do site; a linha "Login" com o texto e o copiar do login; no fim, para fornecedor, o link "editar no cadastro" (`editarHref`, 44 px, `aria-label` de `ariaEditarNoCadastro`), e para avulso os botões "Editar" e "Remover" (44 px, `aria-label` com o nome). Estado do cliente: qual folha está aberta (nova ou editando um cartão) e qual remoção está sendo confirmada (com `pendente` e `erro`); depois de cada ação que deu certo, o toast e `router.refresh()`. `folha-login-avulso.tsx` (`"use client"`, molde de `FolhaFornecedor`, `Dialog` + `Folha`, `data-testid="folha-login-avulso"`): título "Adicionar login" ou "Editar login", a dica sem senha, **exatamente três campos de texto** — Nome, Site (`inputMode="url"`), Login — com `id`/`label` ligados, `maxLength` do teto, `autoComplete="off"`, classe `text-corpo md:text-corpo min-h-[44px]` (nunca menos de 16 px); erro embaixo do campo com `role="alert"`, foco no primeiro campo com erro, guarda contra toque duplo, rodapé com "Voltar" e "Salvar login"/"Salvando…"; foco inicial no Nome só a partir de 768 px. `confirmar-remover-login.tsx` (`"use client"`, molde de `ConfirmarTirarAnexo`, `AlertDialog`): título com o nome, `CORPO_REMOVER_LOGIN`, "Voltar" e "Remover login"/"Removendo…", erro dentro do diálogo, que continua aberto. `bloco-informacoes-e-logins.tsx` (Server Component `async`, molde de `BlocoAnotacoes`): `lerLoginsDoInicio()` dentro de `try/catch` próprio (falha → `console.error` e erro SÓ na coluna dos logins — é a janela do Roteiro 26); `BlocoDoInicio` com `TITULO_DO_BLOCO_LOGINS`, `dataTestId="inicio-bloco-logins"`, `className="md:col-span-2"`; dentro, uma grade que empilha abaixo de 1024 px e fica lado a lado a partir dele (`lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]`): à esquerda `<DadosDaEmpresa />` (sempre — não depende do banco), à direita `<CartoesDeLogin />` ou, no erro, o `h3` "Logins" + `EstadoErro` (`titulo` "Algo não funcionou.", `corpo` `FRASE_ERRO_LOGINS`, `acao` `<TentarDeNovo />`, `dataTestId="inicio-logins-erro"`).

    **A página (`app/gestao/(app)/page.tsx`).** Sai o invólucro da d14e081 e o import antigo: a saudação (`h1` + data) e `<PilulasDeAtalho />` voltam a ser filhos diretos da coluna, como antes da d14e081. Na grade, depois do `Suspense` de `BlocoAnotacoes`, um sexto `Suspense` com `BlocoEsqueleto` (`titulo={TITULO_DO_BLOCO_LOGINS}`, `linhas={7}`, `className="md:col-span-2"`) envolvendo `<BlocoInformacoesELogins />`. O comentário grande da grade ganha a frase: quick 261209-fxm (09/12/2026), o sexto bloco "Informações e logins" ocupa as duas colunas como o de Anotações, e o comentário de "Ordem fixa" passa a listar os seis. `exigirUsuario()` continua a primeira instrução. Em `conteudo/marca.ts`, só o comentário de `empresa`: os dados aparecem na seção "Informações e logins" do Início (`components/amassa/inicio/dados-da-empresa.tsx`), cada linha com copiar, desde a quick 261209-fxm; até 09/12/2026 ficavam num bloco só-leitura no canto de cima. Nenhum campo de senha em nenhum arquivo desta tarefa.

    **e2e (escrito aqui, roda só na Tarefa 3 — CLAUDE.md: uma invocação por tarefa, a desta fica para a 3).** Em `tests/e2e/inicio.spec.ts`: tire o caso da d14e081 e o import de `MARCA` se ficar sem uso; `ordemDosBlocos` espera 6 e a ordem ganha `"inicio-bloco-logins"` no fim; o teste `@vazio-global` passa a afirmar também `inicio-logins-vazio` visível (na cadeia do vazio não há fornecedor nem login avulso); atualize os comentários que dizem "cinco blocos". Novo `tests/e2e/inicio-logins.spec.ts` (`test.describe("inicio logins")`, login no molde de `inicio.spec.ts`, nomes únicos com o nome do projeto, `context.grantPermissions(["clipboard-read", "clipboard-write"])` antes de copiar): (a) os dados da empresa — as 7 linhas com os valores de `MARCA`, um botão de copiar por linha pelos `aria-label`, nenhum `input`/`textarea` na seção; "Copiar CNPJ" mostra o toast `Copiado: {cnpj}` ou a frase de falha com o CNPJ (regex com as duas, como `fornecedores-lista.spec.ts` faz) e "Copiar tudo" mostra `TOAST_EMPRESA_COPIADA` ou `TOAST_EMPRESA_NAO_COPIADA`; (b) um fornecedor semeado com `site: "example.com"` e `login: "cnpj"` vira cartão — link com `href` `https://example.com/`, `target` `_blank`, `rel` `noopener noreferrer`, o texto `cnpj`, os botões "Copiar o site de {nome}" e "Copiar o login de {nome}", e "editar no cadastro" com `fornecedor={id}` no `href` —; um semeado sem site nem login e um desativado com site não aparecem na seção (contagem 0 pelo nome); (c) adicionar, editar e remover um avulso pela tela — a folha tem exatamente 3 `input` e nenhum `input` do tipo senha; salvar só com o Nome mostra a frase "site ou login" embaixo do Site; com Login "email" salva, toast "Login adicionado." e o cartão aparece; Editar troca o login e o cartão mostra o novo; Remover abre o `alertdialog` com o título e o corpo, "Remover login" apaga e o cartão some; (d) `GET /api/health/logins` → 200 e `{ status: "ok" }`; (e) a 320 px o Início não rola na horizontal e cada botão de copiar da coluna da empresa mede ao menos 44×44 (`medirCaixa`, nunca `boundingBox` direto — o lint recusa). Só `expect` com espera (sem `count()` cru antes de o bloco chegar: espere `inicio-bloco-logins` visível e nenhum `inicio-bloco-esqueleto`).
  </action>
  <verify>
    <automated>cd C:/Users/apont/amassa && eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null; npm run lint && npx tsc --noEmit && npm run verificar-acoes && npm test</automated>
  </verify>
  <acceptance_criteria>
    - `npx vitest run tests/unit/logins-esquemas.test.ts tests/unit/logins-cartoes.test.ts tests/unit/inicio-dados-da-empresa.test.ts tests/unit/marca-fonte-unica.test.ts` passa.
    - `grep -rn "password" components/amassa/inicio lib/logins app/api/health/logins` não imprime nada.
    - `grep -c "exigirUsuario()" lib/logins/acoes.ts` devolve 3 ou mais; `npm run verificar-acoes` exit 0.
    - `grep -c "BlocoInformacoesELogins" "app/gestao/(app)/page.tsx"` devolve 2 ou mais (import e uso); `grep -c "md:flex-row" "app/gestao/(app)/page.tsx"` devolve 0.
    - `grep -rn "lista-fornecedores" lib/logins components/amassa/inicio` não imprime nada (nenhum import do arquivo de cliente da lista).
    - `grep -c "inicio-bloco-logins" tests/e2e/inicio.spec.ts` devolve 1 ou mais; `test -f tests/e2e/inicio-logins.spec.ts`.
    - lint, `tsc --noEmit`, `verificar-acoes` e `npm test` exit 0.
  </acceptance_criteria>
  <done>O Início tem a seção "Informações e logins" com os dados da empresa copiáveis linha a linha e de uma vez, os cartões dos fornecedores ativos com site ou login e os logins avulsos com adicionar, editar e remover com confirmação; nenhum campo de senha; testes unitários verdes; specs e2e escritas. Commit local, sem push.</done>
</task>

<task type="auto">
  <name>Tarefa 3: Roteiro 26, a verificação final (verificar + UMA e2e) e o estado</name>
  <files>docs/operacao/26-migracao-logins.md, docs/operacao/24-limpeza-geral.md, .planning/STATE.md, .planning/PROXIMA-SESSAO.md, .planning/quick/261209-fxm-dados-da-empresa-no-inicio-da-gestao/261209-fxm-SUMMARY.md, ESTADO-ATUAL.md, Claude outputs/RETOMAR-AQUI.md, Claude outputs/FILA-DO-CODE.md</files>
  <read_first>docs/operacao/22-migracao-polimento.md (inteiro — é o molde), docs/operacao/24-limpeza-geral.md (~linha 81), db/migrations/0032_logins.sql (o cabeçalho escrito na Tarefa 1), .planning/STATE.md (frontmatter `stopped_at` e a tabela "Quick Tasks Completed" — ler por faixa, o arquivo é grande), .planning/PROXIMA-SESSAO.md (topo), ESTADO-ATUAL.md e Claude outputs/RETOMAR-AQUI.md (topo — o formato das atualizações datadas), Claude outputs/FILA-DO-CODE.md (o item 13, ~393–400, como molde do item novo)</read_first>
  <action>
    **Medir antes de escrever (CLAUDE.md: "Antes de afirmar qualquer coisa sobre produção, meça").** `git fetch` (só leitura) e `git log origin/main..main --oneline` (devem aparecer o `860cd1b` de documentação, se ainda não publicado, a `d14e081` e os commits desta quick — anote a lista exata), `gh run list --limit 3`, `curl -s -o /dev/null -w "%{http_code}\n" https://amuleto.art.br/api/health/logins` (esperado `404`: a rota não foi publicada) e o mesmo para `/api/health/polimento` e `/api/health/backup` (esperado `200`). Nada de push; nada no servidor.

    **Roteiro 26 (`docs/operacao/26-migracao-logins.md`, no molde do Roteiro 22, até 200 linhas; CONTEXT §Banco: "escrever o roteiro em `docs/operacao/` (próximo número, 26) no formato dos anteriores").** Cabeçalho: quando rodar (uma vez, para publicar a quick 261209-fxm, com backup feito por ele e olhando; nunca pelo pipeline; escrito em 09/12/2026 sem ter sido rodado; se algum passo divergir, pare naquele passo). **Resumo:** o que a `0032_logins.sql` faz (cria `logins_avulsos`, que nasce vazia e o app pode ler, gravar, mudar e apagar; renomeia `fornecedores.email` para `login` e o check junto — os valores ficam, agora como login; nada é apagado) e o que a publicação traz (a seção "Informações e logins" no Início; "E-mail" virou "Login" depois de "Site" no cadastro de fornecedor; o bloco do canto de cima da primeira versão, `d14e081`, que vai junto nesta publicação, já foi substituído); o que NÃO muda (`.env`, `compose.yml`, `Caddyfile`, pastas do host, backup e cron); "provada, não aplicada" (`conferirLoginsAvulsos` e `provarRenomeacaoDoLoginEmBancoProprio` no `test:migracoes`, e o e2e); o estado medido acima, com data, hora e como foi medido. **Passo 1 — guarda e contagem** no servidor (`hostname`, `whoami`, `cd /opt/amassa`, `select current_database();`, uma consulta com `count(*)` de fornecedores, `count(email)` de fornecedores e `count(*)` de `drizzle.__drizzle_migrations` como `migracoes_aplicadas`, e o `curl` de `/api/health/logins` em `https://amuleto.art.br`): o que deve ver — os números anotados, **`migracoes_aplicadas = 32`** (0000 a 0031, desde o Roteiro 22) e **`404`**; diferente, pare. **Passo 2 — backup** igual ao Passo 2 do Roteiro 22 (mesmos comandos e o que deve ver). **Passo 3 — publicar** no computador dele: `git status`, `git checkout main`, `git fetch`, `git log origin/main..main --oneline` (a lista medida acima — um commit que não reconhece: pare e pergunte), `git push`, `gh run list --limit 3`, `gh run view <run>`; o que deve ver (os sete jobs verdes, como no Roteiro 22); vermelho antes do `implantar`: produção intacta, não migre, chame; "a janela abre quando o `implantar` fica verde — vá direto ao Passo 4". **Passo 4 — `db:migrate`** pela `ferramentas` (`docker compose pull ferramentas`, `docker compose run --rm ferramentas ls db/migrations | grep 0032` — faltou: pare, a imagem é velha —, `docker compose run --rm ferramentas npm run db:migrate`, `echo $?`): o que deve ver. **A janela** (entre o `implantar` verde e o fim do `db:migrate`): a ficha de um fornecedor mostra o erro de carregar; cadastrar ou editar fornecedor mostra "Não deu para salvar. Nada foi gravado"; no Início, a seção "Informações e logins" mostra os dados da empresa e, no lugar dos logins, o erro com "Tentar de novo"; `/api/health/logins` = 503. Nada mais para (a lista de fornecedores, desativar/reativar, anexos, o campo Fornecedor da Despesa, Caixa, Agenda, Produção, Estoque, Queimas, Lembretes). **Passo 5 — conferir:** de fora (`curl` → `200` e `{"status":"ok"}`; era 404 antes do Passo 3 e 503 na janela; 503 agora = a migração não aplicou, volte ao Passo 4) e de dentro por SQL (as colunas `email`/`login` de `fornecedores` em `information_schema.columns` — só `login`; os checks `fornecedores_email_comprimento`/`fornecedores_login_comprimento` em `pg_constraint` — só o de login; `count(*)` e `count(login)` de fornecedores IGUAIS ao `count(*)` e ao `count(email)` do Passo 1; `count(*)` de `logins_avulsos` = 0; **`migracoes_aplicadas = 33`**); diferente: pare e chame. **Passo 6 — a caminhada no celular:** Início → "Informações e logins": copiar o CNPJ e colar numa nota (só o número); "Copiar tudo" e colar (as 7 linhas); um fornecedor que tinha e-mail aparece como cartão com o Login; abrir o site dele (aba nova); "Adicionar login" (três campos, nenhum de senha), editar, remover (a confirmação diz o que se perde); Cadastros › Fornecedores › Editar: "Site / loja online" antes de "Login", o valor antigo do e-mail no Login. **Se der errado — o caminho de volta:** a migração falhou (código ≠ 0) → nada aplicado (transação única), o app novo está no ar sobre o banco velho e a janela continua — corrigir para a frente (chame) ou voltar o app (`git log --oneline --grep 261209-fxm origin/main` lista os commits da quick, do mais novo ao mais velho; `git revert --no-edit` neles, nessa ordem; `git push`; esperar o run verde); falha DEPOIS da migração → **reverter só o app NÃO basta** (o código antigo lê `email`, que agora se chama `login`: a ficha e a edição de fornecedor quebrariam) — corrigir para a frente; desfazer a 0032 de vez é outra migração (renomeia de volta e tira `logins_avulsos`), escrita por um plano, provada no `test:migracoes` e aplicada por este mesmo caminho, com backup; restaurar o backup do Passo 2 (Roteiro 3) só se algum dado tiver sido estragado (compare o Passo 5 com o Passo 1 — iguais, não restaure). Termine com "Se nenhum caso descreve o que você vê: pare e chame antes de improvisar em produção."

    **Roteiro 24:** na linha que cita "46 tabelas, 10 casos", acrescente a nota datada, sem apagar o texto: desde 09/12/2026 (quick 261209-fxm) a prova diz 47 tabelas — `logins_avulsos` entrou em FICA.

    **Verificação final.** `npm run verificar` (exit 0) e, depois de `docker ps` sem `amassa_app_e2e` velho, **UMA** invocação `npm run test:e2e -- --grep "inicio|fornecedores|acessibilidade"` (0 failed). Se falhar, conserte na tarefa que causou (código ou spec) e rode de novo — registre no SUMMARY cada comando rodado de fato, com a contagem (passed/failed/skipped) e o tempo. Antes do commit: o grep negativo de campo de senha do `<verification>` vazio e `git status` sem `.env*`.

    **Estado (CLAUDE.md: "Documento de estado desatualizado é defeito"; corrija o presente, preserve o histórico, toda afirmação com a evidência).** `.planning/STATE.md` À MÃO: no `stopped_at`, uma entrada nova no começo (09/12/2026: quick 261209-fxm feita no `main` local, NÃO publicada — o que entrou, a migração 0032 não aplicada, o Roteiro 26, a evidência medida; "Antes:" e o texto que já estava); uma linha nova no topo da tabela "Quick Tasks Completed" (`261209-fxm`, descrição curta, `2026-12-09`, os hashes, o link da pasta). `.planning/PROXIMA-SESSAO.md`: o próximo passo do Theo é o Roteiro 26 (publicar, migrar, caminhar), com a ressalva da janela. Fora do git (`ESTADO-ATUAL.md`, `Claude outputs/RETOMAR-AQUI.md`): uma atualização datada no topo, no formato das que já existem, com "Como sei". `Claude outputs/FILA-DO-CODE.md`: item novo "## 14. Informações e logins no Início (dados da empresa + logins) — 🟡 FEITO NO `main` LOCAL em 09/12/2026, NÃO PUBLICADO" com o pedido do Theo em duas mensagens (a segunda substituiu a primeira, `d14e081`), o que entrou, a decisão de ordem da migração (push → `implantar` → `db:migrate`, e por quê), as decisões tomadas sem ele (logins avulsos em FICA na limpeza; só fornecedor ativo vira cartão; o copiar tudo inclui o nome), "Como sei" e "sem ✅ até o Theo rodar o Roteiro 26". SUMMARY da quick no template, com: os comandos rodados e as contagens; a evidência da condição de parada do `fornecedores.email` (o grep); o procedimento de dois passos do `db:generate` e a prova de que o terceiro não gerou nada; a escolha de ordem da migração (desvio consciente da sugestão do CONTEXT, com o motivo); e um aviso ao Theo: o repositório é público e `MARCA.empresa` (já na `d14e081`, a pedido dele) traz a razão social — que é um nome de pessoa — e o endereço; são dados do registro público da empresa, mas a decisão de mantê-los no código é dele.
  </action>
  <verify>
    <automated>cd C:/Users/apont/amassa && eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null; test -f docs/operacao/26-migracao-logins.md && test "$(wc -l < docs/operacao/26-migracao-logins.md)" -le 200 && npm run verificar && npm run test:e2e -- --grep "inicio|fornecedores|acessibilidade"</automated>
  </verify>
  <acceptance_criteria>
    - `wc -l < docs/operacao/26-migracao-logins.md` imprime 200 ou menos; `grep -c "api/health/logins" docs/operacao/26-migracao-logins.md` devolve 3 ou mais (404, 503, 200); `grep -c "migracoes_aplicadas" docs/operacao/26-migracao-logins.md` devolve 2 ou mais; `grep -c "= 32" docs/operacao/26-migracao-logins.md` e `grep -c "= 33" docs/operacao/26-migracao-logins.md` devolvem 1 ou mais cada; `grep -ci "revert" docs/operacao/26-migracao-logins.md` devolve 1 ou mais; `grep -c "amuleto.art.br" docs/operacao/26-migracao-logins.md` devolve 2 ou mais.
    - `npm run verificar` exit 0; a ÚNICA invocação de e2e desta tarefa termina com 0 failed (ou, se precisou repetir depois de um conserto, o SUMMARY registra as duas, com o motivo).
    - `grep -c "261209-fxm" .planning/STATE.md` devolve 2 ou mais; `grep -c "## 14\." "Claude outputs/FILA-DO-CODE.md"` devolve 1.
    - `git log origin/main..main --oneline` mostra os commits da quick (nada publicado); nenhum comando tocou o servidor.
  </acceptance_criteria>
  <done>Roteiro 26 pronto para o Theo; `npm run verificar` exit 0 e uma e2e com `--grep` verde; STATE, PROXIMA-SESSAO, ESTADO-ATUAL, RETOMAR-AQUI e FILA-DO-CODE contam a verdade com evidência; SUMMARY escrito. Commits locais, sem push.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| navegador → Server Actions (`lib/logins/acoes.ts`, `lib/fornecedores/acoes.ts`) | nome, site e login digitados (ou forjados) cruzam aqui |
| banco → `href` do cartão de login | texto digitado à mão vira link que abre numa aba nova |
| internet → `/api/health/logins` | rota pública, só leitura |
| repositório público ← código e documentos | nada de segredo, nada de senha, nenhum dado de aluna ou cliente |
| Theo → produção (Roteiro 26) | migração com rename aplicada à mão |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-fxm-01 | Elevation | `criarLoginAvulso`/`editarLoginAvulso`/`removerLoginAvulso` | high | mitigate | `exigirUsuario()` na 1ª linha de cada uma; `npm run verificar-acoes` barra a ausência (Tarefa 2) |
| T-fxm-02 | Tampering | entrada forjada nas ações | medium | mitigate | Zod no servidor (`lib/logins/esquemas.ts`, tetos e "site ou login"); checks `logins_avulsos_*` e `fornecedores_login_comprimento` como barreira se o Zod for contornado; autoria sempre da sessão |
| T-fxm-03 | Spoofing | site digitado → link (`javascript:`, `data:`, tabnabbing) | high | mitigate | `siteHref` só por `urlDoSite` (http/https com host); o resto aparece como texto sem link; todo `target="_blank"` com `rel="noopener noreferrer"`; caso `javascript:alert(1)` no unit e no e2e |
| T-fxm-04 | Information disclosure | senha guardada na plataforma | high | mitigate | nenhum campo de senha (o Login é lembrete); grep negativo nas pastas novas e o e2e conta zero campos de senha na folha |
| T-fxm-05 | Information disclosure | `/api/health/logins` | low | mitigate | corpo só `{ status }` e `motivo` fixo; o erro do Postgres vai só ao log |
| T-fxm-06 | Denial of service / Tampering | rename em produção | high | mitigate | aplicada à mão pelo Theo depois de backup (Roteiro 26), transação única; rename com dado provado em banco próprio; janela e caminho de volta escritos (reverter só o app não basta depois da 0032) |
| T-fxm-07 | Repudiation | quem criou/mudou um login avulso | low | mitigate | `criado_por`/`atualizado_por` gravados da sessão, nunca da tela |
| T-fxm-08 | Tampering | remover um login sem querer | low | mitigate | `AlertDialog` que diz o que se perde; nada se apaga sem o toque em "Remover login" |
| T-fxm-09 | Information disclosure | `MARCA.empresa` no repositório público (razão social é nome de pessoa; endereço) | low | accept | dados do registro público da empresa, passados pelo Theo para isto e já commitados na `d14e081`; o SUMMARY devolve a decisão a ele |
</threat_model>

<verification>
- `npm run verificar` exit 0 (lint, `tsc --noEmit`, `verificar-acoes`, unitários, `test:migracoes` com `conferirLoginsAvulsos`, a prova do rename em banco próprio e a limpeza com 47 tabelas).
- `npm run db:generate -- --name conferencia` não gera arquivo depois da 0032.
- UMA invocação `npm run test:e2e -- --grep "inicio|fornecedores|acessibilidade"`: 0 failed.
- `grep -rn "password" components/amassa/inicio lib/logins app/api/health/logins` vazio.
- Nada publicado: `git log origin/main..main --oneline` lista os commits da quick; nenhum comando no servidor.
</verification>

<success_criteria>
- O Início mostra "Informações e logins" abaixo de "Anotações e lembretes", ocupando as duas colunas a partir de 768px, com os dados da empresa copiáveis por linha e de uma vez, e os cartões de login (fornecedores ativos com site ou login + avulsos).
- Logins avulsos se adicionam (Nome, Site, Login — só), se editam e se removem com confirmação; nenhum campo de senha existe.
- No cadastro de fornecedor, "Login" substitui "E-mail" e vem depois de "Site"; o valor antigo continua lá.
- `0032_logins.sql`, `/api/health/logins` e o Roteiro 26 prontos para o Theo; `test:migracoes` e a limpeza geral atualizados.
- `npm run verificar` exit 0 e uma e2e com `--grep` verde; documentos de estado atualizados com evidência; sem push.
</success_criteria>

<output>
Create `.planning/quick/261209-fxm-dados-da-empresa-no-inicio-da-gestao/261209-fxm-SUMMARY.md` when done
</output>
