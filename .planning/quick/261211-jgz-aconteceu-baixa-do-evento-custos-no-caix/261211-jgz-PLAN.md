---
phase: quick-261211-jgz
plan: 01
type: execute
wave: 1
depends_on: []
quick: 261211-jgz
requires: [0038_eventos-pela-ficha, quick 261211-guo]
files_modified:
  - db/schema.ts
  - db/migrations/0039_baixa-de-eventos.sql
  - db/migrations/meta/0039_snapshot.json
  - db/migrations/meta/_journal.json
  - app/api/health/baixa-eventos/route.ts
  - scripts/testar-migracoes.mjs
  - scripts/provar-limpeza-geral.mjs
  - db/limpeza/limpeza-geral.sql
  - tests/unit/migracoes-pendentes.test.ts
  - tests/unit/conferir-migracoes-da-imagem.test.ts
  - tests/unit/arvore-de-rotas.test.ts
  - lib/estoque/pedidos.ts
  - lib/estoque/gravacao.ts
  - lib/estoque/categoria-de-material.ts
  - lib/agenda/baixa-do-evento.ts
  - tests/unit/agenda-baixa-do-evento.test.ts
  - lib/agenda/esquemas-fichas.ts
  - tests/unit/agenda-esquemas-fichas.test.ts
  - lib/agenda/textos-fichas.ts
  - lib/agenda/gravacao.ts
  - lib/agenda/acoes-baixa.ts
  - lib/agenda/acoes.ts
  - lib/agenda/acoes-datas.ts
  - lib/agenda/consultas-baixa.ts
  - lib/agenda/consultas.ts
  - lib/agenda/consultas-semana.ts
  - lib/agenda/consultas-inicio.ts
  - lib/agenda/numeros.ts
  - lib/financeiro/gravacao.ts
  - components/amassa/agenda/folha-evento.tsx
  - components/amassa/agenda/folha-baixa-do-evento.tsx
  - components/amassa/agenda/resultado-do-evento.tsx
  - components/amassa/agenda/numeros-da-agenda.tsx
  - components/amassa/inicio/bloco-agenda-de-hoje.tsx
  - app/gestao/(app)/agenda/page.tsx
  - scripts/semear-demo.ts
  - tests/e2e/baixa-do-evento.spec.ts
  - tests/e2e/apoio/semear-fichas.ts
  - .planning/STATE.md
  - .planning/PROXIMA-SESSAO.md
  - .planning/ideias/eventos-fichas-e-portfolio.md
autonomous: true
requirements: [IDEIA-FICHAS-ENTREGA-3]

estimate:
  tokens: 170000
  raw_tokens: 340000
  tasks: 3
  confidence: high

must_haves:
  truths:
    - "Na folha de um evento lançado pela ficha (aula avulsa/oficina com ficha) ou de um evento contratado, com a data já chegada (hoje ou passado) e não cancelado, aparece \"Aconteceu: dar baixa\"; em data futura, cancelado ou já baixado, não aparece (D-01)"
    - "A folha da baixa começa com \"Quantas pessoas vieram\" = presenças \"Veio\" (aula/oficina) ou convidados (contratado), editável; material sugerido = quantidade por pessoa da cópia × pessoas, cada linha editável e removível, e dá para acrescentar outro item do Estoque; duráveis aparecem só como informação (não saem do Estoque) (D-02, D-03, DP-05)"
    - "Outros custos vêm da cópia (por evento = valor; por pessoa = valor × pessoas), editáveis e removíveis, mais \"custo avulso\" (descrição + valor) (D-04)"
    - "Confirmar grava NUMA transação: eventos.baixa_em/pessoas_vieram, uma saída do Estoque por material (pedidoDeSaidaManual destino aula + evento_id, gravarMovimentacoes) e uma despesa A PAGAR por custo (gravarDespesa modo outra, categoria de chave custos_evento, vencimento hoje, Pix, em aberto) ligada em despesas_do_evento (D-03, D-04, D-05)"
    - "A segunda baixa do mesmo evento (outra aba, outro clique) é recusada com frase humana e nada é gravado de novo — trava do evento + update condicionado a baixa_em nulo + check no banco (D-05)"
    - "Antes de confirmar, a folha diz que a baixa não se desfaz e onde corrigir (Estoque pela contagem, conta no Caixa); depois da baixa, \"Cancelar esta data\" some e o servidor recusa (D-06, DP-07)"
    - "Depois da baixa, a folha do evento mostra previsto × realizado: pessoas, receita, material, outros custos, taxa, sobra e sobra por pessoa — conta do módulo puro testado (D-07, DP-10)"
    - "Eventos com ficha (ou contratados) de datas passadas, não cancelados e sem baixa aparecem em \"Falta dar baixa\" no bloco Agenda de hoje do Início, com link que abre a folha do evento (D-08, DP-09)"
    - "A aba Números mostra, por tipo de evento, eventos, pessoas, receita, custos lançados e sobra do mês até hoje, só com eventos baixados (D-09, DP-11)"
    - "A 0039 é aditiva: o detector a classifica automática, o test:migracoes aplica do zero e prova os checks, e /api/health/baixa-eventos devolve 200 (D-10)"
  artifacts:
    - path: "db/migrations/0039_baixa-de-eventos.sql"
      provides: "colunas da baixa em eventos, evento_id em movimentacoes_estoque, tabela despesas_do_evento, categoria Custos de eventos (chave custos_evento)"
    - path: "app/api/health/baixa-eventos/route.ts"
      provides: "rota de saúde que prova a 0039"
    - path: "lib/agenda/baixa-do-evento.ts"
      provides: "regra pura: quem aceita baixa, pessoas sugeridas, sugestão de material e custos, parte dos duráveis, previsto × realizado, resultado por tipo do mês"
    - path: "lib/agenda/acoes-baixa.ts"
      provides: "Server Action darBaixaNoEvento — exigirUsuario() na 1ª linha, Estoque + Financeiro numa transação, uma vez só"
    - path: "lib/agenda/consultas-baixa.ts"
      provides: "o realizado dos eventos (receita, taxa, material baixado, contas lançadas) para a folha e para Números"
    - path: "components/amassa/agenda/folha-baixa-do-evento.tsx"
      provides: "a folha \"Aconteceu: dar baixa\""
    - path: "components/amassa/agenda/resultado-do-evento.tsx"
      provides: "previsto × realizado na folha do evento"
    - path: "tests/e2e/baixa-do-evento.spec.ts"
      provides: "e2e: baixa grava movimento e despesa, mostra o resultado, segunda baixa recusada, pendente no Início"
  key_links:
    - from: "lib/agenda/acoes-baixa.ts"
      to: "lib/estoque/gravacao.ts"
      via: "baixarMaterialDoEvento (lib/agenda/gravacao.ts, molde baixarMaterialDoUso) → pedidoDeSaidaManual({ destino: 'aula', eventoId }) → gravarMovimentacoes(tx, …)"
    - from: "lib/agenda/acoes-baixa.ts"
      to: "lib/financeiro/gravacao.ts"
      via: "gravarDespesa(tx, { modo: 'outra', … }) por custo + insert em despesas_do_evento, depois de conferirParcelas"
    - from: "lib/financeiro/gravacao.ts (lancarCorrecaoNaTransacao)"
      to: "despesas_do_evento"
      via: "a despesa corrigida herda o vínculo com o evento na mesma transação da correção (DP-08)"
    - from: "lib/agenda/consultas-semana.ts (obterEvento) e app/gestao/(app)/agenda/page.tsx (Números)"
      to: "lib/agenda/consultas-baixa.ts + lib/agenda/baixa-do-evento.ts"
      via: "resultadosDosEventos(ids) → previstoXRealizado / resultadoPorTipoDoMes — a mesma conta na folha e em Números"
    - from: "components/amassa/agenda/folha-baixa-do-evento.tsx"
      to: "lib/agenda/baixa-do-evento.ts"
      via: "sugestaoDaBaixa(copia, pessoas) — a mesma função que o servidor usaria; o servidor nunca confia na área, na categoria nem na data vindas do navegador"
---

# Quick 261211-jgz: "Aconteceu" — baixa do evento, custos no Caixa, previsto × realizado (entrega 3 de 4)

<objective>
Entregar o **"Aconteceu: dar baixa"**: no evento lançado pela ficha (aula avulsa/oficina) e no evento
contratado, depois que a data chega, uma folha diz quantas pessoas vieram, baixa o material no Estoque
(por pessoa × pessoas, editável), lança os outros custos e os custos avulsos como contas a pagar no Caixa —
tudo numa transação e uma vez só. Depois da baixa, a folha do evento mostra previsto × realizado; eventos
passados sem baixa aparecem como pendência no Início; a aba Números ganha o resultado do mês por tipo de
evento. Nada de portfólio (entrega 4).

Purpose: o Theo sabe se a aula e o aniversário deram o dinheiro que a ficha prometeu, sem planilha, e o
Estoque e o Caixa ficam certos sem ele lançar à mão em três lugares.

Output: migração 0039 aditiva, regra pura testada, `darBaixaNoEvento`, folha da baixa, previsto × realizado,
pendências no Início, Números por tipo, demo local, e2e. Trabalho no `main` local, commits atômicos por
tarefa, **sem push, sem tocar produção**.
</objective>

<execution_context>
@C:/Users/apont/amassa/.claude/gsd-core/workflows/execute-plan.md
@C:/Users/apont/amassa/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.claude/CLAUDE.md
@.planning/STATE.md
@.planning/ideias/eventos-fichas-e-portfolio.md
@.planning/quick/261211-guo-eventos-lan-ados-pela-ficha-na-agenda-en/261211-guo-SUMMARY.md

Código a reler (só a parte indicada; um Read por arquivo, Grep para achar a faixa):
- `db/schema.ts`: `categorias` (~615, o check `categorias_chave_do_sistema_valida`), `movimentacoesEstoque` (~1717-1860, os checks com `::text` e os índices), `eventos` (~2011, colunas e checks da 0038), `inscricoes` (~2115), `queimaVendas` (~2808 — molde da tabela de vínculo com `documento_id` como chave)
- `db/migrations/0036_categorias-de-material.sql` (molde do dado: DROP/ADD do check + adotar → criar, idempotente) e `db/migrations/0038_eventos-pela-ficha.sql` (cabeçalho; a regra do `tipo::text`)
- `db/migrations/0015_gatilhos-financeiro.sql` (~199, `revoke delete`) e `0037_fichas-de-evento.sql` (~112, o grant) — para o grant da tabela nova
- `app/api/health/eventos-ficha/route.ts` e `app/api/health/esmaltacao/route.ts` (moldes: colunas + chave de categoria)
- `scripts/testar-migracoes.mjs`: `TABELAS_ESPERADAS` (~29), `conferirEventosPelaFicha`, o detector (listas de pendentes e os casos "parado na 0037 → só a 0038" / "(d)"); `scripts/provar-limpeza-geral.mjs` (a consulta das rotas de saúde); `db/limpeza/limpeza-geral.sql` (as três listas ~75, ~181, ~217 e o histórico do cabeçalho)
- `lib/estoque/pedidos.ts` (`PedidoDeMovimentacao` ~25, `pedidoDeSaidaManual` ~117), `lib/estoque/gravacao.ts` (`travarItens`, `gravarMovimentacoes` ~203 — o insert), `lib/estoque/destinos.ts` (destino `aula` = "Consumo em aula", área Espaço), `lib/estoque/esquemas.ts` (`textoParaMilesimos` ~49), `lib/estoque/categoria-de-material.ts` (como uma chave de categoria é achada)
- `lib/agenda/gravacao.ts` (`travarEvento` ~134, `baixarMaterialDoUso` + `notaDoUsoLivre` ~760-835 — o molde da baixa pela Agenda, `RecusaDaAgenda`)
- `lib/agenda/acoes-contratados.ts` (molde inteiro da ação: `exigirUsuario`, Zod, `umaVezPorEnvio`, leituras fora da transação, `conferirParcelas` com `dataSaldoInicial`, limite da descrição de linha ~38, revalidações) e `lib/agenda/envios.ts`
- `lib/agenda/acoes-datas.ts` (`cancelarData`)
- `lib/financeiro/gravacao.ts` (`gravarDespesa` ~248-375, `ParcelaDoPedidoDeVenda` ~84, `lancarCorrecaoNaTransacao` ~513-640), `lib/financeiro/taxa.ts` (`taxaEmCentavos`), `lib/financeiro/parcelas.ts` (`conferirParcelas` ~179)
- `lib/agenda/evento-pela-ficha.ts` (`CopiaDaFicha`, `MaterialDaCopia`, `CustoDaCopia`, `PrevistoDaCopia` ~63-108), `lib/agenda/ficha-evento.ts` (`dividirArredondando`, `custoDaLinhaPorPessoa` — o durável já vem dividido pelos usos), `lib/agenda/textos-fichas.ts` (rótulos dos tipos de ficha), `lib/agenda/esquemas-fichas.ts` (parsers de quantidade e dinheiro já usados)
- `lib/agenda/consultas-semana.ts` (`EventoCarregado` ~228, `obterEvento` ~325, `lerDetalheDoContratado` ~261), `lib/agenda/consultas-inicio.ts` (`AgendaDeHoje` ~68, `agendaDeHoje` ~83, `dadosDosNumeros` ~206), `lib/agenda/numeros.ts` (cabeçalho §8), `lib/agenda/semana.ts` (`segundaDaSemana`)
- `components/amassa/agenda/folha-evento.tsx` (`FichaETema` ~59, o corpo ~260-300, o rodapé com "Cancelar esta data"), `components/amassa/agenda/detalhe-contratado.tsx`, `components/amassa/agenda/campos-contratado.tsx` (molde de campos, `CLASSE_DO_CAMPO_DA_AGENDA`, chave de envio), `components/amassa/agenda/numeros-da-agenda.tsx`, `components/amassa/inicio/bloco-agenda-de-hoje.tsx` (`hrefDaLinha` ~36, o corpo ~101-190)
- `app/gestao/(app)/agenda/page.tsx` (`NumerosCarregados` ~258, onde a folha do evento é carregada por `?evento=`)
- `tests/e2e/eventos-pela-ficha.spec.ts` (login, nomes únicos, dias reservados), `tests/e2e/apoio/semear-fichas.ts`, `tests/e2e/apoio/semear-agenda.ts` (cliente e inscrição)
- `scripts/semear-demo.ts` (`criarEventosPelaFicha` e o resumo final)
</context>

## Decisões que este plano implementa

Do pedido desta quick (entrega 3 da ideia aceita pelo Theo no chat de 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md`):

- **D-01** Botão "Aconteceu: dar baixa" no evento lançado pela ficha (avulsa/oficina com `ficha_evento_id`) e no evento contratado, quando a data chegou (hoje ou passado) e o evento não está cancelado.
- **D-02** "Quantas pessoas vieram": aula/oficina começa nas presenças marcadas "Veio"; contratado começa nos convidados (`vagas`). Editável.
- **D-03** Material: linhas da cópia da ficha, quantidade sugerida = quantidade por pessoa × pessoas, cada linha editável, removível, e dá para acrescentar outro item do Estoque. Confirmar baixa pelo mecanismo de movimentação que JÁ existe no Estoque, com o movimento ligado ao evento.
- **D-04** Outros custos: linhas da cópia (por evento; por pessoa × pessoas), editáveis, mais "custo avulso" (descrição + valor). Cada um vira despesa A PAGAR no Financeiro pelo mecanismo de despesa que já existe, forma Pix, em aberto — o Caixa marca pago depois.
- **D-05** Grava uma vez, numa transação, idempotente: segundo clique ou segunda aba não lança de novo.
- **D-06** Desfazer: oferecer só se o mecanismo existente fizer isso limpo; senão, não oferecer e dizer isso na folha antes de confirmar.
- **D-07** Previsto × realizado na folha do evento depois da baixa: receita prevista (cópia) × realizada (vendas das inscrições; contratado: a venda), custos previstos × lançados, sobra prevista × real, por pessoa. Módulo puro com testes.
- **D-08** Eventos passados com ficha e sem baixa aparecem como pendência num lugar que já existe.
- **D-09** Aba Números da Agenda: resumo do mês por tipo de evento — eventos, pessoas, receita, custos lançados, sobra — só dos eventos com baixa.
- **D-10** Migração aditiva 0039; rota `/api/health/baixa-eventos` que lê coluna nova; `test:migracoes`, detector e limpeza atualizados.
- **D-11** Demo local (dados inventados): uma aula passada pela ficha com baixa feita; um contratado passado sem baixa (pendente).
- **D-12** e2e de um `--grep`: baixa numa aula passada pela ficha → movimento no Estoque + despesa; previsto × realizado na folha; segunda baixa recusada; pendente aparece.

Fora do escopo (NÃO implementar): portfólio, fotos de processo, etapas (entrega 4).

## Decisões de desenho deste plano (onde o pedido deixou espaço — lidas do código)

- **DP-01 A baixa mora em `eventos`.** Colunas `baixa_em` (timestamptz), `baixa_por` (FK `usuarios`, sem on delete, como `cancelado_por`) e `pessoas_vieram` (integer). Checks: `eventos_baixa_completa` (as três juntas, nulas ou preenchidas); `eventos_baixa_so_pela_ficha_ou_contratado` (`baixa_em is null or tipo::text = 'contratado' or (tipo = 'avulsa' and ficha_evento_id is not null)` — o `::text` pela mesma regra da 0038: o banco do e2e aplica 0038 e 0039 numa transação só e o valor novo do enum não pode ser usado nela); `eventos_baixa_nao_cancelada` (`baixa_em is null or cancelado_em is null`); `eventos_pessoas_vieram_faixa` (0..999). Idempotência em três camadas: `travarEvento` (for no key update) → recusa se `baixa_em` já preenchida → `update … where id = ? and baixa_em is null returning` (nenhuma linha = recusa), mais o check; e `umaVezPorEnvio` com a chave de envio gerada quando a folha abre (resposta perdida no celular devolve o mesmo resultado; outra aba tem outra chave e cai na recusa).
- **DP-02 Vínculo do Estoque: `movimentacoes_estoque.evento_id`** (uuid nulo, FK preguiçosa `(): AnyPgColumn => eventos.id` — `eventos` é declarado depois), check `movimentacoes_estoque_evento_so_no_destino_aula` (`evento_id is null or destino = 'aula'` — `aula` é valor antigo, literal seguro) e índice `movimentacoes_estoque_evento_idx`. Destino **`aula`** ("Consumo em aula", área Espaço) para aula, oficina e contratado: o Estoque já tem esse destino para consumo em atividade, a área Espaço é a das receitas de evento ("Aulas e oficinas"), e um valor novo de enum espalharia `::text` e mudaria a paridade de `destinos.ts` sem ganho. Nota da saída: "{título} · dd/mm" (molde `notaDoUsoLivre`, até 160). `PedidoDeMovimentacao` e `pedidoDeSaidaManual` ganham `eventoId` (só com destino `aula`); `gravarMovimentacoes` grava `eventoId`. A saída manual não tem estorno (check `movimentacoes_estoque_origem_tipo_estorno`): correção de saída manual é ajuste pela contagem.
- **DP-03 Vínculo das despesas: tabela `despesas_do_evento`** (molde `queima_vendas`): `documento_id` uuid PK → `documentos.id`, `evento_id` uuid not null → `eventos.id`, `criado_em`; índice `despesas_do_evento_evento_idx`. `grant select, insert` para `amassa_app` e `revoke update, delete` (o vínculo nunca muda nem se apaga; confira na 0003/0015 se o papel ganha privilégio por padrão e escreva o revoke explícito). Uma linha por despesa lançada.
- **DP-04 Categoria das contas: "Custos de eventos" (custo · Espaço), achada pela chave `custos_evento`, nunca pelo nome.** As contas são os "outros custos" da ficha (monitora, transporte, aluguel de equipamento) e custos avulsos — não cabem em "Material de aula" (que é compra de material para o Estoque). A 0039 amplia o check `categorias_chave_do_sistema_valida` para `('diferenca','argila','esmalte','insumo_pecas','custos_evento')` (DROP/ADD, a lista só cresce) e, no molde da 0036: adota uma "Custos de eventos" custo · espaço sem chave; senão cria "Custos de eventos"; se o nome já for de outra categoria (outro grupo/área), cria "Custos de eventos (espaço)". Idempotente. Se houver lista/tipo TS das chaves do sistema (`lib/estoque/categoria-de-material.ts` ou grep `insumo_pecas` em `lib/`), acrescente `custos_evento` onde fizer sentido. A ação acha a categoria pela chave fora da transação; ausente → recusa "A categoria “Custos de eventos” não está no banco — a migração 0039 foi aplicada?"; desativada pelo dono → usa assim mesmo (é do sistema; o gatilho da 0015 trava grupo e área das categorias com chave).
- **DP-05 Duráveis não saem do Estoque.** O durável (pincel, avental) não é consumido por evento: a folha mostra os duráveis da cópia numa linha só de informação ("Duráveis (não saem do Estoque): {nomes} — parte deste evento ≈ R$ X"), e o realizado conta a parte deles = Σ `custoPorPessoaCentavos` da cópia (já dividido pelos usos) × pessoas que vieram — a mesma base do previsto, que também inclui essa parte.
- **DP-06 Uma despesa por custo.** Cada custo com valor > 0 vira um documento `despesa` (`gravarDespesa`, modo `outra`, `fornecedorId` nulo, `pessoaNome` nulo, UMA linha sem item: descrição "{descrição do custo} — {título}, dd/mm/aaaa" cortada no limite da descrição de linha, categoria da DP-04, `quantidadeEstoque` nulo) com UMA parcela: vencimento = hoje (o dia da baixa — vencimento no passado nasceria "vencida" no Caixa), forma `pix`, `pago: false`; a `data` do documento = data do evento (o Mês do Financeiro mostra o custo no mês do evento; se `conferirParcelas`/o Financeiro recusar data anterior ao saldo inicial, use hoje e registre). Passa por `conferirParcelas` com `dataSaldoInicial` como `lancarContratado`. **Sem "já paguei"**: o "Paguei" do Caixa é o único lugar que registra forma e dia reais do pagamento; um "já paguei" aqui fixaria Pix e erraria quando foi dinheiro. A folha diz: "Entram no Caixa como contas a pagar, vencendo hoje — marque “Paguei” lá quando pagar."
- **DP-07 Sem desfazer.** A saída manual do Estoque não tem estorno (check do banco), e cancelar N despesas + devolver material pelo ajuste não é um caminho limpo existente. A folha diz ANTES de confirmar, num passo de confirmação: "Dar baixa é uma vez só e não se desfaz aqui. O material sai do Estoque agora e as contas entram no Caixa a pagar. Errou um material? Corrija no Estoque pela contagem. Errou uma conta? Corrija ou cancele no Caixa." Depois da baixa o evento não se cancela: a folha esconde "Cancelar esta data" e `cancelarData` recusa ("Este evento já teve baixa — não dá para cancelar a data."), com o check `eventos_baixa_nao_cancelada` atrás.
- **DP-08 Corrigir e cancelar no Caixa.** As contas da baixa NÃO entram nas origens que bloqueiam o Corrigir: corrigir o valor no Caixa é o caminho natural. Em `lancarCorrecaoNaTransacao`, depois de `gravarNova`, se a original tem linha em `despesas_do_evento`, insere o vínculo da nova com o mesmo `evento_id` (a correção herda o evento, na mesma transação). Cancelada no Caixa, a conta sai dos "custos lançados" e a folha mostra "conta nº {n} cancelada no Caixa".
- **DP-09 Pendências no Início, bloco "Agenda de hoje".** O Início é a tela de todo dia e o bloco já é da Agenda; a aba "A receber" é dinheiro a receber e não serve para material/contas. Sub-lista "Falta dar baixa" abaixo das linhas de hoje, só quando há pendência: eventos avulsa com ficha ou contratados, data ANTERIOR a hoje (o de hoje já está nas linhas e a folha tem o botão), não cancelados, sem baixa; os 5 mais recentes + "e mais N"; cada linha "{título} · dd/mm" → `rotaDeGestao("/agenda?semana={segunda da data}&evento={id}")`. Lida dentro de `agendaDeHoje` (o erro do bloco cobre tudo).
- **DP-10 Previsto × realizado (definições).** Previsto = `copia_da_ficha.previsto` como congelado no lançamento (pessoas planejadas). Realizado: pessoas = `pessoas_vieram`; receita = Σ parcelas dos documentos de venda NÃO cancelados ligados ao evento (inscrições do evento com `documento_id`; contratado: `eventos.documento_id`), cada documento contado uma vez; "ainda em A receber" = Σ `valor_centavos` das inscrições cobradas, sem venda e não dispensadas (mostrado como nota, fora da receita); material = Σ |valor| das saídas com `evento_id` + parte dos duráveis (DP-05); outros custos = Σ das contas ligadas não canceladas; taxa = Σ `taxaEmCentavos(valor, taxa_pontos_base)` das parcelas dessas vendas com taxa; sobra = receita − material − outros − taxa; por pessoa = sobra ÷ pessoas (`dividirArredondando`; "—" com 0 pessoas). Contratado sem ficha: sem coluna de previsto ("Sem ficha: não há previsto para comparar").
- **DP-11 Números passa a mostrar dinheiro, só dos eventos baixados.** O cabeçalho de `numeros.ts` cita o §8 do briefing ("Números nunca mostra dinheiro"); a ideia aceita pelo Theo (11/12/2026) manda o resultado do mês por tipo de evento para esta aba. Preserve a frase antiga com "*Até a quick 261211-jgz:*" e escreva a regra nova: os quadros de uso continuam sem dinheiro; o bloco novo "Eventos com baixa" mostra dinheiro. `numerosDoMes` NÃO muda (os testes de `agenda-numeros.test.ts` ficam intactos): o resumo é `resultadoPorTipoDoMes` do módulo da baixa, entregue ao componente numa prop à parte. Tipo da linha = `copia.tipo` (aula avulsa, oficina, aniversário, evento contratado); contratado sem ficha conta como "evento contratado". Recorte: data do dia 1 do mês até hoje, com baixa, não cancelado.
- **DP-12 Itens na baixa.** Molde `baixarMaterialDoUso`: trava os itens; item que sumiu ou perdeu o estoque próprio → recusa `FRASE_MATERIAL_NAO_EXISTE_MAIS`; desativado → recusa com o nome; saldo que fica negativo é permitido (regra da saída manual da Fase 6). O mesmo item em duas linhas vira duas saídas. Linhas com quantidade vazia/0 e custos com valor vazio/0 não vão ao servidor (a folha as descarta e diz isso); o servidor recusa quantidade ou valor ≤ 0. Limites Zod: até 40 materiais e 30 custos. Ordem das travas: EVENTO → ITENS (a mesma "registro → itens" do uso livre); as despesas não travam nada que concorra.
- **DP-13 Contratado sem ficha** aceita baixa (custos e material à mão, sem sugestão nem previsto) — o check da DP-01 já o admite.

Toda chamada de shell começa por:
`eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0`
Nunca `npx prettier --write`. Sem python (scripts em node). Se o `tsc` acusar TS2307 em `.next/types`, apague
`.next/types` e rode de novo.

**Limites do executor (regra do orquestrador desta quick):**
- **NÃO rode `npm run db:migrate` nem `npm run semear-demo` no banco local** — o orquestrador faz isso depois. `npm run db:generate` (não toca banco) e `npm run test:migracoes` (banco efêmero próprio) estão liberados.
- **NÃO rode `npm run test:e2e`.** O servidor de desenvolvimento do Theo roda na porta 3000. Ao terminar a Tarefa 3, pare ANTES do e2e e informe o comando exato no SUMMARY; o orquestrador para o servidor do Theo, roda a invocação única e o religa. Não mate processo nenhum na 3000.
- Sem push. Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

<tasks>

<task type="tracer" tdd="true">
  <name>Tarefa 1 (traçadora): banco 0039, regra pura e "Aconteceu: dar baixa" de ponta a ponta</name>
  <files>db/schema.ts, db/migrations/0039_baixa-de-eventos.sql, db/migrations/meta/0039_snapshot.json, db/migrations/meta/_journal.json, app/api/health/baixa-eventos/route.ts, scripts/testar-migracoes.mjs, scripts/provar-limpeza-geral.mjs, db/limpeza/limpeza-geral.sql, tests/unit/migracoes-pendentes.test.ts, tests/unit/conferir-migracoes-da-imagem.test.ts, tests/unit/arvore-de-rotas.test.ts, lib/estoque/pedidos.ts, lib/estoque/gravacao.ts, lib/estoque/categoria-de-material.ts, lib/agenda/baixa-do-evento.ts, tests/unit/agenda-baixa-do-evento.test.ts, lib/agenda/esquemas-fichas.ts, tests/unit/agenda-esquemas-fichas.test.ts, lib/agenda/textos-fichas.ts, lib/agenda/gravacao.ts, lib/agenda/acoes-baixa.ts, lib/agenda/acoes.ts, lib/agenda/consultas-semana.ts, components/amassa/agenda/folha-evento.tsx, components/amassa/agenda/folha-baixa-do-evento.tsx</files>
  <behavior>
    Regra pura `lib/agenda/baixa-do-evento.ts` (sem React, sem `@/db`, sem relógio; `hoje` por argumento), em `tests/unit/agenda-baixa-do-evento.test.ts`:
    - eventoAceitaBaixa (D-01, DP-01, DP-13), hoje = 2026-12-11: avulsa com ficha em 2026-12-11 → true; avulsa com ficha em 2026-12-01 → true; avulsa com ficha em 2026-12-12 → false; avulsa sem ficha → false; contratado sem ficha em 2026-12-10 → true; turma → false; fechado → false; cancelado → false; já com baixa → false
    - faltaDarBaixa (DP-09): a mesma regra, mas só data ANTERIOR a hoje (2026-12-11 → false; 2026-12-10 → true)
    - pessoasSugeridas (D-02): avulsa com 3 "veio" e 1 "faltou" → 3; avulsa sem marcação → 0; contratado com 12 convidados → 12
    - sugestaoDaBaixa (D-03, D-04, DP-05) com uma cópia de dois materiais (argila 500 milésimos-de-kg por pessoa, consumível; pincel 1 un por pessoa, durável, usos 20, custoPorPessoa 25) e dois custos (monitora R$ 80,00 por evento; lanche R$ 5,00 por pessoa), 6 pessoas: materiais = só a argila com quantidadeMilesimos 3000; duraveis = pincel com parteCentavos 150; custos = monitora 8000 e lanche 3000, na ordem da cópia; 0 pessoas → argila 0 e lanche 0, monitora 8000; cópia nula → listas vazias
    - parteDosDuraveisCentavos: a soma acima (150 com 6 pessoas; 0 sem durável)
    - notaDaBaixa("Aquarela de inverno", "2026-12-10") = "Aquarela de inverno · 10/12"; título de 200 caracteres → resultado com no máximo 160 pontos de código e o sufixo da data inteiro
    - descricaoDaContaDoEvento("Monitora", "Aquarela de inverno", "2026-12-10", limite) termina em "— Aquarela de inverno, 10/12/2026" e respeita o limite
    Esquema `esquemaDarBaixa` (`tests/unit/agenda-esquemas-fichas.test.ts`):
    - eventoId uuid; pessoas inteiro 0..999 (1000 recusado com frase no campo "pessoas"); materiais [{ itemId uuid, quantidade texto → milésimos > 0 pelo parser do Estoque }] até 40; custos [{ descricao aparada 1..120, valor pela conversão de dinheiro já usada nas fichas, > 0 }] até 30; listas vazias aceitas (evento sem material nem custo); quantidade "0" recusada com frase na linha; 41 materiais recusado; chaveDeEnvio uuid opcional
  </behavior>
  <action>
    **Banco (D-10; DP-01..DP-04).** Em `db/schema.ts`: em `eventos`, `baixaEm`, `baixaPor` (→ `usuarios.id`), `pessoasVieram` e os 4 checks da DP-01 (todo check que cita `contratado` compara `${tabela.tipo}::text`); em `movimentacoesEstoque`, `eventoId` com referência preguiçosa, o check e o índice da DP-02 (comentário no molde do `usoLivreId`); a tabela nova `despesasDoEvento` da DP-03 (comentário: uma linha por conta lançada pela baixa; a correção no Caixa herda o vínculo); o check de `categorias` com a lista da DP-04 e o comentário de `chaveDoSistema` citando `custos_evento`. Gere com `npm run db:generate -- --name baixa-de-eventos` → `0039_baixa-de-eventos.sql` + snapshot + journal, e acrescente à mão: o cabeçalho (molde 0036/0038: "Vem depois da 0038", o que faz, uma frase por item, por que é automática pelo detector, o que acontece se o app subir sem ela — a folha do evento lê colunas que não existem; `/api/health/baixa-eventos` 503 —, desfazer), o grant/revoke da DP-03 e o dado da categoria (adotar → criar, idempotente, molde 0036). Confira no SQL que `contratado` só aparece em comparação `::text`.

    **Saúde e prova (D-10).** `app/api/health/baixa-eventos/route.ts` no molde de `eventos-ficha`/`esmaltacao`: `select … limit(1)` de `eventos.baixaEm` e `pessoasVieram`, de `movimentacoesEstoque.eventoId`, de `despesasDoEvento.documentoId`, e a categoria de chave `custos_evento` (ausente → 503); motivo fixo "a baixa de eventos não está no banco — a migração 0039 foi aplicada?". Rota em `tests/unit/arvore-de-rotas.test.ts`; última tag `0039_baixa-de-eventos` em `conferir-migracoes-da-imagem.test.ts`; caso "a 0039_baixa-de-eventos.sql é automática" em `migracoes-pendentes.test.ts` (`{ destrutiva: false, motivos: [] }`, comentário: ADD COLUMN, CREATE TABLE, CREATE INDEX, ADD/DROP do check que só cresce, INSERT/UPDATE que preenche — nada apaga). `scripts/testar-migracoes.mjs`: `despesas_do_evento` em `TABELAS_ESPERADAS`; no detector, a 0039 em TODAS as listas de pendentes, o caso "parado na 0038 → só a 0039, automática", o "(d) parado na 0039 → nenhuma" e as contagens do comentário; função nova `conferirBaixaDeEventos` (molde `conferirEventosPelaFicha`, como `amassa_app` depois do commit) que prova: as colunas e a tabela; baixa completa em avulsa com ficha entra; baixa sem `baixa_por` → 23514; baixa em avulsa sem ficha → 23514; baixa em evento cancelado → 23514; `pessoas_vieram` 1000 → 23514; saída manual destino `cafeteria` com `evento_id` → 23514; destino `aula` com `evento_id` entra; o mesmo `documento_id` duas vezes em `despesas_do_evento` → 23505; `delete` em `despesas_do_evento` como `amassa_app` → 42501; exatamente uma categoria com chave `custos_evento`, custo · espaço. Chame-a junto das outras conferências. `db/limpeza/limpeza-geral.sql`: `despesas_do_evento` nas três listas (APAGA, junto de `eventos`/`documentos`) e a linha da 0039 no histórico do cabeçalho; `scripts/provar-limpeza-geral.mjs`: a consulta da rota nova (como a guo fez com `eventos-ficha`).

    **Estoque (DP-02).** `PedidoDeMovimentacao.eventoId?`; `pedidoDeSaidaManual` aceita `eventoId` e só o mantém com destino `aula` (outro destino com `eventoId` → `RangeError`, como o uso livre); `gravarMovimentacoes` grava `eventoId: pedido.eventoId ?? null`. Se existir teste unitário de `pedidos.ts`, um caso para o `eventoId`.

    **Regra pura e esquema (D-01..D-04; DP-05, DP-09, DP-13).** `lib/agenda/baixa-do-evento.ts` com os tipos e funções do `<behavior>` (importa só tipos de `evento-pela-ficha.ts` e funções puras de `ficha-evento.ts`/`lib/producao/calendario.ts`). `esquemaDarBaixa` em `lib/agenda/esquemas-fichas.ts`, reusando o parser de milésimos do Estoque e o de dinheiro que as fichas já usam. Frases (botão "Aconteceu: dar baixa", títulos, rótulos, a confirmação da DP-07, a linha da DP-06, a dos duráveis, recusas: já baixado, data não chegou, evento cancelado, não aceita baixa, categoria ausente, a de cancelar depois da baixa) em `lib/agenda/textos-fichas.ts`. Escreva os testes antes e veja-os falhar.

    **Gravação e ação (D-03..D-05; DP-01, DP-06, DP-12).** `lib/agenda/gravacao.ts`: `travarEvento` passa a devolver também `fichaEventoId`, `titulo` e `baixaEm` (aditivo); `baixarMaterialDoEvento(tx, evento, materiais, registradoPor)` no molde de `baixarMaterialDoUso` (sem preço de venda — nada é cobrado), com `pedidoDeSaidaManual({ destino: "aula", eventoId, nota: notaDaBaixa(…) })`. Arquivo novo `lib/agenda/acoes-baixa.ts` (`"use server"`, reexportado em `lib/agenda/acoes.ts`): 1ª linha `const usuario = await exigirUsuario();`; Zod → resultado com `campos`; `umaVezPorEnvio(chaveDoEnvio(usuario.id, "darBaixaNoEvento", …))`. FORA da transação: `hoje = hojeEmBrasilia(new Date())`, `obterConfiguracaoFinanceira()` (data do saldo inicial), o id da categoria pela chave (DP-04). NA transação: `travarEvento` → sumiu / cancelado / `!eventoAceitaBaixa` / data depois de hoje / `baixaEm` preenchida → `RecusaDaAgenda` com a frase certa; `update eventos set baixa_em = now(), baixa_por, pessoas_vieram where id and baixa_em is null returning` (nenhuma linha → recusa "já teve baixa"); `baixarMaterialDoEvento`; para cada custo, `conferirParcelas` + `gravarDespesa` (DP-06) + insert em `despesas_do_evento`. `RecusaDaAgenda` → frase; outro erro → log com `codigoDoErroPostgres` + "Não deu para dar baixa agora. Nada foi gravado — tente de novo." (23514 de `eventos_baixa_*` também vira a frase de "já teve baixa"/"cancelado"). Depois: `revalidarTelasDaAgenda({ publico: false })` e `revalidatePath` de `/financeiro`, `/estoque` e `/` por `rotaDeGestao`. Devolve `{ movimentos: n, contas: [{ numero, valorCentavos }] }`.

    **Leitura e folha (D-01..D-06).** `obterEvento` (e `EventoCarregado`) ganha `baixa`: `null` quando o evento não aceita baixa ou a data não chegou; `{ estado: "aberta", pessoasSugeridas, copia, itensDoEstoque }` (itens ativos com estoque próprio — id, nome, unidade, saldo — de `listarSaldosDaRequisicao`, só neste estado); `{ estado: "feita", baixaEm, pessoasVieram }` (a Tarefa 2 acrescenta o resultado). Contar "veio" pelas inscrições do evento. `folha-evento.tsx`: com `baixa.estado === "aberta"`, botão "Aconteceu: dar baixa" (44px, testid `abrir-baixa`) abaixo de `FichaETema`; com "feita", a linha "Baixa feita em dd/mm · {N} pessoas" (testid `baixa-feita`). Componente novo `folha-baixa-do-evento.tsx` (diálogo de tela toda no celular, `max-w-lg` no `md`, molde das folhas da Agenda; chave de envio gerada ao abrir): "Quantas pessoas vieram" (inteiro, 16px; mudar recalcula as linhas ainda não editadas à mão, por `sugestaoDaBaixa`); "Material" — linha por item (nome, quantidade com a unidade, botão remover com `aria-label="Remover {nome}"`), "Acrescentar item do Estoque" (select dos `itensDoEstoque` com o nome e a unidade), a linha dos duráveis da DP-05, estado vazio "A ficha não tem material — acrescente se usou algum"; "Outros custos" — linha por custo (descrição, valor editável, remover), "Custo avulso" (descrição + valor), estado vazio, a frase da DP-06; rodapé "Dar baixa" → passo de confirmação com a frase da DP-07 e o resumo ("Sai do Estoque: N materiais. Entram no Caixa: M contas a pagar, R$ total, vencendo hoje.") → "Confirmar baixa"; enviando: botão desabilitado com "Dando baixa…"; erro por campo com foco no primeiro; recusa do servidor em linha, em linguagem humana; sucesso fecha, toast "Baixa feita: N materiais no Estoque e M contas no Caixa" e `router.refresh()`. Inputs 16px (`CLASSE_DO_CAMPO_DA_AGENDA`), alvos 44px, navegação por teclado. Commits: `test(agenda): …` (vermelho) e `feat(agenda): …`, ou um só se escritos juntos (registre no SUMMARY).
  </action>
  <verify>
    <automated>npx vitest run tests/unit/agenda-baixa-do-evento.test.ts tests/unit/agenda-esquemas-fichas.test.ts tests/unit/agenda-evento-pela-ficha.test.ts tests/unit/agenda-ficha-evento.test.ts tests/unit/agenda-paridade.test.ts tests/unit/migracoes-pendentes.test.ts tests/unit/conferir-migracoes-da-imagem.test.ts tests/unit/arvore-de-rotas.test.ts && npx tsc --noEmit && npm run lint && npm run verificar-acoes && npm run test:migracoes && grep -c "exigirUsuario()" lib/agenda/acoes-baixa.ts</automated>
  </verify>
  <done>Testes do `<behavior>` verdes; `tsc`, lint e `verificar-acoes` limpos (a ação nova com `exigirUsuario()` na 1ª linha); `test:migracoes` termina em "Todas as afirmações passaram." com a 0039 automática no detector e `conferirBaixaDeEventos` verde; na folha de uma aula pela ficha com data chegada aparece "Aconteceu: dar baixa", a folha da baixa sugere pessoas, material e custos, e confirmar grava evento + saídas do Estoque + contas a pagar numa transação; a segunda tentativa é recusada. `db:migrate` NÃO rodado (fica com o orquestrador).</done>
</task>

<task type="auto" tdd="true">
  <name>Tarefa 2: Previsto × realizado, pendências no Início, Números por tipo, cancelar e Corrigir</name>
  <files>lib/agenda/baixa-do-evento.ts, tests/unit/agenda-baixa-do-evento.test.ts, lib/agenda/consultas-baixa.ts, lib/agenda/consultas.ts, lib/agenda/consultas-semana.ts, lib/agenda/consultas-inicio.ts, lib/agenda/acoes-datas.ts, lib/agenda/numeros.ts, lib/financeiro/gravacao.ts, components/amassa/agenda/resultado-do-evento.tsx, components/amassa/agenda/folha-evento.tsx, components/amassa/agenda/numeros-da-agenda.tsx, components/amassa/inicio/bloco-agenda-de-hoje.tsx, app/gestao/(app)/agenda/page.tsx</files>
  <behavior>
    - previstoXRealizado (D-07, DP-10) com cópia cujo previsto é { pessoas 8, receita 40000, material 4000, outros 8000, taxa 0, sobra 28000 } e realizado { pessoas 6, receita 30000, taxa 0, materialBaixado 2700, parteDosDuraveis 150, despesas 9000 }: linhas pessoas 8→6, receita 40000→30000, material 4000→2850, outros 8000→9000, taxa 0→0, sobra 28000→18150; sobra por pessoa 3500→3025; diferença de cada linha = realizado − previsto
    - com 0 pessoas que vieram: sobra por pessoa realizada null ("—"), sem divisão por zero
    - cópia nula (contratado sem ficha): previsto null em todas as linhas, realizado calculado igual
    - taxa realizada entra no custo: receita 30000, taxa 1050 → sobra cai 1050
    - resultadoPorTipoDoMes (D-09, DP-11): três eventos (aula_avulsa com 6 pessoas, receita 30000, custos 11850; aula_avulsa com 4 pessoas, receita 20000, custos 5000; contratado sem ficha com 12 pessoas, receita 90000, custos 20000) → linhas na ordem de TIPOS_DE_FICHA_EVENTO: aula_avulsa { eventos 2, pessoas 10, receita 50000, custos 16850, sobra 33150 }, evento_contratado { eventos 1, pessoas 12, receita 90000, custos 20000, sobra 70000 }; tipos sem evento não aparecem; total { eventos 3, pessoas 22, receita 140000, custos 36850, sobra 103150 }; lista vazia → linhas [] e total zerado
  </behavior>
  <action>
    **Regra pura (D-07, D-09; DP-10, DP-11).** Em `lib/agenda/baixa-do-evento.ts`: `RealizadoDoEvento` (pessoas, receita, aReceber, taxa, materialBaixado, despesas, contasCanceladas), `previstoXRealizado({ copia, realizado })` → linhas { chave, previsto | null, realizado, diferenca | null } + por pessoa, e `resultadoPorTipoDoMes(eventos)` → { linhas, total }. Testes do `<behavior>` antes.

    **Consulta do realizado (DP-10).** Arquivo novo `lib/agenda/consultas-baixa.ts` (servidor, sem diretiva; quem chama já passou por `exigirUsuario()`): `resultadosDosEventos(ids)` → `Map<id, RealizadoDoEvento & { materiais: { nome, quantidadeMilesimos, unidade, valorCentavos }[]; contas: { documentoId, numero, descricao, valorCentavos, cancelada, paga }[] }>`, uma consulta por fonte, todas por `inArray`: (1) vendas — documentos distintos das inscrições dos eventos ∪ `eventos.documento_id`, não cancelados, com Σ das parcelas e Σ `taxaEmCentavos` das parcelas com taxa; (2) "ainda em A receber" — inscrições cobradas, sem venda, não dispensadas; (3) saídas com `evento_id` (Σ |valor| e as linhas com o nome do item); (4) contas por `despesas_do_evento` ⨝ `documentos` ⨝ parcelas (cancelada = `cancelado_em` não nulo; paga = todas as parcelas com `pago_em`). `eventosComBaixaDoMes(mes, hoje)` → os eventos do dia 1 a hoje com `baixa_em`, não cancelados (tipo, cópia, pessoas) + `resultadosDosEventos`. Reexporte o que as páginas usam em `lib/agenda/consultas.ts` se for o padrão.

    **Folha do evento (D-07).** `obterEvento`: no estado "feita", acrescente `resultado` (de `previstoXRealizado`), `materiais` e `contas`. Componente novo `resultado-do-evento.tsx` (testid `resultado-do-evento`): tabela "Previsto × realizado" com Pessoas, Receita, Material (com a parte dos duráveis numa sub-linha), Outros custos, Taxa do cartão, Sobra, Sobra por pessoa — colunas Previsto | Realizado | Diferença (diferença negativa da sobra em destaque de alerta com contraste AA, nunca só pela cor: sinal "−"); nota "Ainda em A receber: R$ X" quando houver; lista curta do que saiu do Estoque e das contas lançadas ("conta nº {n} · R$ X · a pagar/paga/cancelada no Caixa", link para o Caixa como `detalhe-contratado.tsx` faz com a venda); sem ficha, a frase da DP-10. Valores pelo formatador de dinheiro do Financeiro. `folha-evento.tsx` mostra o bloco no estado "feita" e esconde "Cancelar esta data" (DP-07).

    **Cancelar depois da baixa (DP-07).** `cancelarData` (`lib/agenda/acoes-datas.ts`), sob a trava do evento: `baixaEm` preenchida → recusa com a frase de `textos-fichas.ts`, nada gravado.

    **Corrigir no Caixa (DP-08).** Em `lancarCorrecaoNaTransacao` (`lib/financeiro/gravacao.ts`): leia (sem trava, como as outras origens) o vínculo da original em `despesas_do_evento`; depois de `gravarNova`, se havia vínculo, insira `{ documentoId: nova.id, eventoId }`. Não acrescente `despesas_do_evento` às origens que recusam a correção nem a `origensDaAgendaEDasQueimas`. Comentário citando a DP-08.

    **Pendências no Início (D-08, DP-09).** `agendaDeHoje` (`consultas-inicio.ts`) devolve também `faltaDarBaixa: { itens: { id, titulo, data, tipo }[]; total }` (filtro da DP-09 em SQL, ordenado por data desc, limite 5, mais um `count`), conferido pela mesma regra de `faltaDarBaixa` do puro (o SQL espelha o puro; comentário dizendo isso). `bloco-agenda-de-hoje.tsx`: sub-bloco "Falta dar baixa" (testid `inicio-falta-baixa`, linhas `inicio-falta-baixa-linha` com `data-id`, `min-h-[44px]`, foco visível), cada linha com o link da DP-09 (`segundaDaSemana` da data), "e mais N" quando `total > 5`; nada aparece sem pendência.

    **Números por tipo (D-09, DP-11).** `page.tsx` (`NumerosCarregados`): em paralelo com `dadosDosNumeros`, `eventosComBaixaDoMes(mes, hoje)` → `resultadoPorTipoDoMes` → prop nova `eventosDoMes` de `NumerosDaAgenda`. `numeros-da-agenda.tsx`: bloco "Eventos com baixa" (testid `numeros-eventos`) — tabela por tipo (rótulo do tipo de ficha de `textos-fichas.ts`) com Eventos, Pessoas, Receita, Custos lançados, Sobra e a linha Total; estado vazio "Nenhum evento com baixa neste mês"; nota curta "Só eventos com baixa feita, do dia 1 até hoje. Custos = material baixado, parte dos duráveis, contas lançadas e taxa do cartão."; no celular, a tabela rola na horizontal sem quebrar a página. Atualize o cabeçalho de `lib/agenda/numeros.ts` e o comentário do componente (DP-11, preservando a frase do §8 com "*Até a quick 261211-jgz:*"). Commit `feat(agenda): previsto × realizado, pendências de baixa e Números por tipo de evento`.
  </action>
  <verify>
    <automated>npx vitest run tests/unit/agenda-baixa-do-evento.test.ts tests/unit/agenda-numeros.test.ts tests/unit/financeiro-correcao.test.ts tests/unit/site-isolamento.test.ts && npx tsc --noEmit && npm run lint && npm run verificar-acoes</automated>
  </verify>
  <done>Testes do `<behavior>` verdes e `agenda-numeros.test.ts` intacto; `tsc`, lint e `verificar-acoes` limpos; a folha de um evento baixado mostra previsto × realizado com o que saiu do Estoque e as contas; "Cancelar esta data" some depois da baixa e o servidor recusa; a conta corrigida no Caixa continua ligada ao evento; o Início lista "Falta dar baixa" com link para a folha; Números mostra o bloco "Eventos com baixa" por tipo, com estado vazio.</done>
</task>

<task type="auto">
  <name>Tarefa 3: Demonstração local, e2e (preparado, não rodado) e documentos de estado</name>
  <files>scripts/semear-demo.ts, tests/e2e/baixa-do-evento.spec.ts, tests/e2e/apoio/semear-fichas.ts, .planning/STATE.md, .planning/PROXIMA-SESSAO.md, .planning/ideias/eventos-fichas-e-portfolio.md</files>
  <action>
    **Demo local (D-11; dados inventados).** Em `scripts/semear-demo.ts`, depois de `criarEventosPelaFicha()`: (a) uma aula avulsa PASSADA (alguns dias antes de hoje) lançada pela ficha de aquarela da demo, com tema inventado, inscrições de clientes inventados da demo com presença "veio"/"faltou" e vendas pelo caminho de venda que o semeador já usa, e a baixa FEITA: `baixa_em`/`baixa_por`/`pessoas_vieram`, uma saída por material consumível da cópia (quantidades de `sugestaoDaBaixa`, valor pelo `valorarMovimento` em memória do semeador, destino `aula`, área espaço, `evento_id`, nota de `notaDaBaixa`) e as contas dos custos da cópia pelo caminho de despesa que o semeador já usa (categoria pela chave `custos_evento`, uma parcela em aberto vencendo no dia da baixa) com as linhas de `despesas_do_evento`; (b) um evento contratado PASSADO sem baixa (cliente inventado, venda de uma vez, cópia por `copiaDaFicha()`), que aparece em "Falta dar baixa". A cópia sai SEMPRE de `copiaDaFicha()` e as sugestões de `sugestaoDaBaixa()`, nunca de JSON à mão. Atualize o resumo final (eventos com baixa / sem baixa). **Não rode o semeador** (o orquestrador roda `npm run db:migrate` e `npm run semear-demo -- --limpar` depois); confira só que compila (`tsc`).

    **e2e (D-12; um arquivo, um `--grep`).** `tests/e2e/baixa-do-evento.spec.ts` com `test.describe("baixa do evento", …)`, login e nomes únicos no molde de `eventos-pela-ficha.spec.ts`; datas por `hojeNoAtelie()` (nunca `toISOString()` como hoje), em dias PASSADOS reservados a este arquivo e fora do mês corrente (ex.: hoje − (40 + caso×4 + índice do projeto)), para não mexer nos testes `@vazio-historico` nem nos Números do mês. Estenda `tests/e2e/apoio/semear-fichas.ts` com `semearEventoPelaFichaNoPassado({ data, fichaId, … })` (insere a avulsa com ficha, `copia_da_ficha` por `copiaDaFicha()` e N inscrições com presença "veio" — reuse os auxiliares de `semear-agenda.ts`) e leitores `movimentosDoEvento(id)`, `contasDoEvento(id)` (documento, tipo, parcelas em aberto, vencimento) e `baixaDoEvento(id)`. Testes: (a) **dar baixa** — semeie material consumível com custo (`semearMaterialDeAula`), uma ficha por pessoa com esse material e um custo por evento, e uma aula passada pela ficha com 2 "veio"; abra a folha do evento em DUAS páginas do mesmo contexto (`/gestao/agenda?semana={segunda}&evento={id}`), nas duas clique "Aconteceu: dar baixa"; na primeira confira pessoas = 2 e a quantidade sugerida = por pessoa × 2, acrescente o custo avulso "Transporte" R$ 30,00, "Dar baixa" → "Confirmar baixa" → toast; pelo banco: 1 saída com `evento_id` e destino `aula`, 2 contas (custo da ficha + Transporte) tipo despesa, parcela em aberto vencendo hoje, ligadas em `despesas_do_evento`, `pessoas_vieram` = 2; a folha mostra `resultado-do-evento` com Previsto e Realizado e não mostra "Cancelar esta data"; na SEGUNDA página "Dar baixa" → "Confirmar baixa" mostra a frase de "já teve baixa" e o banco continua com 1 saída e 2 contas; (b) **pendente** — uma aula passada pela ficha sem baixa aparece em `/gestao` dentro de `inicio-falta-baixa` com o título, e o link abre a folha com "Aconteceu: dar baixa".

    **PARE antes do e2e.** Não rode `npm run test:e2e` (o servidor do Theo está na 3000; o orquestrador o para, roda e religa). Leia os títulos dos `describe` tocados e escreva no SUMMARY o comando único que o orquestrador deve rodar, que é: `npm run test:e2e -- --grep "baixa do evento|eventos pela ficha|agenda cancelamento|agenda numeros|inicio agenda de hoje"` (ajuste se um título for outro). Registre no SUMMARY que o e2e ficou para o orquestrador.

    **Fechamento.** `npm run verificar` com exit 0 (lint, tsc, verificar-acoes, unitários, `test:migracoes`). Documentos de estado à mão (os gsd-tools estragam o STATE): `.planning/STATE.md`, `.planning/PROXIMA-SESSAO.md` (entrega 3 feita no `main` local, NÃO publicada; 0039 automática pelo detector; `db:migrate`/`semear-demo` locais e o e2e com o orquestrador; falta o "pode" do Theo para o push das entregas 2 e 3; próxima: entrega 4) e a linha de estado de `.planning/ideias/eventos-fichas-e-portfolio.md` (preservando a anterior com "*Até a quick 261211-jgz esta linha dizia:*"). Toda afirmação nova com a evidência: `git log origin/main..main`, `gh run list` (o `gh` fica em `/c/Program Files/GitHub CLI`, fora do PATH do Bash) e `curl -s -o /dev/null -w "%{http_code}" https://amuleto.art.br/api/health/baixa-eventos` (esperado 404 enquanto não publicado). Se `ESTADO-ATUAL.md`, `Claude outputs/RETOMAR-AQUI.md` e `Claude outputs/FILA-DO-CODE.md` existirem no caminho que o `PROXIMA-SESSAO.md` indica, atualize-os também (a fila pede ✅ com data). **Sem push.** Commits: `chore(quick-261211-jgz): demonstração local com baixa de eventos` e `test(agenda): e2e da baixa do evento`; o de docs fica com o orquestrador junto do SUMMARY.
  </action>
  <verify>
    <automated>npm run verificar</automated>
  </verify>
  <done>`npm run verificar` exit 0; `tests/e2e/baixa-do-evento.spec.ts` escrito com (a) e (b) e o comando único do e2e registrado no SUMMARY para o orquestrador (NÃO rodado pelo executor); a demo tem a aula passada com baixa e o contratado passado sem baixa, com cópia e sugestões dos módulos puros (semeador NÃO rodado); STATE, PROXIMA-SESSAO e a ideia dizem "entrega 3 no main local, não publicada", com a evidência medida; nada foi enviado ao GitHub.</done>
</task>

</tasks>

## Cobertura do pedido

| Item do pedido | Onde |
|---|---|
| Botão "Aconteceu: dar baixa" (ficha/contratado, data chegada, não cancelado) | Tarefa 1 (D-01, DP-13) |
| Pessoas: presenças / convidados, editável | Tarefa 1 (D-02) |
| Material da cópia × pessoas, editar, remover, acrescentar item; baixa pela máquina do Estoque ligada ao evento | Tarefa 1 (D-03, DP-02, DP-12) |
| Duráveis | Tarefa 1 (DP-05: não baixam; parte entra no realizado) |
| Outros custos + custo avulso → despesas a pagar pela máquina do Financeiro; categoria; vencimento; Pix; "já paguei" | Tarefa 1 (D-04, DP-04, DP-06: sem "já paguei") |
| Uma vez, atômico, idempotente (segundo clique / segunda aba) | Tarefa 1 (D-05, DP-01) + e2e (a) |
| Desfazer | Tarefa 1 (DP-07: não oferecido, dito antes de confirmar) + Tarefa 2 (cancelar recusado) |
| Previsto × realizado na folha, módulo puro testado | Tarefa 2 (D-07, DP-10) |
| Pendências de baixa | Tarefa 2 (D-08, DP-09: Início, bloco Agenda de hoje) |
| Números por tipo de evento no mês, só com baixa | Tarefa 2 (D-09, DP-11) |
| Corrigir/cancelar as contas no Caixa | Tarefa 2 (DP-08) |
| Migração 0039, `/api/health/baixa-eventos`, test:migracoes, detector, limpeza, TABELAS_ESPERADAS | Tarefa 1 (D-10) |
| Demo: aula passada com baixa; contratado passado sem baixa | Tarefa 3 (D-11) |
| e2e de um `--grep` | Tarefa 3 (D-12; rodado pelo orquestrador) |
| Sem push; sem `db:migrate`/`semear-demo` pelo executor; parar antes do e2e | Limites do executor + Tarefa 3 |

Adiado (não é lacuna): entrega 4 (portfólio).

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| navegador → Server Actions (`darBaixaNoEvento`, `cancelarData`) | entrada não confiável: id do evento, pessoas, itens e quantidades, descrições e valores |
| Agenda → Estoque (`gravarMovimentacoes`) | a Agenda tira material do livro; destino, área e vínculo não podem vir do navegador |
| Agenda → Financeiro (`gravarDespesa`) | a Agenda cria contas a pagar; categoria, datas e forma não podem vir do navegador |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-jgz-01 | Elevation | `lib/agenda/acoes-baixa.ts` | high | mitigate | `exigirUsuario()` na 1ª linha; `verificar-acoes` confere; o índice `acoes.ts` só reexporta |
| T-jgz-02 | Tampering | itens, quantidades, valores forjados | medium | mitigate | Zod no servidor (uuid, faixas, > 0, até 40/30 linhas); itens relidos sob trava (existe, ativo, estoque próprio); destino `aula`, área por `areaDoDestino`, categoria pela chave, data, vencimento e forma decididos no servidor |
| T-jgz-03 | Repudiation/Integrity | baixa em dobro (duas abas, resposta perdida) | high | mitigate | trava do evento + `update … where baixa_em is null` + check `eventos_baixa_completa` + `umaVezPorEnvio`; tudo numa transação; e2e (a) com duas páginas |
| T-jgz-04 | Tampering | evento inelegível ou futuro | medium | mitigate | `eventoAceitaBaixa` com `hoje` do servidor sob a trava + check `eventos_baixa_so_pela_ficha_ou_contratado` |
| T-jgz-05 | Integrity | cancelar evento já baixado | medium | mitigate | `cancelarData` recusa sob a trava + check `eventos_baixa_nao_cancelada` |
| T-jgz-06 | Integrity | conta corrigida no Caixa perde o evento | low | mitigate | a correção herda o vínculo em `despesas_do_evento` na mesma transação (DP-08) |
| T-jgz-07 | Information disclosure | dinheiro na aba Números | low | accept | tela interna atrás de `exigirUsuario()` na página; o site não lê nada disso (`site-isolamento.test.ts` verde) |
| T-jgz-08 | Integrity | migração no pipeline | medium | mitigate | 0039 só aditiva (detector automático no unitário e no `test:migracoes`); `contratado` só comparado como texto; o vínculo não aceita `delete`/`update` do `amassa_app` |
| T-jgz-09 | Information disclosure | `/api/health/baixa-eventos` | low | accept | corpo só `{ status }` e motivo fixo, como as vizinhas; erro do Postgres só no log |
</threat_model>

<verification>
- `npm run verificar` exit 0 (lint, `tsc --noEmit`, `verificar-acoes`, unitários, `test:migracoes`).
- `classificarSql(0039)` = `{ destrutiva: false, motivos: [] }`; detector: parado na 0038 → só a 0039.
- e2e (pelo orquestrador, com o servidor do Theo parado): `npm run test:e2e -- --grep "baixa do evento|eventos pela ficha|agenda cancelamento|agenda numeros|inicio agenda de hoje"` — uma invocação.
- Banco local (pelo orquestrador): `npm run db:migrate` aplica 0038 e 0039; `npm run semear-demo -- --limpar` termina com a aula baixada e o contratado pendente no resumo.
- Produção só leitura: `git log origin/main..main` lista os commits locais; `/api/health/baixa-eventos` = 404 enquanto não publicado.
</verification>

<success_criteria>
- Um evento pela ficha (ou contratado) com a data chegada recebe a baixa: material sai do Estoque ligado ao evento, custos viram contas a pagar no Caixa, tudo numa transação e uma vez só.
- A folha diz antes que a baixa não se desfaz e onde corrigir; depois dela, mostra previsto × realizado e não deixa cancelar a data.
- Eventos passados sem baixa aparecem em "Falta dar baixa" no Início.
- Números mostra o resultado do mês por tipo de evento, só com eventos baixados.
- A migração 0039 é automática pelo detector e provada; nada foi publicado.
</success_criteria>

<output>
Criar `.planning/quick/261211-jgz-aconteceu-baixa-do-evento-custos-no-caix/261211-jgz-SUMMARY.md` ao terminar
(commits, decisões tomadas de fato, desvios, comandos rodados com resultado, o comando do e2e deixado para o
orquestrador, evidência do estado de produção).
</output>
