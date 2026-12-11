---
phase: quick-261211-guo
plan: 01
type: execute
wave: 1
depends_on: []
quick: 261211-guo
requires: [0037_fichas-de-evento, quick 261211-fa2]
files_modified:
  - db/schema.ts
  - db/migrations/0038_eventos-pela-ficha.sql
  - db/migrations/meta/0038_snapshot.json
  - db/migrations/meta/_journal.json
  - app/api/health/eventos-ficha/route.ts
  - scripts/testar-migracoes.mjs
  - db/limpeza/limpeza-geral.sql
  - tests/unit/migracoes-pendentes.test.ts
  - tests/unit/conferir-migracoes-da-imagem.test.ts
  - tests/unit/arvore-de-rotas.test.ts
  - lib/agenda/tipos.ts
  - lib/agenda/ficha-evento.ts
  - lib/agenda/evento-pela-ficha.ts
  - tests/unit/agenda-evento-pela-ficha.test.ts
  - lib/agenda/esquemas.ts
  - tests/unit/agenda-esquemas.test.ts
  - lib/agenda/textos.ts
  - lib/agenda/textos-fichas.ts
  - lib/agenda/semana.ts
  - tests/unit/agenda-semana.test.ts
  - lib/agenda/acoes-datas.ts
  - lib/agenda/acoes-contratados.ts
  - lib/agenda/acoes.ts
  - lib/agenda/gravacao.ts
  - lib/agenda/consultas-semana.ts
  - lib/agenda/consultas-inicio.ts
  - lib/financeiro/gravacao.ts
  - lib/financeiro/consultas.ts
  - components/amassa/agenda/folha-lancar.tsx
  - components/amassa/agenda/campos-ficha-da-aula.tsx
  - components/amassa/agenda/campos-contratado.tsx
  - components/amassa/agenda/folha-evento.tsx
  - components/amassa/agenda/detalhe-contratado.tsx
  - components/amassa/agenda/confirmar-cancelar-data.tsx
  - components/amassa/agenda/cartao-evento.tsx
  - components/amassa/agenda/grade-do-mes.tsx
  - components/amassa/inicio/bloco-agenda-de-hoje.tsx
  - app/gestao/(app)/agenda/page.tsx
  - tests/e2e/eventos-pela-ficha.spec.ts
  - tests/e2e/apoio/semear-fichas.ts
  - scripts/semear-demo.ts
  - .planning/STATE.md
  - .planning/PROXIMA-SESSAO.md
  - .planning/ideias/eventos-fichas-e-portfolio.md
autonomous: true
requirements: [IDEIA-FICHAS-ENTREGA-2]

estimate:
  tokens: 160000
  raw_tokens: 320000
  tasks: 3
  confidence: high

must_haves:
  truths:
    - "Na folha \"Lançar na agenda\", aula avulsa tem \"Usar uma ficha\" (fichas ativas de aula avulsa ou oficina com preço por pessoa); escolher preenche título, vagas e preço, todos editáveis, e o campo \"Tema\" é opcional (D-01, D-02)"
    - "A aula lançada pela ficha guarda ficha_evento_id, a cópia do dia (copia_da_ficha, calculada no servidor) e o tema; inscrições e vendas seguem exatamente como hoje (D-03)"
    - "Existe o tipo \"Evento contratado\" na folha: cliente (escolher ou cadastrar), convidados, no ateliê ou no local do cliente (+ endereço), data e horário, ficha opcional (aniversário ou evento contratado), tema, valor sugerido pela ficha para N pessoas e editável (D-04, D-05)"
    - "Lançar o evento contratado cria NA MESMA transação a venda do Financeiro (gravarVenda) com as parcelas EM ABERTO: de uma vez = 1 parcela vencendo na véspera; parcelado = N parcelas espaçadas de hoje até a véspera — regra pura testada (D-06, D-07)"
    - "O evento contratado aparece na semana, no mês e na Agenda de hoje do Início, e NUNCA no calendário do site (/previa) — check do banco + filtro da consulta pública + e2e (D-08)"
    - "A folha do evento mostra ficha e tema; no contratado também cliente, convidados, local, valor e as parcelas com a situação, com link para a venda no Financeiro (D-09)"
    - "Cancelar o evento contratado pede confirmação que diz que a venda NÃO é cancelada e onde cancelá-la; a venda nunca é tocada pela Agenda (D-10)"
    - "A 0038 é só aditiva: o detector a classifica automática, o test:migracoes aplica do zero numa transação sem erro de enum e /api/health/eventos-ficha devolve 200"
  artifacts:
    - path: "db/migrations/0038_eventos-pela-ficha.sql"
      provides: "valor contratado em tipo_evento, enum local_evento, colunas novas de eventos e os checks"
    - path: "app/api/health/eventos-ficha/route.ts"
      provides: "rota de saúde que prova a 0038"
    - path: "lib/agenda/evento-pela-ficha.ts"
      provides: "regra pura: fichas elegíveis, valor sugerido, cópia da ficha, parcelas até a véspera"
    - path: "lib/agenda/acoes-contratados.ts"
      provides: "Server Action lancarContratado — exigirUsuario() na 1ª linha, venda + evento numa transação"
    - path: "components/amassa/agenda/campos-contratado.tsx"
      provides: "os campos do evento contratado na folha Lançar"
    - path: "components/amassa/agenda/detalhe-contratado.tsx"
      provides: "cliente, convidados, local, valor e parcelas na folha do evento"
    - path: "tests/e2e/eventos-pela-ficha.spec.ts"
      provides: "e2e: aula pela ficha com tema, contratado parcelado no Financeiro, fora do site"
  key_links:
    - from: "lib/agenda/acoes-contratados.ts"
      to: "lib/financeiro/gravacao.ts"
      via: "gravarVenda(tx, pedido com linha livre na categoria do item do sistema inscricao_oficina, parcelas de planejarCobrancaDoContratado, pago false), depois o insert do evento com documento_id"
    - from: "lib/agenda/acoes-datas.ts (lancarAvulsa) e acoes-contratados.ts"
      to: "lib/agenda/evento-pela-ficha.ts"
      via: "copiaDaFicha(ficha de obterFichaEvento, estados do Estoque, taxa do cartão, hoje, pessoas, receita do evento) — nunca vinda do navegador"
    - from: "lib/financeiro/gravacao.ts (lancarCorrecaoNaTransacao) e lib/financeiro/consultas.ts (origensDaAgendaEDasQueimas)"
      to: "eventos.documento_id"
      via: "a venda do contratado conta como origem Agenda: o Corrigir do Financeiro a recusa como recusa a de inscrição"
    - from: "components/amassa/agenda/campos-contratado.tsx"
      to: "lib/agenda/evento-pela-ficha.ts"
      via: "a prévia das parcelas e o valor sugerido usam as MESMAS funções puras que o servidor"
    - from: "lib/agenda/publico/consultas.ts"
      to: "eventos"
      via: "publico = true e tipo in (turma, avulsa) — o contratado fica de fora duas vezes, e o check eventos_contratado_completo impede publico"
---

# Quick 261211-guo: Eventos lançados pela ficha na Agenda — entrega 2 de 4

<objective>
Entregar o **"Lançar pela ficha"**: a aula avulsa/oficina pode nascer de uma ficha (título, vagas e preço
preenchidos, tema opcional, cópia do dia congelada no evento) e existe o **Evento contratado** (aniversário,
empresa): cliente, convidados, no ateliê ou no local do cliente, valor pela ficha para N pessoas, venda do
Financeiro com parcelas em aberto até a véspera, sempre na Agenda e nunca no site. Nada de "Aconteceu: dar
baixa" (entrega 3) nem portfólio (entrega 4).

Purpose: o Theo vende o aniversário e a aula pelo preço que decidiu na ficha, e a cópia do dia deixa a
entrega 3 comparar previsto × realizado sem depender do custo médio de amanhã.

Output: migração 0038 aditiva, regra pura testada, `lancarAvulsa` com ficha e tema, `lancarContratado`,
campos novos na folha Lançar, folha do evento, guarda do Corrigir no Financeiro, demo local, e2e.
Trabalho no `main` local, commits atômicos por tarefa, **sem push, sem tocar produção**.
</objective>

<execution_context>
@C:/Users/apont/amassa/.claude/gsd-core/workflows/execute-plan.md
@C:/Users/apont/amassa/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.claude/CLAUDE.md
@.planning/STATE.md
@.planning/ideias/eventos-fichas-e-portfolio.md
@.planning/quick/261211-fa2-fichas-de-evento-na-agenda-entrega-1/261211-fa2-SUMMARY.md

Código a reler (só a parte indicada; um Read por arquivo, Grep para achar a faixa):
- `db/schema.ts`: `clientes` (~1891), `eventos` (~1994, os checks), `inscricoes` (~2054), `documentos` (~801), `parcelas` (~895), `fichasEvento` (~2306)
- `db/migrations/0033_esmaltacao.sql` (cabeçalho: ADD VALUE na transação do migrador) e `db/migrations/0026_agenda.sql` (~1-60: comparar o valor novo COMO TEXTO, `destino::text = 'uso_livre'`)
- `app/api/health/fichas-evento/route.ts` (molde da rota de saúde)
- `scripts/testar-migracoes.mjs`: `TABELAS_ESPERADAS` (~29), a conferência das fichas (`conferirFichasEvento`), o detector (~7734-7900: listas de pendentes e os casos (c6)/(d))
- `scripts/migracoes-pendentes.mjs` (`motivosDoComando`, ~164-215) e `tests/unit/migracoes-pendentes.test.ts` (~240)
- `lib/agenda/acoes-datas.ts` (`lancarAvulsa` ~210, `conferirDiaParaLancar` ~300, `cancelarData` ~333), `lib/agenda/acoes-cobranca.ts` (`receberAgora` e `lancarMensalidadesEmLote`: o molde de venda pela Agenda com `gravarVenda` + `conferirParcelas`), `lib/agenda/acoes.ts` (o índice que reexporta valores das ações)
- `lib/agenda/gravacao.ts` (`travarEvento` ~134, `PerdasAoCancelar`/`contarPerdasAoCancelar`/`temPerdas` ~191-223, `travarCliente`, `RecusaDaAgenda`)
- `lib/agenda/consultas-semana.ts` (`EventoDaSemana` ~50, `EventoCarregado` ~212, `obterEvento` ~242, `lerDiaParaLancar` ~371, `lerMes` ~397), `lib/agenda/consultas-inicio.ts` (`LinhaDeHoje` ~28, `agendaDeHoje`), `lib/agenda/espaco.ts` (`pessoasAgoraNoEspaco`)
- `lib/agenda/consultas-uso-livre.ts` (`obterItensDoSistema` ~122) e `lib/agenda/consultas-receber.ts` (`itensDoSistemaParaVenda` ~120)
- `lib/financeiro/gravacao.ts` (`gravarVenda` ~112, `lancarCorrecaoNaTransacao` ~512-600), `lib/financeiro/consultas.ts` (`origensDaAgendaEDasQueimas` ~547), `lib/financeiro/parcelas.ts` (`gerarPlano` — a regra de divisão; `conferirParcelas` ~179)
- `lib/agenda/ficha-evento.ts` (`receitaCentavos`, `resultadoComPessoas`, `custoDaLinhaPorPessoa`, `paraFichaDeConta`), `lib/agenda/consultas-fichas.ts` (`FichaEvento`, `obterFichaEvento`, `listarFichasEvento`)
- `lib/agenda/publico/consultas.ts` (~40-70, os filtros) e `tests/unit/site-isolamento.test.ts` (a cerca)
- `components/amassa/agenda/folha-lancar.tsx` (pílulas ~77-120 e ~585-640, `gravar` ~354), `campos-uso-livre.tsx` + `seletor-pessoa.tsx` (o seletor com "Cadastrar “…”"), `folha-evento.tsx`, `confirmar-cancelar-data.tsx`, `cartao-evento.tsx`, `grade-do-mes.tsx`
- `app/gestao/(app)/agenda/page.tsx` (`FolhaLancarCarregada` ~407, `FichasCarregadas` ~266: saldos + taxa)
- `lib/producao/calendario.ts` (`somarDias`, `diasEntre` — puros, já usados por `lib/agenda/semana.ts`)
- `tests/e2e/fichas-evento.spec.ts` (login, nomes únicos), `tests/e2e/apoio/semear-fichas.ts`, `tests/e2e/agenda-no-site.spec.ts`, `tests/e2e/agenda-lancamento.spec.ts`
- `scripts/semear-demo.ts` (`criarFichasDeEvento` ~2430, venda inserida ~240-260, eventos ~2046, sequência ~2622)
</context>

## Decisões que este plano implementa

Do Theo (chat de 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md` e o pedido desta quick):

- **D-01** Na folha "Lançar na agenda", aula avulsa/oficina ganha "Usar uma ficha" (fichas ATIVAS de aula avulsa ou oficina) que preenche título (nome da ficha, editável), vagas e preço por pessoa.
- **D-02** Campo novo "Tema", opcional (ex.: "Inverno na janela"), na aula pela ficha e no evento contratado.
- **D-03** O evento guarda a ficha usada, a cópia da ficha como calculada naquele dia (modelo de preço, linhas de material com o custo unitário do momento, outros custos, taxa estimada — o que a entrega 3 precisa para previsto × realizado) e o tema. Inscrições e vendas da aula seguem exatamente como hoje.
- **D-04** "Evento contratado" cobre aniversário e empresa (fichas dos tipos aniversário e evento contratado). Usar o termo "Evento contratado", nunca "evento fechado" (a Agenda já tem "dia fechado").
- **D-05** O contratado tem cliente (do cadastro, ou cadastrado na hora), número de convidados, local "no ateliê" | "no local do cliente" (+ endereço opcional), data/início/fim, ficha (opcional), tema e valor total calculado pela ficha para N pessoas, editável.
- **D-06** Cobrança integral ou parcelada; a última parcela vence no máximo na véspera do evento. Padrão: 1 parcela na véspera; parcelado = N parcelas espaçadas igualmente terminando na véspera. Validado em módulo puro com testes.
- **D-07** A venda nasce pela máquina de venda do Financeiro (venda com parcelas a receber), na categoria "Aulas e oficinas".
- **D-08** Todo evento aparece na Agenda (semana e mês) como compromisso; o contratado nunca aparece no calendário do site. A cerca `tests/unit/site-isolamento.test.ts` continua verde.
- **D-09** A folha do evento mostra a ficha usada e o tema; no contratado, também cliente, convidados, local, valor e a situação das parcelas (link para o Financeiro).
- **D-10** Cancelar segue as regras de cancelamento que já existem; o que acontece com a venda nunca é silencioso.
- **D-11** Comida e bebida do aniversário NÃO entram na ficha (saem pela venda da cafeteria). Nada nesta quick soma comida/bebida.

Fora do escopo (NÃO implementar): "Aconteceu: dar baixa" — baixa de material, contas a pagar, custo avulso,
previsto × realizado na tela, Números por tipo de evento (entrega 3); fotos de processo e portfólio (entrega 4).

## Decisões de desenho deste plano (onde o pedido deixou espaço — lidas do código)

- **DP-01 Valor novo no enum, não coluna.** `tipo_evento` ganha `contratado` (`ALTER TYPE … ADD VALUE`, aditivo — o detector não tem regra para ele; precedentes 0026 e 0033). Com o tipo próprio, o TypeScript aponta cada lugar que decide pelo tipo, e nenhum caminho da aula avulsa (inscrições, "colocar alguém", vagas, A receber, site) enxerga o contratado por acidente. Uma coluna dentro de `avulsa` espalharia `if` sem ajuda do compilador. **Regra da transação:** o migrador do Drizzle aplica todas as pendentes numa transação só, e o Postgres não deixa USAR o valor novo antes do commit. Por isso, na 0038 (e em qualquer migração futura que possa cair no mesmo lote, como o banco do e2e criado do zero), todo check que cita o valor compara COMO TEXTO (`tipo::text = 'contratado'`, molde da 0026) e nenhum comando grava linha com esse valor. O comentário do schema e o cabeçalho da 0038 dizem isso.
- **DP-02 Colunas novas (nomes em português, regra do CLAUDE.md):** `ficha_evento_id` (FK `fichas_evento`, sem `on delete`: apagar ficha usada dá 23503, que `apagarFichaEvento` já traduz para "arquive em vez de apagar"), `copia_da_ficha` jsonb (o pedido dizia "ficha_snapshot"; "cópia do dia" é a palavra da ideia), `tema` (1..80), `cliente_id` (FK `clientes`), `local` (enum novo `local_evento`: `atelie`, `cliente` — tipo criado na mesma transação pode ser usado nela), `endereco` (1..200, só com local `cliente`), `documento_id` (FK `documentos`, único). Índices em `cliente_id` e `ficha_evento_id`.
- **DP-03 Convidados = `vagas`; valor mora na venda.** No contratado, `vagas` guarda o número de convidados (o check `eventos_aula_com_horario` já exige vagas, início e fim fora do fechado — nada a recriar), e `preco_centavos` fica nulo: o valor é a soma das parcelas da venda ligada (o Financeiro é a fonte do dinheiro). A cópia guarda o valor sugerido pela ficha e o valor combinado.
- **DP-04 Checks da 0038:** ficha e cópia juntas; ficha e tema só em avulsa/contratado; contratado sempre com cliente, local, venda e título, nunca público, sem turma e sem `preco_centavos`; cliente, local, endereço e venda só no contratado; endereço só com local `cliente`; comprimentos de tema e endereço.
- **DP-05 Fichas elegíveis.** Aula avulsa/oficina: só fichas `aula_avulsa`/`oficina` com preço POR PESSOA — a aula cobra cada inscrição pelo preço da data, e pacote não tem preço por pessoa (a folha explica numa linha por que a ficha de pacote não aparece). O mínimo de pessoas da ficha vai na cópia, informativo (a inscrição não o cobra). Contratado: só fichas `aniversario`/`evento_contratado`, nos dois modelos; valor sugerido = `receitaCentavos(preco, convidados)` (pacote + extra por pessoa a mais, ou por pessoa × max(N, mínimo)).
- **DP-06 Parcelas** (`planejarCobrancaDoContratado`, puro): véspera = data − 1 dia. De uma vez: 1 parcela vencendo na véspera; se a véspera já passou (evento hoje ou lançado depois), vence hoje. Parcelado (2..12): a 1ª vence hoje, a última na véspera, as do meio espaçadas igualmente em dias (`hoje + round(k × intervalo ÷ (N−1))`); recusa se não cabem N datas diferentes até a véspera ou se o evento é hoje/já passou. Valores: divisão inteira com o resto na 1ª parcela, a mesma regra de `gerarPlano`. Todas EM ABERTO, forma inicial Pix (como o lote de mensalidades: "pago" só existe quando o Caixa marca "Recebi"). O navegador nunca manda datas nem valores de parcela: o servidor recalcula e passa por `conferirParcelas`.
- **DP-07 A venda.** `gravarVenda` na mesma transação do evento (venda → insert do evento com `documento_id`), data = hoje, `pessoa_nome` = nome do cliente congelado + `cliente_id`, UMA linha LIVRE ("Evento contratado — {título}, {dd/mm/aaaa}, {N} pessoas") na categoria de venda do item do sistema `inscricao_oficina` ("Aulas e oficinas", achada pela `chave_do_sistema`, nunca pelo nome). Linha livre e não o item "Inscrição em oficina", porque o nome do item mentiria num aniversário (precedente: material do uso livre como linha livre). Valor > 0 obrigatório: todo contratado tem venda.
- **DP-08 Ocupação e conflito.** Hoje a Agenda nunca recusa por sobreposição (`lancarAvulsa`, briefing §2.8) e o dia fechado só avisa (D-13). O contratado segue igual, sem bloqueio. "No ateliê" ocupa o ateliê onde a Agenda já conta ocupação: entra na contagem de lançamentos do aviso D-13 (`lerDiaParaLancar`) e nas "pessoas no espaço agora" do Início (convidados enquanto o horário cobre o agora). "No local do cliente" aparece na semana, no mês e na Agenda de hoje com o rótulo do local, mas fica fora dessas duas contagens.
- **DP-09 Cancelamento.** Mantém a regra AGE-20: cancelar a data nunca toca venda já gerada. No contratado com venda ativa, `cancelarData` SEMPRE pede confirmação (o servidor confere, não só a tela), e o diálogo diz: "A venda nº {n} continua ativa no Financeiro, com {k} parcela(s) em aberto ({valor}). Cancelar o evento não cancela a venda — se o cliente não vai pagar, cancele a venda no Financeiro.", com o link "Abrir a venda nº {n}". "Desfazer cancelamento" funciona como hoje. Venda já cancelada no Financeiro: a folha mostra "A venda nº {n} foi cancelada no Financeiro".
- **DP-10 Corrigir no Financeiro.** A venda do contratado é origem Agenda: `lancarCorrecaoNaTransacao` e `origensDaAgendaEDasQueimas` passam a olhar `eventos.documento_id`, senão o Corrigir criaria outra venda e o evento ficaria apontando para a cancelada.
- **DP-11 Sem edição do contratado** (a avulsa também não tem): errou, cancela e lança de novo. A venda se cancela no Financeiro.
- **DP-12 Fichas na folha Lançar:** `FolhaLancarCarregada` lê as fichas ativas e as passa já resumidas (id, nome, tipo, vagas, modelo de preço). Erro ao ler: a folha funciona sem ficha e diz "Não deu para carregar as fichas agora — lance sem ficha ou tente de novo". Nenhuma ficha elegível: "Nenhuma ficha de aula ou oficina ativa — crie na aba Fichas" (link para `?aba=fichas`).

Toda chamada de shell começa por:
`eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0`
Nunca `npx prettier --write`. Sem python (scripts em node). Se o `tsc` acusar TS2307 em `.next/types`,
apague `.next/types` e rode de novo. Postgres de desenvolvimento: `docker compose --env-file .env.local -f docker/compose.yml -f docker/compose.dev.yml up -d postgres`.

<tasks>

<task type="tracer" tdd="true">
  <name>Tarefa 1 (traçadora): banco 0038, regra pura e a aula lançada pela ficha de ponta a ponta</name>
  <files>db/schema.ts, db/migrations/0038_eventos-pela-ficha.sql, db/migrations/meta/0038_snapshot.json, db/migrations/meta/_journal.json, app/api/health/eventos-ficha/route.ts, scripts/testar-migracoes.mjs, db/limpeza/limpeza-geral.sql, tests/unit/migracoes-pendentes.test.ts, tests/unit/conferir-migracoes-da-imagem.test.ts, tests/unit/arvore-de-rotas.test.ts, lib/agenda/tipos.ts, lib/agenda/ficha-evento.ts, lib/agenda/evento-pela-ficha.ts, tests/unit/agenda-evento-pela-ficha.test.ts, lib/agenda/esquemas.ts, tests/unit/agenda-esquemas.test.ts, lib/agenda/textos.ts, lib/agenda/textos-fichas.ts, lib/agenda/semana.ts, tests/unit/agenda-semana.test.ts, lib/agenda/acoes-datas.ts, lib/agenda/consultas-semana.ts, lib/agenda/consultas-inicio.ts, components/amassa/agenda/folha-lancar.tsx, components/amassa/agenda/campos-ficha-da-aula.tsx, components/amassa/agenda/folha-evento.tsx, components/amassa/agenda/cartao-evento.tsx, components/amassa/agenda/grade-do-mes.tsx, components/amassa/inicio/bloco-agenda-de-hoje.tsx, app/gestao/(app)/agenda/page.tsx</files>
  <behavior>
    Regra pura `lib/agenda/evento-pela-ficha.ts` (sem React, sem `@/db`, sem relógio; `hoje` por argumento), testada em `tests/unit/agenda-evento-pela-ficha.test.ts`:
    - fichaServeParaAula: aula_avulsa por pessoa → true; oficina por pessoa com mínimo → true; oficina pacote → false; aniversario → false; evento_contratado → false (DP-05)
    - fichaServeParaContratado: aniversario por pessoa → true; evento_contratado pacote → true; aula_avulsa → false (DP-05)
    - valorSugeridoDoContratado: pacote R$ 800,00 até 10 + R$ 70,00 por pessoa a mais, 12 convidados → 94000; por pessoa R$ 90,00 com mínimo 8, 5 convidados → 72000; 0 convidados → 0
    - planejarCobrancaDoContratado (DP-06), hoje = 2026-12-11: evento 2026-12-21, 1 vez, R$ 1.000,00 → 1 parcela {2026-12-20, 100000}; 3 vezes → [{2026-12-11, 33334}, {2026-12-16, 33333}, {2026-12-20, 33333}]; 2 vezes → [{2026-12-11, 50000}, {2026-12-20, 50000}]; evento 2026-12-13 (véspera 12-12, 2 datas possíveis) com 3 vezes → recusa com a frase "não cabem 3 parcelas"; evento 2026-12-11 (hoje), 1 vez → vence 2026-12-11; evento 2026-12-11 com 2 vezes → recusa "só dá para cobrar de uma vez"; evento 2026-12-01 (passado), 1 vez → vence 2026-12-11; 2 centavos em 3 vezes → recusa "valor é pequeno demais"; 13 vezes → recusa; a soma das parcelas é sempre o total e a última nunca passa da véspera quando o evento é depois de amanhã
    - copiaDaFicha: material com estado de Estoque congela custoPorPessoaCentavos do momento; durável dividido pelos usos; item sem estado → semCusto true e custo 0; outros custos por evento e por pessoa copiados; previsto com pessoas e receita DO EVENTO (aula: preço da data × vagas; contratado: valor combinado), taxa do cartão sobre essa receita quando o meio é cartão, Pix/dinheiro = 0; guarda receitaDaFichaCentavos à parte; `versao: 1`; sobrevive a JSON.parse(JSON.stringify(c)) igual
    - pontosDoDia (`tests/unit/agenda-semana.test.ts`): contratado tem posição própria depois de avulsa e antes de uso_livre; cancelado não tem ponto (herdado)
    - esquemaLancarAvulsa (`tests/unit/agenda-esquemas.test.ts`): sem ficha e sem tema continua válido como hoje; fichaId uuid aceito; tema com 81 caracteres recusado com frase no campo "tema"; tema só de espaços vira nulo
  </behavior>
  <action>
    **Banco (DP-01..DP-04).** Em `db/schema.ts`: `tipoEvento` ganha `"contratado"` no FIM da lista; enum novo `localEvento` = `pgEnum("local_evento", ["atelie", "cliente"])`; em `eventos` as colunas da DP-02 (`fichaEventoId` → `fichasEvento.id` sem onDelete, `copiaDaFicha` jsonb tipado com `$type<CopiaDaFicha>()` importando SÓ o tipo do módulo puro, `tema`, `clienteId` → `clientes.id`, `local`, `endereco`, `documentoId` → `documentos.id` com `unique("eventos_documento_uk")`), índices `eventos_cliente_idx` e `eventos_ficha_idx`, e os checks da DP-04 com nomes `eventos_ficha_e_copia_juntas`, `eventos_ficha_so_em_avulsa_ou_contratado`, `eventos_tema_comprimento`, `eventos_tema_so_em_avulsa_ou_contratado`, `eventos_contratado_completo`, `eventos_dados_do_contratado_so_nele`, `eventos_endereco_so_no_cliente`, `eventos_endereco_comprimento`. Todo check que cita o valor novo usa `${tabela.tipo}::text` (DP-01). Comentário no `eventos` explicando: convidados em `vagas`, valor na venda, a regra do `::text`. `fichasEvento` é declarado depois de `eventos` no arquivo: use a referência preguiçosa `(): AnyPgColumn => fichasEvento.id` (como `documentos.clienteId`). Gere com `npm run db:generate -- --name eventos-pela-ficha` → `0038_eventos-pela-ficha.sql` + snapshot + journal; acrescente só o cabeçalho (molde 0033: o que faz, uma frase por item; "Vem depois da 0037"; a regra da transação; o que acontece se o app subir sem ela; desfazer). Confira no SQL gerado que nenhum literal do valor novo aparece fora de comparação `::text`.

    **Saúde e prova da migração.** `app/api/health/eventos-ficha/route.ts` no molde de `fichas-evento`: um `select` com `limit(1)` de `eventos.id`, `copiaDaFicha`, `local`, `documentoId`, `tema`; 503 com motivo fixo ("as colunas novas de eventos não estão no banco — a migração 0038 foi aplicada?"). Acrescente a rota em `tests/unit/arvore-de-rotas.test.ts`. `tests/unit/conferir-migracoes-da-imagem.test.ts`: última tag `0038_eventos-pela-ficha`. `tests/unit/migracoes-pendentes.test.ts`: caso "a 0038_eventos-pela-ficha.sql é automática" (`{ destrutiva: false, motivos: [] }`), com o comentário de que ADD VALUE / CREATE TYPE / ADD COLUMN / ADD CONSTRAINT / CREATE INDEX não apagam nada. `scripts/testar-migracoes.mjs`: (1) no detector, a 0038 em TODAS as listas de pendentes, o caso novo "parado na 0037 → só a 0038, automática" e o "(d) parado na 0038 → nenhuma", e as contagens do comentário; (2) função nova `conferirEventosPelaFicha` (molde `conferirFichasEvento`, rodando como `amassa_app` depois do commit da migração) que prova: as 7 colunas com tipo e anulável; contratado válido entra (cliente + venda criados no próprio teste); contratado sem cliente → 23514; contratado público → 23514; endereço com local `atelie` → 23514; tema em fechado → 23514; avulsa com ficha e sem cópia → 23514; dois eventos com o mesmo `documento_id` → 23505; apagar ficha usada por evento → 23503; e chame-a junto das outras conferências. Nenhuma tabela nova: `TABELAS_ESPERADAS` e as listas de `limpeza-geral.sql` não mudam (eventos, clientes, documentos e fichas_evento já estão em APAGA e o TRUNCATE é de lista); só acrescente ao histórico do cabeçalho de `limpeza-geral.sql` a linha da 0038 (só colunas). Rode `npm run db:migrate` no banco LOCAL.

    **Regra pura (D-03, D-05, D-06; DP-05, DP-06).** `lib/agenda/evento-pela-ficha.ts` com: o tipo `CopiaDaFicha` (`versao: 1`, `fichaId`, `nome`, `tipo`, `copiadaEm`, `vagasDaFicha`, `preco: ModeloDePreco`, `meio`, `taxaCartaoPontosBase`, `materiais[]` com `itemId`, `nome`, `unidade`, `quantidadeMilesimos`, `duravel`, `usos`, `custoPorPessoaCentavos`, `semCusto`, `custos[]` com `descricao`, `valorCentavos`, `base`, e `previsto` com `pessoas`, `receitaCentavos`, `receitaDaFichaCentavos`, `materialCentavos`, `outrosCentavos`, `taxaCentavos`, `sobraCentavos`, `margemPontosBase`); `fichaServeParaAula`, `fichaServeParaContratado`, `valorSugeridoDoContratado` (reusa `receitaCentavos`), `copiaDaFicha` (reusa `custoDaLinhaPorPessoa`/`paraFichaDeConta`; se precisar de receita substituída, acrescente em `ficha-evento.ts` um `resultadoComReceita(ficha, pessoas, receitaCentavos, taxa)` que divide a conta de custos com `resultadoComPessoas`, sem mudar o resultado das funções existentes — os testes de `agenda-ficha-evento.test.ts` continuam verdes), `planejarCobrancaDoContratado({ totalCentavos, dataDoEvento, hoje, vezes })` devolvendo `{ ok: true, parcelas: { numero, vencimento, valorCentavos }[] } | { ok: false, erro }`, com `somarDias`/`diasEntre` de `lib/producao/calendario.ts`. As frases (erros das parcelas, rótulos "Evento contratado", "No ateliê", "No local do cliente", "Usar uma ficha", "Tema", avisos da DP-12, a explicação do pacote da DP-05) moram em `lib/agenda/textos-fichas.ts`; o rótulo do tipo, onde a Agenda já tem os rótulos dos tipos, em `lib/agenda/textos.ts`. Escreva os testes do `<behavior>` antes e veja-os falhar.

    **O valor novo no resto da Agenda (o que o compilador exige, já com o comportamento final).** `lib/agenda/tipos.ts`: `TIPOS_DE_EVENTO` ganha `"contratado"` (o `agenda-paridade.test.ts` compara com o enum). `lib/agenda/semana.ts`: posição do ponto do contratado (depois de avulsa); `grade-do-mes.tsx`: a cor/legenda "Evento contratado". `consultas-inicio.ts` + `bloco-agenda-de-hoje.tsx`: variante `{ tipo: "contratado", …, convidados, local }` na `LinhaDeHoje` (linha "{título} · {N} convidados · no ateliê/no local do cliente", abre `?evento=`); `pessoasAgoraNoEspaco` recebe o contratado `atelie` como aula com `inscritos = convidados` e `faltaram = 0`, o `cliente` fica de fora; `presencaPendenteAgora` ignora o contratado (DP-08). `lerDiaParaLancar`: não conta o contratado com local `cliente` (DP-08). `lib/agenda/publico/consultas.ts` já filtra `publico = true` e `tipo in (turma, avulsa)` — não mexa; confira só que compila e que `site-isolamento.test.ts` e `agenda-publico.test.ts` passam.

    **Aula pela ficha de ponta a ponta (D-01..D-03).** `esquemaLancarAvulsa` ganha `fichaId` (uuid, opcional/nulo) e `tema` (texto aparado, vazio → nulo, até 80, frase no campo). `lancarAvulsa` (continua com `exigirUsuario()` na 1ª linha e `umaVezPorEnvio`): com `fichaId`, FORA do insert lê `obterFichaEvento`, os saldos do Estoque (a mesma fonte da aba Fichas, `listarSaldosDaRequisicao`) e a taxa (`obterTaxaDoCartao`); ficha inexistente, arquivada ou não elegível (`fichaServeParaAula`) → recusa no campo `fichaId` ("Essa ficha não está mais disponível — escolha outra ou lance sem ficha"); grava `fichaEventoId`, `copiaDaFicha` = `copiaDaFicha(…, pessoas = vagas da data, receita = preço da data × vagas)` e `tema`. O navegador nunca manda a cópia. `page.tsx` (`FolhaLancarCarregada`): carrega as fichas ativas em paralelo com o preço da hora, resumidas para a folha (DP-12; erro de leitura vira lista nula + aviso, nunca quebra a folha). `folha-lancar.tsx`: na aula avulsa, o bloco novo `campos-ficha-da-aula.tsx` com o select "Usar uma ficha" ("Sem ficha" + as elegíveis), que ao escolher preenche título, vagas e preço (campos continuam editáveis), e o campo "Tema"; mande `fichaId` e `tema` no envio; inclua `fichaId` e `tema` em `Campo` e na ordem de foco da avulsa. Campos com 16px e alvos de 44px (`CLASSE_DO_CAMPO_DA_AGENDA`). `consultas-semana.ts`: `EventoDaSemana` ganha `tema`, `fichaNome` (da cópia), `local`; `obterEvento` também. `folha-evento.tsx`: linhas "Ficha: {nome}" e "Tema: {tema}" quando existem. `cartao-evento.tsx`: o tema como segunda linha da aula. Commits: `test(agenda): …` (vermelho) e `feat(agenda): …`, ou um só se escritos juntos (registre no SUMMARY).
  </action>
  <verify>
    <automated>npx vitest run tests/unit/agenda-evento-pela-ficha.test.ts tests/unit/agenda-ficha-evento.test.ts tests/unit/agenda-esquemas.test.ts tests/unit/agenda-semana.test.ts tests/unit/agenda-paridade.test.ts tests/unit/agenda-espaco.test.ts tests/unit/agenda-publico.test.ts tests/unit/site-isolamento.test.ts tests/unit/migracoes-pendentes.test.ts tests/unit/conferir-migracoes-da-imagem.test.ts tests/unit/arvore-de-rotas.test.ts && npx tsc --noEmit && npm run lint && npm run verificar-acoes && npm run test:migracoes</automated>
  </verify>
  <done>Os testes do `<behavior>` passam; `tsc`, lint e `verificar-acoes` limpos; `test:migracoes` termina em "Todas as afirmações passaram." com a 0038 automática no detector e a `conferirEventosPelaFicha` verde (prova de que a 0038 aplica do zero numa transação sem erro de enum); `npm run db:migrate` aplica a 0038 no banco local; na folha Lançar, a aula avulsa escolhe uma ficha, ganha título/vagas/preço preenchidos e tema, e a folha do evento mostra "Ficha" e "Tema".</done>
</task>

<task type="auto" tdd="true">
  <name>Tarefa 2: Evento contratado — venda com parcelas, folha, cancelamento e o Corrigir do Financeiro</name>
  <files>lib/agenda/esquemas.ts, tests/unit/agenda-esquemas.test.ts, lib/agenda/acoes-contratados.ts, lib/agenda/acoes.ts, lib/agenda/acoes-datas.ts, lib/agenda/gravacao.ts, lib/agenda/consultas-semana.ts, lib/agenda/textos-fichas.ts, lib/financeiro/gravacao.ts, lib/financeiro/consultas.ts, components/amassa/agenda/folha-lancar.tsx, components/amassa/agenda/campos-contratado.tsx, components/amassa/agenda/folha-evento.tsx, components/amassa/agenda/detalhe-contratado.tsx, components/amassa/agenda/confirmar-cancelar-data.tsx, components/amassa/agenda/cartao-evento.tsx, app/gestao/(app)/agenda/page.tsx</files>
  <behavior>
    - esquemaLancarContratado: título 1..120; data; início/fim com fim depois do início (frase no "fim"); clienteId uuid (frase "Escolha o cliente"); convidados 1..999; local atelie|cliente; endereço aparado, vazio → nulo, até 200; fichaId uuid opcional/nulo; tema como na aula; valor pela conversão única do Financeiro e maior que zero ("Informe o valor do evento"); vezes inteiro 1..12
    - com local atelie, o endereço enviado é descartado (vira nulo) no resultado validado
    - esquemaCancelarData continua aceitando o `confirmado` de hoje e aceita a confirmação de que a venda do contratado foi vista
  </behavior>
  <action>
    **Validação (D-05, D-06).** `esquemaLancarContratado` em `lib/agenda/esquemas.ts` (reaproveite `textoCurto`, `dataCivil`, `horaDoCampo`, `precoDoCampo`, o mesmo `superRefine` de horário da avulsa) + os testes do `<behavior>` em `tests/unit/agenda-esquemas.test.ts`.

    **Ação `lancarContratado` (D-05..D-07; DP-06, DP-07).** Arquivo novo `lib/agenda/acoes-contratados.ts` com `"use server"`, reexportado no índice `lib/agenda/acoes.ts` (valor + tipo do resultado). 1ª linha `const usuario = await exigirUsuario();`; Zod → `ResultadoDoLancamento` com `campos`; `umaVezPorEnvio(chaveDoEnvio(usuario.id, "lancarContratado", …))`. FORA da transação: `obterConfiguracaoFinanceira()` (taxa e data do saldo inicial), `obterItensDoSistema()` → `itensDoSistemaParaVenda(...).inscricaoOficina.categoriaId`; com `fichaId`, `obterFichaEvento` + saldos + taxa e `fichaServeParaContratado` (recusa no campo `fichaId` como na aula); `hoje = hojeEmBrasilia(new Date())`; `planejarCobrancaDoContratado` → erro no campo `vezes`. NA transação: `travarCliente` (sumiu → `FRASE_CLIENTE_NAO_EXISTE`), `conferirParcelas` (parcelas com `pago: false`), `gravarVenda` (DP-07: data hoje, `pessoaNome` = nome do cliente, `clienteId`, uma linha livre com a descrição pura de `textos-fichas.ts` cortada no limite da descrição de linha, parcelas forma `pix` em aberto), e só então o insert em `eventos` (`tipo: "contratado"`, data, início, fim, título, `vagas` = convidados, `precoCentavos: null`, `publico: false`, `clienteId`, `local`, `endereco` só com `cliente`, `documentoId` = venda, `fichaEventoId`, `copiaDaFicha` = `copiaDaFicha(…, pessoas = convidados, receita = valor combinado)` ou nulo sem ficha, `tema`, `criadoPor`). `RecusaDaAgenda` → frase; outro erro → log com `codigoDoErroPostgres` + frase humana ("Não deu para lançar o evento agora. Nada foi gravado — tente de novo."). Depois: `revalidarTelasDaAgenda({ publico: false })`, `revalidatePath` de `/financeiro` e `/` por `rotaDeGestao`. Devolve `{ id, data, documentoId, numero }`.

    **Folha Lançar (D-04, D-05).** `folha-lancar.tsx`: quinto tipo `"contratado"` em `TipoDeLancamento`, `TIPOS` (rótulo "Evento contratado", testid `lancar-tipo-contratado`), `ROTULO_DE_GRAVAR` ("Lançar evento" / "Lançando…"), `Campo` e `ORDEM_DOS_CAMPOS`; o envio chama `lancarContratado`; sucesso fecha e abre a semana do evento como as outras. Componente novo `campos-contratado.tsx` (molde `campos-uso-livre.tsx`): ficha (select "Sem ficha" + elegíveis; escolher preenche o título e, se o valor não foi editado à mão, o valor sugerido), cliente (`SeletorPessoa` com "Cadastrar “…”"), título, tema, data/início/fim, convidados (começa nas vagas da ficha ou 10), local em pílulas "No ateliê" / "No local do cliente" + endereço só com cliente, valor (sugerido por `valorSugeridoDoContratado` enquanto não editado; editado e diferente mostra "pela ficha: R$ X"), cobrança em pílulas "De uma vez" / "Parcelado" + número de vezes 2..12, e a PRÉVIA das parcelas (data + valor) por `planejarCobrancaDoContratado`, com a frase de erro dela no lugar quando não cabe. Linha de apoio: "A venda nasce no Financeiro com as parcelas em aberto; o Caixa marca “Recebi” quando o dinheiro entrar." Inputs 16px, alvos 44px, `aria-label` em botão só com ícone, erros por campo com foco no primeiro.

    **Leitura e folha do evento (D-09).** `obterEvento` (e o tipo `EventoCarregado`) ganha, no contratado: cliente (id, nome, telefone), convidados, local, endereço, a venda (id, número, cancelada) e as parcelas (número, vencimento, valor, pago em), numa consulta por tabela. `lerSemana` leva local e convidados para o cartão. `cartao-evento.tsx`: contratado com a tag "Evento contratado" e "{N} convidados · no ateliê/no local do cliente" no lugar de "{n} de {vagas} inscritos". `folha-evento.tsx`: no contratado, sem lista de inscritos e sem "Colocar alguém"; mostra `detalhe-contratado.tsx` — cliente, convidados, local (+ endereço), ficha e tema, valor (soma das parcelas), a lista de parcelas com a situação ("Recebida em dd/mm", "Em aberto · vence dd/mm", "Vencida em dd/mm" — vencida = em aberto com vencimento antes de hoje, hoje vindo da página), o link "Abrir a venda nº {n} no Financeiro" → `rotaDeGestao` de "/financeiro?aba=caixa&documentoId={id da venda}" (o detalhe abre sozinho, `listas-caixa.tsx`) e, com venda cancelada, o aviso da DP-09.

    **Cancelar (D-10, DP-09).** `PerdasAoCancelar` ganha `vendaDoContratado: { numero, parcelasEmAberto, emAbertoCentavos } | null`, contada em `contarPerdasAoCancelar` pelo `documento_id` do evento (venda não cancelada); `temPerdas` considera a venda; o `confirmado` do `esquemaCancelarData` ganha o sinal de que a venda foi vista, e em `cancelarData` a cobertura exige esse sinal quando há venda (o servidor recusa gravar sem ele, sob a trava do evento). `confirmar-cancelar-data.tsx` mostra o parágrafo da DP-09 com o link. A venda nunca é cancelada pela Agenda (AGE-20).

    **Financeiro (DP-10).** `lancarCorrecaoNaTransacao` (`lib/financeiro/gravacao.ts`): mais uma leitura `eventos.documentoId = original` que entra em `temAgenda`. `origensDaAgendaEDasQueimas` (`lib/financeiro/consultas.ts`): mais um `unionAll` de `eventos.documentoId` como "agenda". Commit `feat(agenda): evento contratado com venda parcelada até a véspera`.
  </action>
  <verify>
    <automated>npx vitest run tests/unit/agenda-esquemas.test.ts tests/unit/agenda-evento-pela-ficha.test.ts tests/unit/financeiro-correcao.test.ts tests/unit/site-isolamento.test.ts && npx tsc --noEmit && npm run lint && npm run verificar-acoes && grep -c "exigirUsuario()" lib/agenda/acoes-contratados.ts</automated>
  </verify>
  <done>Testes do `<behavior>` verdes; `tsc`, lint e `verificar-acoes` limpos (a ação nova com `exigirUsuario()` na 1ª linha); `lancarContratado` grava venda + evento numa transação só, com as parcelas recalculadas no servidor; a folha do evento contratado mostra cliente, convidados, local, valor, parcelas e o link; cancelar o contratado com venda ativa sempre pede confirmação e diz que a venda continua no Financeiro; o Corrigir do Financeiro recusa a venda do contratado como recusa a de inscrição.</done>
</task>

<task type="auto">
  <name>Tarefa 3: Demonstração local, e2e e documentos de estado</name>
  <files>scripts/semear-demo.ts, tests/e2e/eventos-pela-ficha.spec.ts, tests/e2e/apoio/semear-fichas.ts, .planning/STATE.md, .planning/PROXIMA-SESSAO.md, .planning/ideias/eventos-fichas-e-portfolio.md</files>
  <action>
    **Demo local (dados inventados).** Em `scripts/semear-demo.ts`, depois de `criarFichasDeEvento()`: duas aulas lançadas por fichas da demo (a aquarela e a oficina, datas futuras próximas, uma com tema "Inverno na janela", outra com tema inventado) e dois eventos contratados — um aniversário "no ateliê", de uma vez, pela ficha de aniversário; um evento de empresa "no local do cliente" com endereço inventado, parcelado em 3 — com clientes inventados da demo e a venda inserida pelo mesmo caminho de venda que o semeador já usa, com as parcelas EM ABERTO vindas de `planejarCobrancaDoContratado`. A `copia_da_ficha` sai SEMPRE de `copiaDaFicha()` (importada do módulo puro), nunca de JSON escrito à mão; os estados do Estoque vêm do mesmo cálculo que a aba Fichas usa, se o semeador conseguir importá-lo, ou das entradas que o próprio semeador comprou (quantidade e valor), que é a mesma conta. Nenhum dado real. Atualize o resumo final do semeador (aulas pela ficha / contratados). Rode `npm run semear-demo -- --limpar` no banco LOCAL.

    **e2e (um arquivo, um `--grep`).** `tests/e2e/eventos-pela-ficha.spec.ts` com `test.describe("eventos pela ficha", …)`, login e nomes únicos no molde de `fichas-evento.spec.ts`; datas por `hojeNoAtelie()` (nunca `toISOString()` como hoje). Estenda `tests/e2e/apoio/semear-fichas.ts` para semear uma ficha de tipo e modelo escolhidos (aula por pessoa; aniversário pacote) e um cliente. Testes: (a) aula pela ficha com tema — abrir `/gestao/agenda?lancar=1&dia=…`, "Aula avulsa", escolher a ficha, conferir título/vagas/preço preenchidos, digitar o tema "Inverno na janela" e o horário, lançar, abrir a folha do evento e ver "Ficha" e o tema; conferir pelo banco do teste que `copia_da_ficha->>'nome'` é o nome da ficha; (b) contratado parcelado — "Evento contratado", ficha de aniversário, cliente semeado, 12 convidados, "No local do cliente" + endereço, "Parcelado" em 3, a prévia mostra 3 parcelas com a última na véspera; lançar; a folha do evento mostra as 3 parcelas "Em aberto"; o link "Abrir a venda" leva ao Caixa com o detalhe da venda (3 parcelas, o nome do cliente); (c) fora do site — lançar uma aula pública de controle e um contratado no mesmo dia dentro da janela do calendário público; em `/previa` a aula aparece e o título do contratado não aparece em lugar nenhum. Antes do e2e: `docker ps -a` sem `amassa_app_e2e` antigo e a porta 3000 livre — **o servidor de desenvolvimento do Theo roda na 3000 e o orquestrador o para antes desta etapa; não o mate você mesmo, e se a 3000 estiver ocupada pare e avise**. Leia os títulos dos `describe` de `agenda-lancamento.spec.ts` e `agenda-cancelamento.spec.ts` (caminhos tocados pela folha Lançar e pelo cancelar) e rode UMA invocação: `npm run test:e2e -- --grep "eventos pela ficha|<título do lançamento>|<título do cancelamento>"`. Se falhar e for preciso diagnosticar, repetir é permitido pelo CLAUDE.md; registre no SUMMARY cada comando rodado e o resultado.

    **Fechamento.** `npm run verificar` com exit 0 (lint, tsc, verificar-acoes, unitários, test:migracoes). Documentos de estado à mão (memória: os gsd-tools estragam o STATE): `.planning/STATE.md` e `.planning/PROXIMA-SESSAO.md` (entrega 2 feita no `main` local, NÃO publicada, a 0038 automática pelo detector; falta o "pode" do Theo para o push; próxima: entrega 3), e a linha de estado de `.planning/ideias/eventos-fichas-e-portfolio.md` (preservando a linha antiga com "*Até a quick 261211-guo esta linha dizia:*"). Toda afirmação nova com a evidência: `git log origin/main..main`, `gh run list` (o `gh` fica em `/c/Program Files/GitHub CLI`, fora do PATH do Bash) e `curl -s -o /dev/null -w "%{http_code}" https://amuleto.art.br/api/health/eventos-ficha` (esperado 404 enquanto não publicado). Se `ESTADO-ATUAL.md`, `Claude outputs/RETOMAR-AQUI.md` e `Claude outputs/FILA-DO-CODE.md` existirem no caminho que o `PROXIMA-SESSAO.md` indica, atualize-os também (a fila pede ✅ com data). **Sem push.** Commits: `chore(quick-261211-guo): demonstração local com eventos pela ficha`, `test(agenda): e2e dos eventos pela ficha`, e o de docs fica com o orquestrador junto do SUMMARY.
  </action>
  <verify>
    <automated>npm run verificar</automated>
  </verify>
  <done>`npm run verificar` exit 0; a ÚNICA invocação do e2e descrita na ação (`--grep "eventos pela ficha|…"`) passa: o e2e dos eventos pela ficha passa nos dois projetos (desktop e celular) junto dos de lançamento e cancelamento; a demo local tem 2 aulas pela ficha e 2 contratados (um parcelado) com cópia gerada pelo módulo puro; STATE, PROXIMA-SESSAO e a ideia dizem "entrega 2 no main local, não publicada", com a evidência medida; nada foi enviado ao GitHub.</done>
</task>

</tasks>

## Cobertura do pedido

| Item do pedido | Onde |
|---|---|
| "Usar uma ficha" na aula avulsa/oficina, preenche título/vagas/preço, tema | Tarefa 1 (D-01, D-02) |
| Evento guarda ficha, cópia do dia (jsonb) e tema; inscrições e vendas como hoje | Tarefa 1 (D-03, DP-02) |
| Ficha de pacote na aula avulsa | Tarefa 1 (DP-05: não oferecida, com a explicação na folha) |
| Evento contratado: enum ou coluna | Tarefa 1 (DP-01: valor novo no enum, checks com `::text`) |
| Cliente, convidados, local + endereço, data/horário, ficha, tema, valor pela ficha editável | Tarefa 2 (D-05) |
| Integral ou parcelado até a véspera, regra pura testada | Tarefa 1 (regra, D-06) + Tarefa 2 (ação e prévia) |
| Venda pela máquina do Financeiro, categoria "Aulas e oficinas" | Tarefa 2 (D-07, DP-07) |
| Na semana e no mês, nunca no site; cerca verde | Tarefas 1 e 3 (D-08) |
| No ateliê ocupa / no local do cliente não bloqueia | Tarefa 1 (DP-08) |
| Folha do evento: ficha, tema, cliente, convidados, local, valor, parcelas, link | Tarefas 1 e 2 (D-09) |
| Cancelar com venda, nunca silencioso | Tarefa 2 (D-10, DP-09) |
| Comida/bebida fora da ficha; termo "Evento contratado" | D-04, D-11 (nada soma comida; rótulos em `textos-fichas.ts`) |
| Migração 0038, saúde, test:migracoes, detector, limpeza | Tarefa 1 |
| Demo local com 2 aulas pela ficha e 1–2 contratados (um parcelado) | Tarefa 3 |
| e2e de um `--grep` | Tarefa 3 |
| Sem push; servidor do Theo na 3000 parado pelo orquestrador | Tarefa 3 |

Adiado (não é lacuna): entrega 3 (Aconteceu) e entrega 4 (portfólio).

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| navegador → Server Actions (`lancarAvulsa`, `lancarContratado`, `cancelarData`) | entrada não confiável: ids, textos, números, valor do evento |
| Agenda → Financeiro (`gravarVenda`) | a Agenda cria dinheiro a receber; parcelas e categoria não podem vir do navegador |
| banco → site público (`/previa`) | o evento contratado (nome do cliente no título, endereço) nunca pode vazar |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-guo-01 | Elevation | `lib/agenda/acoes-contratados.ts` | high | mitigate | `exigirUsuario()` na 1ª linha; `verificar-acoes` confere; o índice `acoes.ts` só reexporta |
| T-guo-02 | Tampering | parcelas e cópia da ficha | high | mitigate | o navegador manda só total, data e número de vezes; o servidor recalcula com `planejarCobrancaDoContratado` + `conferirParcelas` e monta `copiaDaFicha` a partir do banco |
| T-guo-03 | Tampering | `fichaId`/`clienteId` forjados | medium | mitigate | Zod uuid; ficha relida (ativa e elegível) e cliente travado na transação; FK no banco |
| T-guo-04 | Information disclosure | calendário público | high | mitigate | check `eventos_contratado_completo` (nunca público) + filtro `publico = true` e `tipo in (turma, avulsa)` em `publico/consultas.ts` + e2e (c) + `site-isolamento.test.ts` |
| T-guo-05 | Repudiation/Integrity | venda órfã pelo Corrigir | medium | mitigate | `eventos.documento_id` entra em `temAgenda` (correção recusada) e nas origens do detalhe (DP-10) |
| T-guo-06 | Denial/Integrity | envio duplicado no celular | medium | mitigate | `umaVezPorEnvio(chaveDoEnvio(...))` como em `lancarAvulsa`; venda e evento na mesma transação (nada pela metade) |
| T-guo-07 | Tampering | cancelar apaga dinheiro sem aviso | medium | mitigate | AGE-20: a Agenda nunca cancela a venda; o servidor exige a confirmação que viu a venda (DP-09) |
| T-guo-08 | Integrity | migração no pipeline | medium | mitigate | 0038 só aditiva (detector automático, provado no unitário e no `test:migracoes`); valor novo do enum só comparado como texto dentro da transação |
| T-guo-09 | Information disclosure | `/api/health/eventos-ficha` | low | accept | corpo só `{ status }` e motivo fixo, como as vizinhas; erro do Postgres só no log |
</threat_model>

<verification>
- `npm run verificar` exit 0 (lint, `tsc --noEmit`, `verificar-acoes`, unitários, `test:migracoes`).
- `npm run test:e2e -- --grep "eventos pela ficha|…"`: uma invocação (repetições só para diagnosticar, registradas).
- `classificarSql(0038)` = `{ destrutiva: false, motivos: [] }`; detector: parado na 0037 → só a 0038.
- Banco local: `npm run db:migrate` aplica a 0038; `npm run semear-demo -- --limpar` termina com os eventos pela ficha no resumo.
- Produção só leitura: `git log origin/main..main` lista os commits locais; `/api/health/eventos-ficha` = 404 enquanto não publicado.
</verification>

<success_criteria>
- A aula avulsa nasce de uma ficha com título, vagas e preço preenchidos, tema opcional e cópia do dia gravada.
- O evento contratado nasce com cliente, convidados, local, valor pela ficha e a venda do Financeiro com parcelas em aberto até a véspera.
- O contratado aparece na Agenda (semana, mês, Agenda de hoje) e nunca no site.
- A folha do evento mostra ficha, tema e, no contratado, o resumo da venda com as parcelas; cancelar nunca é silencioso sobre a venda.
- A migração 0038 é automática pelo detector e provada; nada foi publicado.
</success_criteria>

<output>
Criar `.planning/quick/261211-guo-eventos-lan-ados-pela-ficha-na-agenda-en/261211-guo-SUMMARY.md` ao terminar
(commits, decisões tomadas de fato, desvios, comandos rodados com resultado, evidência do estado de produção).
</output>
