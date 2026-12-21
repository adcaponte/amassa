---
phase: quick-261221-mri
plan: 01
type: execute
wave: 1
depends_on: []
quick: 261221-mri
requires: [0033_esmaltacao (itens_catalogo.codigo), 0036_categorias-de-material (chave esmalte), quick 261215-0og (indicações, molde da foto), fast 261213b (lib/fotos/reduzir-no-navegador.ts)]
files_modified:
  - db/schema.ts
  - db/migrations/0042_foto-do-material.sql
  - db/migrations/meta/0042_snapshot.json
  - db/migrations/meta/_journal.json
  - app/api/health/esmaltes/route.ts
  - app/gestao/api/estoque/fotos/[id]/route.ts
  - app/gestao/(app)/estoque/page.tsx
  - lib/estoque/abas.ts
  - lib/estoque/esmaltes.ts
  - lib/estoque/historico.ts
  - lib/estoque/consultas.ts
  - lib/estoque/consultas-esmaltes.ts
  - lib/estoque/caminho-fotos.ts
  - lib/estoque/foto-do-material.ts
  - lib/estoque/urls.ts
  - lib/estoque/acoes.ts
  - lib/estoque/acoes-foto.ts
  - lib/estoque/esquemas.ts
  - lib/estoque/textos.ts
  - lib/combinacoes/regras.ts
  - components/amassa/estoque/abas-estoque.tsx
  - components/amassa/estoque/secao-esmaltes.tsx
  - components/amassa/estoque/aba-esmaltes.tsx
  - components/amassa/estoque/cartao-esmalte.tsx
  - components/amassa/estoque/foto-do-esmalte.tsx
  - components/amassa/estoque/folha-esmalte.tsx
  - components/amassa/estoque/foto-ampliada.tsx
  - components/amassa/estoque/confirmar-tirar-foto.tsx
  - components/amassa/estoque/campo-foto-do-material.tsx
  - components/amassa/estoque/esqueleto-abas.tsx
  - components/amassa/estoque/provedor-estoque.tsx
  - components/amassa/estoque/folha-novo-material.tsx
  - components/amassa/estoque/folha-editar-material.tsx
  - scripts/testar-migracoes.mjs
  - scripts/provar-limpeza-geral.mjs
  - scripts/semear-demo.ts
  - scripts/backup.sh
  - scripts/restaurar.sh
  - db/limpeza/limpeza-geral.sql
  - docs/operacao/24-limpeza-geral.md
  - tests/unit/estoque-esmaltes.test.ts
  - tests/unit/estoque-foto-do-material.test.ts
  - tests/unit/estoque-historico.test.ts
  - tests/unit/estoque-esquemas.test.ts
  - tests/unit/estoque-categoria-de-material.test.ts
  - tests/unit/migracoes-pendentes.test.ts
  - tests/unit/conferir-migracoes-da-imagem.test.ts
  - tests/unit/arvore-de-rotas.test.ts
  - tests/e2e/apoio/semear-estoque.ts
  - tests/e2e/estoque-esmaltes.spec.ts
  - tests/e2e/estoque-abas.spec.ts
  - tests/e2e/estoque-saude.spec.ts
  - tests/e2e/acessibilidade.spec.ts
  - .planning/STATE.md
  - .planning/PROXIMA-SESSAO.md
autonomous: true
requirements: [FILA-17-ESMALTES]

estimate:
  tokens: 180000
  raw_tokens: 360000
  tasks: 4
  confidence: high

must_haves:
  truths:
    - "D-07, D-12: /gestao/estoque?aba=esmaltes é a quarta aba e mostra todos os materiais ATIVOS da categoria de compra Esmalte, agrupados por tipo (primeira letra do código) e em ordem de código, na unidade do cadastro; aba inválida continua caindo em Saldos"
    - "D-13: os números Esmaltes · Acabando · Sem estoque, a busca por nome ou código, os chips de tipo e Amostras/Lista filtram a lista; vazio, filtro sem resultado, carregando e erro têm tela própria"
    - "D-14, D-15: o Theo põe, troca e tira a foto pela aba e pelo campo Foto (opcional) das folhas de novo e editar material (só com a categoria Esmalte); sem foto, o círculo diz + foto (opcional)"
    - "D-15: criar ou editar SEM mexer na foto se comporta exatamente como hoje; foto recusada não cria nem altera o material e não deixa arquivo no disco"
    - "D-16: tirar o material da categoria Esmalte (ou desativar) não apaga a foto; ao voltar, ela volta junto"
    - "D-08, D-09: Gastou em 90 dias soma só saídas de verdade (manuais com destino e vendas), sem ajuste, contagem, estorno nem saída estornada; Dá para mais ou menos N dias só aparece com consumo e saldo positivos"
    - "D-05: o byte da foto só sai com sessão — sem ela, 401 com corpo em português"
    - "D-04, D-06: as fotos moram em fotos-orcamentos/esmaltes/, dentro do bind mount que backup.sh e restaurar.sh copiam inteiro; na limpeza geral saem linhas e arquivos juntos"
    - "D-19: a 320 px a página não rola na horizontal, as quatro abas cabem e todo alvo tem 44 px"
    - "D-02: a migração 0042_foto-do-material é classificada automática pelo detector do pipeline, e /api/health/esmaltes prova a coluna de fora"
  artifacts:
    - path: "db/migrations/0042_foto-do-material.sql"
      provides: "coluna anulável itens_catalogo.foto_arquivo, com unique e check de formato"
      contains: "foto_arquivo"
    - path: "lib/estoque/esmaltes.ts"
      provides: "regras puras da aba: tipo, situação, barra, gasto, dias, filtros e grupos"
      exports: ["tipoDoEsmalte", "situacaoDoEsmalte", "percentualDaBarra", "gastoPorItem", "diasQueRestam", "filtrarEsmaltes", "agruparEsmaltes"]
    - path: "lib/estoque/acoes-foto.ts"
      provides: "definirFotoDoMaterial e tirarFotoDoMaterial"
    - path: "app/gestao/api/estoque/fotos/[id]/route.ts"
      provides: "a porta autenticada do byte da foto, com ?mini=1"
    - path: "app/api/health/esmaltes/route.ts"
      provides: "a rota de saúde da 0042"
    - path: "components/amassa/estoque/aba-esmaltes.tsx"
      provides: "a aba: números, busca, chips, Amostras/Lista, grupos"
    - path: "components/amassa/estoque/folha-esmalte.tsx"
      provides: "o detalhe do esmalte"
    - path: "components/amassa/estoque/campo-foto-do-material.tsx"
      provides: "o campo Foto (opcional) das duas folhas"
    - path: "tests/e2e/estoque-esmaltes.spec.ts"
      provides: "a prova ponta a ponta"
  key_links:
    - from: "app/gestao/(app)/estoque/page.tsx"
      to: "components/amassa/estoque/secao-esmaltes.tsx"
      via: "abaDoEstoqueDaUrl devolve esmaltes; Suspense próprio com EsqueletoEsmaltes"
      pattern: "SecaoEsmaltes"
    - from: "lib/estoque/esmaltes.ts"
      to: "lib/estoque/historico.ts"
      via: "contaComoConsumo exportada — a mesma regra do Para onde foi"
      pattern: "contaComoConsumo"
    - from: "lib/estoque/acoes.ts"
      to: "lib/estoque/foto-do-material.ts"
      via: "prepara a foto antes de gravar, grava arquivo e linha, desfaz o arquivo se a gravação falhar"
      pattern: "prepararFotoDoMaterial"
    - from: "lib/estoque/caminho-fotos.ts"
      to: "lib/orcamentos/caminho-fotos.ts"
      via: "diretorioDeFotos() — o bind mount que o backup copia inteiro"
      pattern: "diretorioDeFotos"
---

<objective>
Quarta aba do Estoque, **Esmaltes** (`?aba=esmaltes`), que mostra os esmaltes já cadastrados num mostruário com
**uma foto opcional por material** — item 17 da fila do Theo, liberado em 21/12/2026.

Purpose: reconhecer o esmalte pela cor, de pé no ateliê, e ver no mesmo cartão quanto tem, quanto gasta e se está
acabando. É só visualização: o cadastro, os saldos e o livro continuam os de hoje; a foto é o único dado novo.

Output: migração `0042_foto-do-material` (só acrescenta), a aba, a folha de detalhe, o campo "Foto (opcional)" em
novo e editar material, a porta autenticada das fotos, a rota de saúde `/api/health/esmaltes`, a demonstração
local e os testes.

**Fonte da verdade:** `Claude outputs/esmaltes/BRIEFING.md` vence em regra de dado; `Claude outputs/esmaltes/prototipo.html`
vence em interface. Onde os dois divergem, vale o briefing (registrado abaixo).

## Decisões deste plano (tomadas sem o Theo — revisáveis; vão para o SUMMARY)

**Banco, arquivo e segurança**

- **D-01 — coluna, não tabela.** `itens_catalogo.foto_arquivo text` anulável, com `unique`
  (`itens_catalogo_foto_arquivo_uk`) e `check` de formato uuid + `.jpg` (`itens_catalogo_foto_arquivo_formato`).
  Por quê: é uma foto só, sem legenda, data nem autor; a coluna evita um join em toda leitura de saldo, não mexe em
  `TABELAS_ESPERADAS` (continua como está) nem nas contas da limpeza geral (58 tabelas), e repete a forma exata da
  0033 (`codigo`). Uma tabela `item_fotos` 1:1 só valeria com mais de uma foto ou com dados da foto, que o §5 não pede.
- **D-02 — migração `0042_foto-do-material`**, só `ADD COLUMN` anulável e dois `ADD CONSTRAINT`: automática pelo
  detector. O app antigo ignora a coluna, então voltar a imagem do app não quebra nada.
- **D-03 — saúde:** rota nova `/api/health/esmaltes`, que lê a coluna; 200 `{ status: "ok" }` ou 503 com motivo fixo. O
  `implantar` percorre `app/api/health/*/` sozinho.
- **D-04 — arquivo** em `fotos-orcamentos/esmaltes/<uuid>.jpg`, dentro do bind mount das fotos. Conferido neste plano:
  `scripts/backup.sh` envia a pasta `BACKUP_FOTOS_DIR` inteira (cópia recursiva, contagem por `find -type f`) e
  `scripts/restaurar.sh` a traz de volta inteira. Nenhuma linha de comando muda; só os comentários passam a citar a
  subpasta. O servidor guarda a foto tratada por `tratarFotoDeOrcamento` (até 1600 px, reorientada, sem metadado),
  **sem recorte** — o círculo é CSS (`object-cover`), e ampliar mostra a foto inteira.
- **D-05 — porta só da gestão:** `GET /gestao/api/estoque/fotos/<uuid>`, com `exigirUsuario()` antes de tudo (401 em
  português sem sessão). `?mini=1` devolve um quadrado de 480 px feito na hora (reuso de `quadrarFotoDaIndicacao`),
  para a grade não baixar 14 fotos de 1600 px no celular. O id da URL é o do ARQUIVO: trocar a foto muda a URL, e o
  cache privado de um dia nunca mostra a antiga.
- **D-06 — limpeza geral (Roteiro 24):** `itens_catalogo` é PARCIAL e apaga todo item sem `chave_do_sistema` — ou seja,
  todos os esmaltes. O passo B17 apaga tudo dentro de `fotos-orcamentos` menos `indicacoes`, então a subpasta
  `esmaltes` sai junto. **Linhas e arquivos saem os dois: já é coerente.** Os seis itens do sistema nunca têm foto (a
  ação exige categoria Esmalte). Só comentário e texto do roteiro mudam; os comandos, não.

**Regras de número**

- **D-07 — quem entra:** `ativo` e categoria de compra de chave `esmalte` (`categoriaDeMaterial === "esmalte"`). A
  unidade é a do cadastro, sem conversão em lugar nenhum.
- **D-08 — "Gastou em 90 dias"** = soma de `abs(quantidade_milesimos)` das linhas do livro que passam na regra que o
  "Para onde foi" já usa (`contaComoConsumo`, de `lib/estoque/historico.ts`, que passa a ser exportada). **Conta:**
  saída manual com destino (uso do ateliê, aula, cafeteria, encomenda, uso livre, perda ou quebra) e saída de venda.
  **Não conta:** `ajuste` (contagem e correção de saldo), qualquer linha que é estorno, qualquer saída que foi
  estornada (venda cancelada) e o cancelamento de compra (é um estorno de origem compra). Perda conta porque o
  material saiu de fato e precisa ser reposto. Janela: `inicioDoPeriodo(hoje, 90)`, hoje incluído, dias civis de
  Brasília, com o mesmo corte SQL de `saidasParaOndeFoi`. Zero aparece como "—".
- **D-09 — "Dá para mais ou menos N dias"** = arredondar(saldo × 90 ÷ gasto), só com gasto > 0 **e** saldo > 0. Menor
  que 1 → "menos de 1 dia"; 1 → "1 dia". Sempre dividido por 90, mesmo num material cadastrado há menos tempo (o
  número sai otimista nas primeiras semanas; o rótulo já diz "mais ou menos").
- **D-10 — "Última entrada"** (o briefing; o protótipo escreve "Última compra"): a data da última linha `entrada` que
  não é estorno nem foi estornada. Sem nenhuma: "Nenhuma entrada registrada". Contagem inicial é ajuste e não conta.
- **D-11 — situação:** saldo ≤ 0 → "sem estoque"; senão `situacaoDoSaldo` de hoje (mínimo > 0 e saldo **≤** mínimo) →
  "acabando"; senão "ok". O protótipo usa "menor que"; o briefing manda a regra de hoje, que inclui o igual. O número
  "Acabando" não inclui os sem estoque. Saldo negativo mostra o número negativo com o selo "sem estoque". **Sem
  mínimo** (0): nunca "acabando", mostra "sem mínimo" e **não desenha a barra** (não há o dobro de nada). Barra:
  saldo ÷ (2 × mínimo), entre 0 e 100 %.
- **D-12 — tipos:** R Reagentes, A Acetinados, B Brilhantes, T Transparente, nesta ordem; código com outra letra vai para
  "Outros" (o protótipo o poria em "Sem código", o que seria falso); por último "Sem código". Só os que existem. Dentro
  do grupo, a regra de `compararItens` de `lib/combinacoes/regras.ts` (código em pt-BR, depois nome), que passa a ser
  exportada — é a regra de ordem do Plano de esmaltação que já vive no código.

**Tela**

- **D-13 — filtros** (número, chip, busca) se somam e vivem no estado da tela, não na URL. "Esmaltes" limpa só o filtro
  de situação. Os números contam sempre o total, sem o filtro.
- **D-14 — pela aba:** círculo sem foto abre a escolha do arquivo; na folha, "Adicionar foto"/"Trocar foto" e "Tirar foto".
  Tirar pede **confirmação** que diz o que se perde e o que fica (o briefing aceita confirmação ou Desfazer); adicionar
  e trocar não têm Desfazer (o protótipo tem — a foto antiga já saiu do disco).
- **D-15 — pelas folhas:** o campo só existe com a categoria Esmalte. **Uma gravação só:** a foto vai no mesmo envio do
  material. Ordem no servidor: campos → categoria → código repetido → foto (tipo real e tratamento) → grava arquivo →
  grava linha. Falhou a foto: volta `campo: "foto"`, nada gravado. Falhou a linha: o arquivo novo é apagado. Trocar ou
  tirar: o arquivo antigo só sai depois do commit. Sem mexer na foto, o envio é o objeto de hoje, byte por byte. O
  servidor recusa foto fora da categoria Esmalte. Em Editar, "Tirar foto" só marca, com "Desfazer" ao lado, e vale ao salvar.
- **D-16 — mudou de categoria ou desativou:** coluna e arquivo ficam. O material sai da aba e, se voltar, volta com a
  foto. `lib/cadastros/acoes.ts` grava colunas explícitas (conferido, linhas 638–650 e 747) e não toca na foto: nenhuma
  mudança lá.
- **D-17 — botões do detalhe:** "Registrar movimentação" abre a folha de hoje em Saída com o esmalte; "Editar" lê a folha
  do material e abre a edição de hoje; "Fechar".
- **D-18 — ampliar:** diálogo próprio da gestão, por cima da folha: foto inteira, nome e código, fechar de 48 px. Esc
  fecha só a ampliação. O visor do site não serve (lê o conteúdo do site).
- **D-19 — quatro abas:** grade 2 × 2 até 420 px, uma linha de quatro acima; largura máxima de 560 px, como no
  protótipo. Chips e botões com 44 px (o protótipo tem 40).
- **D-20 — estados:** vazio "Nenhum esmalte cadastrado ainda" + "Cadastre um material na categoria Esmalte." com
  "+ Novo material"; filtro sem nada "Nenhum esmalte com esse filtro." com "Limpar filtros"; esqueleto no formato da
  aba; `EstadoErro` com "Tentar de novo". Foto que não carrega mostra "foto não abriu" no círculo, não um ícone quebrado.
- **D-21 — fora:** tudo do §5 do briefing e o "enviar várias" pelo nome do arquivo. O envio em lote é opcional no
  briefing e não é trivial (casar nome com código, repetidos, falha parcial, progresso); são 13 fotos, uma a uma.
- **D-22 — demonstração:** nove dos catorze esmaltes da demo ganham foto **sintética** gerada pelo sharp; cinco ficam sem.
  As fotos reais do Theo (`Documents\Amuleto\...`) nunca entram no repositório, que é público.
</objective>

<execution_context>
@C:/Users/apont/amassa/.claude/gsd-core/workflows/execute-plan.md
@C:/Users/apont/amassa/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.claude/CLAUDE.md
@Claude outputs/esmaltes/BRIEFING.md

Do `Claude outputs/esmaltes/prototipo.html` leia o CSS e o script; as fotos embutidas em base64 não interessam
(corte com `sed -E 's/data:image[^"]*/DATA/g'`).

**Não ler:** `.env`, `.env.local`, `.secrets` (negado por configuração; não contornar).

## Regras de execução

- **Não rodar:** `npm run test:e2e`, `npm run db:migrate`, `npm run semear-demo`. O orquestrador roda. O executor
  **escreve** os e2e. `npm run test:migracoes` pode (sobe um Postgres efêmero próprio).
- **Nunca** `npx prettier --write`. Não dar push, não tocar em produção, não mexer em `.env*`.
- Node vem do fnm: prefixe os comandos com `eval "$(fnm env --shell bash)" &&`.
- Um commit atômico por tarefa, com `git add` dos arquivos pelo nome; mensagem em português terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- STATE.md se edita à mão, nunca com `gsd-tools`.

## O que já existe e se reusa (lido na preparação deste plano)

| O quê | Onde | Uso aqui |
|---|---|---|
| `abaDoEstoqueDaUrl` | `lib/estoque/abas.ts` | ganha `"esmaltes"`; o resto continua em `"saldos"` |
| `situacaoDoSaldo`, `custoMedioParaExibir` | `lib/estoque/saldo.ts` | "acabando" e custo médio |
| `contaComoConsumo` (privada, linha 335), `inicioDoPeriodo` | `lib/estoque/historico.ts` | D-08 |
| `saidasParaOndeFoi` (linha 498) | `lib/estoque/consultas.ts` | molde do corte de Brasília e da marca `estornada` |
| `listarSaldosDaRequisicao`, `SaldoDoItem`, `listarCategoriasDeCompraAtivas` | `lib/estoque/consultas.ts` | a lista da aba; as categorias da folha |
| `criarMaterial`, `salvarMaterial` | `lib/estoque/acoes.ts` | recebem a foto |
| `CampoDoMaterial`, `campoDoMaterial` | `lib/estoque/esquemas.ts` | ganham `"foto"` |
| `compararItens` (privada), `casaComBusca` | `lib/combinacoes/regras.ts`, `lib/busca/casa-com-busca.ts` | ordem e busca |
| `validarTipoRealDaFoto`, `tratarFotoDeOrcamento` | `lib/orcamentos/fotos.ts` | tipo pelos bytes, 15 MB, sem metadado |
| `diretorioDeFotos`, `NOME_DE_ARQUIVO_VALIDO` | `lib/orcamentos/caminho-fotos.ts` | caminho |
| `reduzirFotoNoNavegador` | `lib/fotos/reduzir-no-navegador.ts` | 2400 px antes do envio |
| `prepararFoto`, `gravarArquivo`, `apagarArquivo`, `editarIndicacao` | `lib/indicacoes/acoes.ts` | molde da atomicidade |
| rota da foto | `app/gestao/api/indicacoes/fotos/[id]/route.ts` | molde da porta |
| `arquivoDaFoto`, `ACOES_DA_FOTO`, `camposDoFormulario` | `lib/indicacoes/esquemas.ts` | molde do envio |
| `quadrarFotoDaIndicacao`, `fotoIdDoCaminho` | `lib/indicacoes/foto.ts`, `lib/indicacoes/regras.ts` | mini de 480; nome → id |
| campo de foto com prévia | `components/amassa/indicacoes/folha-da-indicacao.tsx` (`escolherFoto`, `data-testid="indicacao-foto"`) | molde do campo |
| `confirmar-remover-indicacao.tsx` | `components/amassa/indicacoes/` | molde da confirmação |
| `ProvedorDoEstoque`: `abrirFolha`, `abrirEdicao` (privada), `carregarFolhaDoMaterial`, `saldoDoMaterialNovo` | `components/amassa/estoque/provedor-estoque.tsx` | registrar e editar |
| `formatarMilesimos`, `textoDoCustoMedio`, `textoDoMinimo` | `components/amassa/estoque/cartao-saldo.tsx` | números na unidade |
| `Folha*`, `EstadoErro`, `EstadoVazio`, `TentarDeNovo` | `components/amassa/` | casca e estados |

## Armadilhas conhecidas

- `select … for update` com `leftJoin` dá erro no Postgres ("nullable side of an outer join"): trave **só** a linha do
  item e leia a categoria numa segunda consulta da mesma transação.
- No template `sql` do Drizzle, a regex do check precisa de barra dupla (`\\.jpg`); confira o `.sql` gerado.
- O Drizzle embrulha o SQLSTATE em `cause`: use `codigoDoErroPostgres`.
- Arquivo com `"use server"` só exporta função assíncrona: tipos, esquemas e ajudantes de disco ficam em outros módulos.
- O campo `fotoId` novo em `SaldoDoItem` quebra o `tsc` onde o objeto é montado à mão: `saldoDoMaterialNovo()` do provedor
  e `tests/unit/estoque-categoria-de-material.test.ts` (linha 201). Passe `fotoId: null`.
- `listarCategoriasDeCompraAtivas` devolve só id, nome e área: precisa ganhar `categoriaDeMaterial`.
- `NOME_DE_ARQUIVO_VALIDO` é importado por caminho RELATIVO em `caminho-fotos.ts` (o semeador da demo roda via tsx).
- "Hoje" no servidor: `hojeEmBrasilia`; nos e2e: `hojeNoAtelie()`. Nunca `toISOString()`.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: A foto de um esmalte, ponta a ponta — do banco ao círculo na quarta aba</name>
  <files>db/schema.ts, db/migrations/0042_foto-do-material.sql, db/migrations/meta/0042_snapshot.json, db/migrations/meta/_journal.json, app/api/health/esmaltes/route.ts, app/gestao/api/estoque/fotos/[id]/route.ts, app/gestao/(app)/estoque/page.tsx, lib/estoque/abas.ts, lib/estoque/consultas.ts, lib/estoque/caminho-fotos.ts, lib/estoque/foto-do-material.ts, lib/estoque/urls.ts, lib/estoque/acoes-foto.ts, lib/estoque/esquemas.ts, lib/estoque/textos.ts, components/amassa/estoque/abas-estoque.tsx, components/amassa/estoque/secao-esmaltes.tsx, components/amassa/estoque/aba-esmaltes.tsx, components/amassa/estoque/foto-do-esmalte.tsx, components/amassa/estoque/provedor-estoque.tsx, scripts/testar-migracoes.mjs, scripts/provar-limpeza-geral.mjs, tests/unit/estoque-foto-do-material.test.ts, tests/unit/estoque-historico.test.ts, tests/unit/estoque-esquemas.test.ts, tests/unit/estoque-categoria-de-material.test.ts, tests/unit/migracoes-pendentes.test.ts, tests/unit/conferir-migracoes-da-imagem.test.ts, tests/unit/arvore-de-rotas.test.ts, tests/e2e/apoio/semear-estoque.ts, tests/e2e/estoque-esmaltes.spec.ts</files>
  <behavior>
    - `abaDoEstoqueDaUrl("esmaltes")` → "esmaltes"; "Esmaltes", "xyz", lista e ausente → "saldos".
    - `caminhoDaFotoDoMaterial("../x.jpg")` e nome sem uuid lançam; o válido fica em `<fotos>/esmaltes/`.
    - `urlDaFotoDoMaterial(id)` começa por `/gestao/api/estoque/fotos/`; com mini, termina em `?mini=1`.
    - `prepararFotoDoMaterial`: JPEG com GPS sai JPEG sem exif/xmp e com lado ≤ 1600; texto renomeado para .jpg volta
      recusa com a frase, sem lançar; arquivo ausente ou de 0 byte → "Escolha uma foto."
    - `esquemaDefinirFoto`: itemId que não é uuid → recusa; sem arquivo → recusa.
    - 0042: automática no classificador; última do journal; detector parado na 0041 → só ela; parado na 0042 → nenhuma.
    - Banco: coluna `text` anulável; vários nulos convivem; mesmo arquivo duas vezes → 23505
      `itens_catalogo_foto_arquivo_uk`; "../uuid.jpg", "uuid.png" e vazio → 23514 `itens_catalogo_foto_arquivo_formato`;
      `amassa_app` pode atualizar a coluna.
  </behavior>
  <action>
Comece pelos testes de unidade acima, falhando; depois o caminho único: aba → círculo → escolher arquivo → ação →
disco + linha → círculo com a foto.

**Migração (D-01, D-02).** Em `itensCatalogo` de `db/schema.ts` acrescente `fotoArquivo: text("foto_arquivo")` anulável, o
`unique` e o `check` com os nomes de D-01 (check: nulo ou uuid minúsculo + .jpg, a mesma expressão de
`indicacoes_foto_formato`). Gere com `npm run db:generate -- --name foto-do-material` e escreva no topo do .sql o
comentário no formato da 0033/0041: o que é, por que coluna e não tabela, que só acrescenta, onde os bytes moram e a
rota de saúde. Não edite nenhuma migração anterior. `TABELAS_ESPERADAS` não muda.

**Provas da migração.** Em `scripts/testar-migracoes.mjs`: (1) `conferirFotoDoMaterial(conexao)`, no molde de
`conferirEsmaltacao` (tudo entre begin e rollback, com `erroDoBanco`), chamada em `conferirBanco` logo depois de
`conferirIndicacoes`, cobrindo o bloco de comportamento acima; (2) em `provarDetectorDePendentesEmBancoProprio`, some
`0042_foto-do-material.sql` ao fim de TODAS as listas de (c) a (c10) e às frases delas, crie (c11) parado na 0041 → só a
0042, e passe (d) para parado na 0042 → nenhuma; atualize o comentário de cabeçalho (42 → 43, com a data) e a linha final
do log. Em `scripts/provar-limpeza-geral.mjs`: o item "Argila de prova" ganha um `foto_arquivo` válido e
`/api/health/esmaltes` entra em `consultasDeSaude` com a consulta que a rota faz. `migracoes-pendentes.test.ts` ganha o
caso da 0042; `conferir-migracoes-da-imagem.test.ts` troca a última tag; `arvore-de-rotas.test.ts` ganha a rota de saúde na
lista pública com o comentário no estilo dos vizinhos (a rota da foto fica sob `app/gestao/` e não entra).

**Saúde (D-03).** `app/api/health/esmaltes/route.ts` no molde de `app/api/health/indicacoes/route.ts`: lê `fotoArquivo` de
uma linha, descarta, devolve só status e, no 503, o motivo fixo.

**Arquivo (D-04).** `lib/estoque/caminho-fotos.ts` no molde de `lib/combinacoes/caminho-fotos.ts`, com a subpasta
`esmaltes` e import relativo. `lib/estoque/foto-do-material.ts` (servidor, sem a diretiva de ação) com
`prepararFotoDoMaterial(arquivo)` (validação real do tipo e tratamento; devolve o buffer ou a frase),
`gravarFotoNoDisco(buffer)` (nome gerado pelo servidor, cria a pasta) e `apagarFotoDoDisco(arquivo)` (tolera arquivo
ausente; outra falha só vai ao log). `lib/estoque/urls.ts` com `urlDaFotoDoMaterial(fotoId, { mini })`, por
`rotaDeGestao`.

**Porta (D-05).** `app/gestao/api/estoque/fotos/[id]/route.ts` no molde da rota das indicações: sessão primeiro, uuid
conferido e posto em minúsculas, a linha achada por `obterFotoDoMaterialParaLeitura(id)` (em `consultas.ts`; procura
`foto_arquivo` igual ao id + .jpg, em item ativo ou não), byte do disco, `nosniff` e cache privado de um dia. Com
`mini=1`, passe o buffer por `quadrarFotoDaIndicacao`; qualquer outro valor devolve a foto inteira. Toda falha
responde com frase fixa de `lib/estoque/textos.ts`.

**Ação (D-14).** `lib/estoque/acoes-foto.ts` com `"use server"` e `definirFotoDoMaterial(formData)`: `exigirUsuario()` na
primeira linha; `esquemaDefinirFoto` (em `esquemas.ts`: itemId uuid e arquivo); prepara a foto FORA da transação; dentro
dela trava o item (exige `controla_estoque`), lê a chave da categoria em separado e recusa se não for `esmalte`, grava o
arquivo e a coluna; se algo falhar, apaga o arquivo novo; depois do commit apaga o antigo. Revalida
`rotaDeGestao("/estoque")`. Devolve o `fotoId` novo ou a frase em português.

**Leitura e tela.** `SaldoDoItem` ganha `fotoId: string | null` (de `fotoArquivo`, por `fotoIdDoCaminho`); ajuste quem
monta o tipo à mão. `AbaDoEstoque` ganha `"esmaltes"`; `abas-estoque.tsx` ganha a quarta pílula (rótulo "Esmaltes" em
`textos.ts`, testid `estoque-aba-esmaltes`) e a grade de D-19, com o comentário do arquivo atualizado (dizia três
abas). `page.tsx` ganha o ramo da aba, dentro de `Suspense`, junto do `CarregadorDoSeletor`. `SecaoEsmaltes` (servidor)
lê `listarSaldosDaRequisicao()`, filtra por D-07 e trata erro e vazio (D-20). `AbaEsmaltes` (cliente) nesta tarefa
mostra a grade simples: o círculo, nome, código e "Tem". `FotoDoEsmalte` é o círculo: com foto, a imagem em mini com
carregamento preguiçoso e queda para "foto não abriu"; sem foto, um rótulo-botão "+ foto (opcional)" com o input de
arquivo dentro (como em `folha-da-indicacao.tsx`), que reduz no navegador, envia, mostra "Enviando…", avisa "Foto
adicionada." por toast e chama `router.refresh()`; erro por toast com a frase do servidor. Uma guarda síncrona impede
dois envios do mesmo círculo.

**E2E do traçador (escrever, não rodar).** Em `tests/e2e/apoio/semear-estoque.ts`: `codigoUnico(letra)` (a letra + cinco
caracteres A–Z/0–9 aleatórios, dentro do check de 1 a 6), `darCodigo(itemId, codigo)` e `fotoNoBanco(itemId)`. Em
`tests/e2e/estoque-esmaltes.spec.ts`, `describe("estoque esmaltes")`, o teste "(traçador)": semeia um material na
categoria Esmalte, abre a aba, envia um JPEG sintético gerado em memória pelo sharp, espera o círculo com a imagem
carregada (`naturalWidth` > 0), confere a coluna no banco e pede a mesma URL num contexto sem sessão: 401 com o corpo
em português.
  </action>
  <verify>
    <automated>eval "$(fnm env --shell bash)" && npx vitest run tests/unit/estoque-foto-do-material.test.ts tests/unit/estoque-historico.test.ts tests/unit/estoque-esquemas.test.ts tests/unit/estoque-categoria-de-material.test.ts tests/unit/migracoes-pendentes.test.ts tests/unit/conferir-migracoes-da-imagem.test.ts tests/unit/arvore-de-rotas.test.ts && npx tsc --noEmit && npm run lint && npm run verificar-acoes && npm run test:migracoes</automated>
    Ponta a ponta (orquestrador): o teste "(traçador)" de `estoque-esmaltes.spec.ts`.
  </verify>
  <done>
A 0042 aplica num Postgres vazio, passa em todas as provas e é automática no detector; `/api/health/esmaltes` lê a
coluna; a quarta aba lista os esmaltes ativos e um toque no círculo grava a foto no disco e na linha; sem sessão a
porta dá 401. Commit: `feat(estoque): aba Esmaltes com a foto do material (0042), ponta a ponta`.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: O mostruário completo — números, filtros, Amostras/Lista, consumo e a folha de detalhe</name>
  <files>lib/estoque/esmaltes.ts, lib/estoque/historico.ts, lib/estoque/consultas-esmaltes.ts, lib/estoque/acoes-foto.ts, lib/estoque/esquemas.ts, lib/estoque/textos.ts, lib/combinacoes/regras.ts, components/amassa/estoque/secao-esmaltes.tsx, components/amassa/estoque/aba-esmaltes.tsx, components/amassa/estoque/cartao-esmalte.tsx, components/amassa/estoque/foto-do-esmalte.tsx, components/amassa/estoque/folha-esmalte.tsx, components/amassa/estoque/foto-ampliada.tsx, components/amassa/estoque/confirmar-tirar-foto.tsx, components/amassa/estoque/esqueleto-abas.tsx, components/amassa/estoque/provedor-estoque.tsx, app/gestao/(app)/estoque/page.tsx, tests/unit/estoque-esmaltes.test.ts</files>
  <behavior>
    - `tipoDoEsmalte`: "R25" → reagente; "A08" → acetinado; "B07" → brilhante; "T00" → transparente; "X1" → outros;
      nulo → sem código.
    - `situacaoDoEsmalte` (saldo, mínimo): (0, 0), (0, 5000) e (−160, 0) → sem_estoque; (5000, 5000) → acabando;
      (5001, 5000) → ok; (1, 0) → ok.
    - `percentualDaBarra`: mínimo 0 → null; (5000, 5000) → 50; (10000, 5000) e (90000, 5000) → 100; (−1000, 5000) → 0.
    - `gastoPorItem`: soma o valor absoluto de saída manual com destino (inclusive perda) e de venda; ignora ajuste para
      baixo, saída estornada, a linha do estorno, saída de origem compra (cancelamento) e saída manual sem destino; dois
      itens não se misturam.
    - `diasQueRestam` (saldo, gasto): (0, 9000), (−1, 9000) e (9000, 0) → null; (9000, 9000) → 90; (1000, 900000) → 0;
      `textoDosDias`: 0 → "menos de 1 dia"; 1 → "1 dia"; 90 → "90 dias"; 1200 → "1.200 dias".
    - `filtrarEsmaltes`: "menta", "MENTA", "b06" e "maiolica" (sem acento) acham; situação + tipo + busca se somam.
    - `contarEsmaltes`: acabando não inclui sem estoque. `agruparEsmaltes`: ordem R, A, B, T, Outros, Sem código; dentro
      do grupo por código e, sem código, por nome; grupo vazio não aparece.
  </behavior>
  <action>
**Regras puras (D-08, D-09, D-11, D-12, D-13).** Escreva `tests/unit/estoque-esmaltes.test.ts` primeiro. Exporte
`contaComoConsumo` de `historico.ts` e `compararItens` de `combinacoes/regras.ts` sem mudar o que fazem. Em
`lib/estoque/esmaltes.ts` (sem React nem banco) ponha a constante de 90 dias, os tipos com rótulo e ordem e as funções
do bloco acima; a saída que `gastoPorItem` recebe é `SaidaParaOndeFoi` mais itemId e quantidadeMilesimos. Escreva no
topo do módulo, em português, a definição de D-08 — o que conta e o que não conta.

**Consulta.** `lib/estoque/consultas-esmaltes.ts`: `listarEsmaltes({ hoje })` parte de `listarSaldosDaRequisicao()`, filtra
por D-07 e, só se houver itens, lê em paralelo (a) as saídas deles desde `inicioDoPeriodo(hoje, 90)` com o corte e a
marca `estornada` de `saidasParaOndeFoi`, trazendo item e quantidade, e (b) a data da última entrada por item, sem
estorno e sem estornada (D-10). A soma é da função pura, nunca do SQL. Devolve o `SaldoDoItem` com
`gastouMilesimos` e `ultimaEntradaEm`.

**A aba (D-13, D-19, D-20).** Conforme o protótipo: três números tocáveis (`aria-pressed`, testids
`esmaltes-numero-todos|acabando|sem-estoque`); busca de 16 px e 44 px com o texto do protótipo; chips "Todos" + tipos que
existem; Amostras/Lista; grupos com título e contagem. `CartaoEsmalte` traz as duas formas: **Amostras** — duas colunas no
celular, círculo com o selo da situação por cima, nome + código ("sem código" quando falta), barra (D-11, escondida do
leitor de tela), Tem, Mínimo, Gastou em 90 dias; **Lista** — miniatura, nome, código, "tem X · mín. Y · gastou Z em 90
dias" e o selo, que aparece também no celular (o briefing pede; o protótipo o esconde). O selo sempre tem texto, nunca
só cor. Os números saem por `formatarMilesimos` com a unidade do cadastro. Nome de 120 letras quebra. Tocar na foto ou
no nome abre o detalhe; sem foto, tocar no círculo escolhe a foto. `EsqueletoEsmaltes` em `esqueleto-abas.tsx` vira o
fallback do `Suspense`.

**Detalhe (D-14, D-17, D-18).** `FolhaEsmalte` com a casca `Folha`, aberta pelo id do item (a lista nova depois do refresh a
atualiza; se o item sumir, ela fecha). Blocos: a foto, que amplia; "Adicionar foto" ou "Trocar foto" e "Tirar foto"; **No
estoque** (Tem agora, Mínimo, Situação, Custo médio por `textoDoCustoMedio`); **Uso** (Gastou em 90 dias; "Dá para mais ou
menos" só quando D-09 permite; Última entrada em data de Brasília); rodapé Registrar movimentação, Editar, Fechar. O
provedor ganha `abrirEdicaoDoMaterial(itemId)`, que lê por `carregarFolhaDoMaterial` e chama a `abrirEdicao` que já
existe; enquanto lê, "Editar" fica ocupado, e a falha vira a frase de erro da folha. Registrar usa `abrirFolha` em
Saída. A folha do esmalte fecha antes de a outra abrir.

`FotoAmpliada`: diálogo sobre a folha, fundo escuro, foto inteira, nome e código, fechar de 48 px com `aria-label`; Esc e
o toque fora fecham só ele. `ConfirmarTirarFoto`: AlertDialog no molde do das indicações; o texto diz que a foto é
apagada e que o material, o saldo e o histórico ficam. A ação `tirarFotoDoMaterial(entrada)` em `acoes-foto.ts`:
`exigirUsuario()` primeiro, Zod do itemId, trava a linha, anula a coluna, apaga o arquivo depois do commit; sem foto
guardada responde ok (tocar duas vezes não é erro). Tirar é aceito em qualquer categoria. Toasts "Foto trocada." e "Foto
tirada.".
  </action>
  <verify>
    <automated>eval "$(fnm env --shell bash)" && npx vitest run tests/unit/estoque-esmaltes.test.ts tests/unit/estoque-historico.test.ts tests/unit/estoque-saldo.test.ts tests/unit/estoque-textos.test.ts && npx tsc --noEmit && npm run lint && npm run verificar-acoes && npm test</automated>
  </verify>
  <done>
A aba mostra grupos, números, busca, chips, Amostras/Lista e o consumo de 90 dias; o detalhe troca, tira e amplia a
foto e leva a registrar e editar; toda regra de número está testada fora do React. Commit: `feat(estoque): mostruário dos
esmaltes com filtros, consumo de 90 dias e detalhe`.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: "Foto (opcional)" em novo e editar material, documentação do backup e da limpeza, e a demonstração</name>
  <files>lib/estoque/esquemas.ts, lib/estoque/acoes.ts, lib/estoque/consultas.ts, lib/estoque/textos.ts, components/amassa/estoque/campo-foto-do-material.tsx, components/amassa/estoque/folha-novo-material.tsx, components/amassa/estoque/folha-editar-material.tsx, components/amassa/estoque/provedor-estoque.tsx, tests/unit/estoque-esquemas.test.ts, tests/unit/estoque-foto-do-material.test.ts, scripts/backup.sh, scripts/restaurar.sh, db/limpeza/limpeza-geral.sql, docs/operacao/24-limpeza-geral.md, scripts/semear-demo.ts</files>
  <behavior>
    - `lerEntradaDoMaterial(objeto)` → os campos intocados e foto "manter" (o caminho de hoje).
    - `lerEntradaDoMaterial(FormData)` → os mesmos campos em texto, sem `foto` nem `arquivo` misturados, mais a ação e o
      arquivo; ação desconhecida → recusa; "trocar" sem arquivo → recusa com `campo: "foto"`.
    - `campoDoMaterial(["foto"], …)` → "foto".
    - Os testes que já existem de `esquemaNovoMaterial` e `esquemaSalvarMaterial` passam sem alteração.
  </behavior>
  <action>
**Transporte (D-15).** `criarMaterial` e `salvarMaterial` continuam com UM argumento, que passa a ser o objeto de hoje ou um
`FormData` com os mesmos campos em texto mais `foto` ("manter", "trocar" ou "tirar") e `arquivo` — um único `FormData` é o
transporte que as outras ações com foto do repositório já usam. A leitura mora em `lerEntradaDoMaterial`, em
`esquemas.ts`. A folha só manda `FormData` quando a foto mudou. Acrescente `"foto"` a `CampoDoMaterial` e ao mapa de
caminhos.

**`criarMaterial`.** Mantenha a ordem e as frases de hoje. Com "trocar": depois de categoria e código conferidos, recuse com
`campo: "foto"` se a chave não for `esmalte`; prepare a foto (a recusa volta com `campo: "foto"`, sem inserir); grave o
arquivo; insira com `fotoArquivo`; em qualquer falha do insert, inclusive o 23505 do código, apague o arquivo. "tirar" num
material novo equivale a "manter". O retorno e as revalidações não mudam, e a folha continua abrindo a Entrada depois.

**`salvarMaterial`.** Com "manter", o update de hoje, sem outra mudança. Com "trocar" ou "tirar": prepare a foto antes; numa
transação, trave o item, confira a categoria (só para "trocar"), grave o arquivo e atualize mínimo, observações, código e
foto num update só; na falha apague o arquivo novo; depois do commit apague o antigo. Item inexistente e código repetido
mantêm as frases de hoje.

**O campo.** `CampoFotoDoMaterial`: título "Foto (opcional)", círculo de 72 px (prévia local, foto guardada ou "sem foto"),
rótulo-botão "Adicionar foto" ou "Trocar foto" de 44 px, e a dica do protótipo ("Aparece na aba Esmaltes. Dá para pôr ou
trocar depois."). Em Editar com foto guardada, "Tirar foto" marca a remoção, mostra "A foto sai quando você salvar." e
oferece "Desfazer". Reduz no navegador, libera o endereço da prévia ao trocar e ao desmontar, e bloqueia o salvar
enquanto prepara. O erro aparece embaixo do campo, com o foco nele.

**As folhas.** O campo é o ÚLTIMO do corpo e só existe com a categoria Esmalte: em Novo, pela categoria escolhida
(`listarCategoriasDeCompraAtivas` passa a devolver `categoriaDeMaterial`); em Editar, por `resumo.categoriaDeMaterial`. Em
Novo, trocar para outra categoria esconde o campo e a foto **não é enviada**; voltar para Esmalte devolve a prévia.
Nenhum outro campo muda de lugar, rótulo ou regra.

**Backup e limpeza (D-04, D-06).** Só texto: cite `esmaltes/` nos comentários de `scripts/backup.sh` (linhas 51–52),
`scripts/restaurar.sh` (linhas 29–30) e no cabeçalho de `limpeza-geral.sql` (as fotos saem no passo B17, como os
materiais saem no SQL); no Roteiro 24, os passos B17 e B19 ganham uma frase datada dizendo que as fotos dos esmaltes
saem junto com os materiais. Nenhum comando desses arquivos muda.

**Demonstração (D-22).** Em `scripts/semear-demo.ts`: foto sintética para nove esmaltes (R25, R10, B07, B06, B13, B30, B75,
A08, A25), com nome determinístico por chave própria e imagem do sharp — a plaquinha redonda na cor do esmalte,
reaproveitando `COR_DO_ESMALTE` e acrescentando cor para os dois reagentes; R64, R28, R40, B32 e T00 ficam sem. O item
grava `foto_arquivo` dentro da transação; os arquivos vão ao disco depois do commit, e os antigos que não voltaram saem,
no molde de `gravarFotosNoDisco`. Leia os arquivos antigos ANTES da limpeza. O resumo ganha a linha "Esmaltes — com foto /
sem foto". Cite a aba no comentário do topo do script.
  </action>
  <verify>
    <automated>eval "$(fnm env --shell bash)" && npx vitest run tests/unit/estoque-esquemas.test.ts tests/unit/estoque-foto-do-material.test.ts tests/unit/estoque-categoria-de-material.test.ts && npx tsc --noEmit && npm run lint && npm run verificar-acoes && npm test && bash -n scripts/backup.sh && bash -n scripts/restaurar.sh && git diff --stat -- scripts/backup.sh scripts/restaurar.sh</automated>
  </verify>
  <done>
As duas folhas têm o campo só com a categoria Esmalte; foto recusada não grava nada; sem mexer na foto o envio é o de
hoje; backup, restauração e limpeza citam a subpasta; a demo tem esmaltes com e sem foto. Commits: `feat(estoque): foto
opcional em novo e editar material` e `chore(quick-261221-mri): fotos sintéticas dos esmaltes na demonstração local`.
  </done>
</task>

<task type="auto">
  <name>Task 4: E2E da aba, documentos de estado e `npm run verificar`</name>
  <files>tests/e2e/estoque-esmaltes.spec.ts, tests/e2e/estoque-abas.spec.ts, tests/e2e/estoque-saude.spec.ts, tests/e2e/acessibilidade.spec.ts, tests/e2e/apoio/semear-estoque.ts, .planning/STATE.md, .planning/PROXIMA-SESSAO.md, .planning/quick/261221-mri-estoque-aba-esmaltes-com-foto-opcional-p/261221-mri-SUMMARY.md</files>
  <action>
**Regras dos e2e.** O banco é compartilhado e a suíte é paralela: cada teste semeia os seus itens com sufixo e código
aleatórios, acha o cartão pelo próprio id ou código e **nunca** afirma número total, contagem de grupo ou "só existem
estes". Nome de até 120 letras, código de 1 a 6 em A–Z e 0–9, nota de 1 a 160. O único teste de condição global leva
`@vazio-global`. "Hoje" vem de `hojeNoAtelie()`. Imagens geradas em memória.

**`estoque-esmaltes.spec.ts`**, no mesmo `describe("estoque esmaltes")` do traçador:

1. `@vazio-global`: sem esmalte nenhum, a aba mostra "Nenhum esmalte cadastrado ainda" e "+ Novo material".
2. Quem entra: o ativo da categoria Esmalte aparece na unidade do cadastro (g); um material de Insumo e um esmalte
   desativado, não.
3. Grupos: dois códigos B do teste aparecem no grupo Brilhantes, um antes do outro, na ordem do código; o sem código
   aparece em "Sem código".
4. Números e filtros: "Acabando" mostra o acabando do teste e esconde o ok do teste; "Sem estoque", o zerado; a busca acha
   por código e por nome sem acento; o chip de tipo se soma; "Limpar filtros" volta; Lista mostra "tem … · mín. … · gastou
   … em 90 dias" e o selo; sem mínimo, "sem mínimo" e nenhuma barra.
5. Consumo: com linhas inseridas direto no livro — saída manual de hoje, saída de 100 dias atrás e um ajuste para baixo —
   só a de hoje entra em "Gastou em 90 dias", e o detalhe mostra os dias de D-09; um esmalte sem saída mostra "—" e
   nenhuma linha de dias.
6. Trocar e tirar pelo detalhe: trocar muda o id da foto e a URL antiga dá 404; Cancelar na confirmação mantém; confirmar
   zera a coluna, volta o "+ foto (opcional)" e o material continua com o mesmo saldo.
7. Porta: sem sessão 401; com sessão, uuid inexistente 404 e id malformado 404; `?mini=1` devolve JPEG de 480 × 480.
8. Ampliar: Esc fecha a ampliação e a folha continua; o segundo Esc fecha a folha.
9. Novo material: o campo não existe com Insumo, aparece com Esmalte e some ao trocar; com foto, o material nasce com ela
   e a folha de Entrada abre como hoje; um arquivo de texto com nome .jpg mostra o erro no campo e não cria o material.
10. Editar pelo detalhe: mudar só o mínimo mantém a foto; "Tirar foto" + "Desfazer" + salvar mantém; "Tirar foto" +
    salvar zera.
11. Categoria trocada no banco para Insumo: sai da aba, a coluna fica; de volta a Esmalte, a foto reaparece (D-16).
12. "Registrar movimentação" do detalhe abre a folha em Saída com o esmalte.
13. A 320 px, com nome de 120 letras, em Amostras, em Lista e no detalhe: a página não rola na horizontal; as quatro abas
    visíveis; abas, números, chips e botões com pelo menos 44 px de altura.

**Specs existentes.** `estoque-abas.spec.ts` teste (g): a lista passa a `["Saldos", "Histórico", "Para onde foi",
"Esmaltes"]`, com a quarta aba no `aria-selected`. `estoque-saude.spec.ts`: `/api/health/esmaltes` responde 200 com
o corpo exato, sem sessão. `acessibilidade.spec.ts`: `"/gestao/estoque?aba=esmaltes"` em `ROTAS_DA_FASE`, depois de
`/gestao/estoque`.

**Estado (à mão; histórico preservado com "até X dizia…").** `STATE.md`: topo do frontmatter e a linha 261221-mri na tabela
de Quick Tasks. `PROXIMA-SESSAO.md`: bloco novo no topo. Escreva "feito no `main` local, ainda não publicado no momento
deste commit; publicar está autorizado pelo Theo em 21/12 ('executar e subir')", com a evidência medida (saída do
`npm run verificar`; `git log origin/main..main`). Não afirme e2e verde, 0042 aplicada nem publicação: isso é do
orquestrador, que depois atualiza ROADMAP, `ESTADO-ATUAL.md`, `Claude outputs/RETOMAR-AQUI.md` e o item 17 da FILA. O
SUMMARY lista D-01 a D-22 como "decididas sem o Theo", os textos escritos sem ele e os comandos rodados de fato.

Rode `npm run verificar` inteiro e corrija até sair 0.
  </action>
  <verify>
    <automated>eval "$(fnm env --shell bash)" && npm run verificar && npx playwright test --list --grep "estoque esmaltes" && git status --short</automated>
    E2E do orquestrador (o executor não roda): `npm run test:e2e -- --grep "estoque|acessibilidade"`.
  </verify>
  <done>
`npm run verificar` sai 0; o Playwright lista os testes novos em desktop e celular; estado e SUMMARY atualizados sem
afirmar o que não foi medido. Commits: `test(estoque): e2e da aba Esmaltes` e `docs(261221-mri): SUMMARY dos esmaltes e
estado`.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| celular → Server Action | arquivo e campos do usuário entram no servidor |
| navegador → rota da foto | o id vem da URL; o byte sai do disco |
| app → disco e banco | dois armazenamentos que precisam concordar |
| internet → `/api/health/esmaltes` | rota pública, sem sessão |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-mri-01 | I | `app/gestao/api/estoque/fotos/[id]` | high | mitigate | `exigirUsuario()` antes de qualquer consulta; 401 com corpo fixo; e2e 7 e traçador |
| T-mri-02 | T | caminho do arquivo | high | mitigate | nome gerado pelo servidor, `NOME_DE_ARQUIVO_VALIDO`, check do banco; a URL só leva um uuid que acha a linha |
| T-mri-03 | E | ações de foto e de material | high | mitigate | `exigirUsuario()` na primeira linha de cada uma, cobrado por `verificar-acoes`; Zod no servidor |
| T-mri-04 | T | arquivo que não é imagem | medium | mitigate | tipo real pelos bytes e recodificação em JPEG; `nosniff` na resposta |
| T-mri-05 | I | GPS e metadado da foto | medium | mitigate | `tratarFotoDeOrcamento` remove tudo; teste com a foto com GPS |
| T-mri-06 | D | foto gigante ou muitas | medium | mitigate | redução no navegador, teto de 15 MB e o `bodySizeLimit` que já existe; mini de 480 px e cache privado na grade |
| T-mri-07 | T | arquivo e linha divergirem | medium | mitigate | arquivo novo apagado se a gravação falhar; antigo apagado só depois do commit; linha travada; e2e 6, 9 e 10 |
| T-mri-08 | T | queda do processo entre gravar o arquivo e a linha | low | accept | sobra um arquivo sem linha, invisível e pequeno; igual a orçamentos, portfólio e indicações |
| T-mri-09 | I | corpo da rota de saúde | low | mitigate | só `status` e motivo fixo; e2e de saúde |
| T-mri-10 | I | fotos reais do Theo no repositório público | high | mitigate | demo e testes só com imagem gerada; a pasta dele não é lida nem copiada |
| T-mri-11 | R | trocar ou tirar foto sem autoria registrada | low | accept | dois ou três gestores; a foto não é dado financeiro |

Nenhum pacote novo é instalado: não há portão de legitimidade de pacote nesta entrega.
</threat_model>

<verification>
Executor: os `automated` das quatro tarefas e `npm run verificar` exit 0 (inclui `test:migracoes`).

Orquestrador, depois da Task 4:

1. Aplicar a 0042 no banco local e, se quiser ver na tela, semear a demonstração.
2. `npm run test:e2e -- --grep "estoque|acessibilidade"` — conferido em 21/12/2026 com `playwright test --list`: 331 testes
   antes dos novos, nenhum `@parametro-global`. Só a aba: `--grep "estoque esmaltes"`.
3. Publicar conforme o §6.7 do briefing; de fora: `/gestao` 307 e `/api/health/esmaltes` 200.
</verification>

<success_criteria>
- Os itens 1 a 6 do §6 do briefing verdadeiros no local.
- Criar e editar material sem foto idênticos a hoje: `estoque-material.spec.ts` verde sem alteração.
- Nenhum item do §5 do briefing construído; nenhuma foto real no repositório.
- A 0042 classificada automática pelo detector; `TABELAS_ESPERADAS` e as contas da limpeza geral sem mudança.
</success_criteria>

<source_audit>

| Fonte | Item | Onde |
|---|---|---|
| Briefing §1 | quarta aba, quem entra, unidade do cadastro | T1, T2 (D-07) |
| Briefing §2 | números, busca, chips, Amostras/Lista, grupos, cartão, sem foto, lista, estados | T1, T2 (D-11, D-12, D-13, D-20) |
| Briefing §3 | foto grande que amplia, trocar, tirar; No estoque; Uso; botões | T2 (D-08, D-09, D-10, D-14, D-17, D-18) |
| Briefing §4 | uma foto; campo só com Esmalte; redução; subpasta no backup; migração aditiva | T1, T3 (D-01, D-02, D-04, D-15) |
| Briefing §4 | "enviar várias" (opcional) | fora, com motivo (D-21) |
| Briefing §5 | o que não entra | nada planejado (D-21) |
| Briefing §6.1–6.6 | o que tem que ser verdade | T1–T4 |
| Briefing §6.7 | publicar, medir de fora, documentos fora do git | orquestrador, depois da T4 |
| Tarefa | saúde, detector, limpeza geral, backup e restauração | T1 (D-03), T3 (D-06) |
| Tarefa | sem mínimo; categoria mudada; sem órfão nem material pela metade | T2 (D-11), T3 (D-15, D-16) |
| Tarefa | quatro abas a 320 px, 44 px, aba inválida em Saldos | T1, T4 (D-19) |
| Tarefa | demonstração sintética | T3 (D-22) |

</source_audit>

<output>
Criar `.planning/quick/261221-mri-estoque-aba-esmaltes-com-foto-opcional-p/261221-mri-SUMMARY.md` ao terminar.
</output>
