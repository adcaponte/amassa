import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

import type { CopiaDaFicha } from "../lib/agenda/evento-pela-ficha";

// Tabela deliberadamente mínima: existe apenas para provar que `drizzle-kit generate`
// produz uma migração real e que `/api/health` consegue fazer uma consulta real ao
// Postgres. Nenhuma tabela de produto é modelada nesta fase — isso é Fase 2 em diante.
export const verificacaoInfraestrutura = pgTable("verificacao_infraestrutura", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  nota: text("nota"),
});

// Um único papel hoje ("gestor"), deliberadamente — ver 02-MODELO-DE-DADOS.md §0 sobre por
// que adicionar um valor no futuro precisa de uma migração isolada com `alter type`.
export const papelUsuario = pgEnum("papel_usuario", ["gestor"]);

// A tabela de contas do sistema. Criação e redefinição de senha só por linha de comando
// (`scripts/criar-usuario.ts`) — não existe tela de cadastro. Desativar é `ativo = false`;
// nenhum caminho de código apaga uma linha desta tabela (AUTH-09, provado em
// `tests/unit/auth-borda.test.ts`).
export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    // Unicidade pelo índice funcional abaixo, não por restrição de coluna — a comparação
    // precisa ignorar caixa (ver `usuarios_email_idx`).
    email: text("email").notNull(),
    senhaHash: text("senha_hash").notNull(),
    papel: papelUsuario("papel").notNull().default("gestor"),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    uniqueIndex("usuarios_email_idx").on(sql`lower(${tabela.email})`),
    check("usuarios_nome_comprimento", sql`length(trim(${tabela.nome})) between 2 and 120`),
  ],
);

// Uma linha por execução do script `backup.sh` (01-ARQUITETURA.md §9) — `/api/health/backup`
// lê sempre a última, nunca a última bem-sucedida, para que um backup que falhou ontem
// apareça como falha hoje, não sumir atrás do sucesso de anteontem.
//
// Deliberadamente SEM `atualizado_em` e SEM trigger: esta tabela só recebe INSERT, cada
// execução é uma linha nova e nenhuma linha é alterada depois de escrita — a mesma exceção
// que `02-MODELO-DE-DADOS.md` §0 abre para `movimentacoes_estoque`.
export const execucoesBackup = pgTable(
  "execucoes_backup",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    // Momento da execução, não uma data civil — por isso timestamptz com o instante atual,
    // nunca hoje_brasilia() (que devolve `date`).
    quando: timestamp("quando", { withTimezone: true }).notNull().defaultNow(),
    sucesso: boolean("sucesso").notNull(),
    // Nulo quando a execução falhou antes de gerar arquivo — não tem tamanho para relatar.
    bytes: bigint("bytes", { mode: "number" }),
    // Padrão pessimista deliberado: um registro escrito pela metade (processo interrompido
    // entre o dump local e o envio externo) precisa parecer falha, nunca sucesso.
    destinoExternoOk: boolean("destino_externo_ok").notNull().default(false),
    mensagem: text("mensagem"),
    // Fase 04.5 (migração 0017, D-28): nulo significa "não houve tentativa registrada" — é o
    // que mantém as linhas escritas ANTES desta fase legíveis (o backup de fotos não existia
    // ainda). Toda execução NOVA do `backup.sh` escreve `true` ou `false`, nunca nulo — o par
    // é lido junto do dump do Postgres pela MESMA linha, sem uma segunda tabela por dataset
    // (RESEARCH.md, Pitfall 5).
    fotosBytes: bigint("fotos_bytes", { mode: "number" }),
    fotosDestinoExternoOk: boolean("fotos_destino_externo_ok"),
    // Fase 06.2 (migração 0028, D-05): o mesmo par para a pasta dos anexos dos fornecedores. Nulo
    // significa "linha anterior à fase, nenhuma tentativa registrada" — exatamente como `fotos_*`
    // acima; toda execução NOVA do `backup.sh` escreve `true` ou `false`.
    anexosBytes: bigint("anexos_bytes", { mode: "number" }),
    anexosDestinoExternoOk: boolean("anexos_destino_externo_ok"),
  },
  (tabela) => [
    // A única consulta que esta tabela recebe: a última execução, por `quando` decrescente.
    index("execucoes_backup_quando_idx").on(tabela.quando.desc()),
  ],
);

// ---------------------------------------------------------------------------------------------
// Fase 06.1 — Produção (migração 0024_producao). O redesenho das Encomendas: a ordem de produção
// deixa de ter um cronograma CALCULADO pelo calendário e passa a ter etapas MARCADAS como feitas
// (`ordem_etapas.feita_em`, a data real, decidida no servidor). A etapa atual é a primeira sem
// `feita_em`; nada aqui deduz a etapa da data (PRD-12).
//
// - D-01: a `0024` só cria, religa e grava o dado do D-02; as tabelas velhas de Encomendas
//   (`encomendas`, `encomenda_itens`, `encomenda_etapas`) e os tipos `status_encomenda` e
//   `etapa_encomenda` saíram deste arquivo no plano 06.1-14, e quem as apaga do banco é a
//   `0025_remover-encomendas`. Gerar as duas num diff só faria o `drizzle-kit` perguntar "criada
//   ou renomeada?" (06.1-RESEARCH.md, Pitfall 3).
// - D-02: orçamento aprovado e ativo com encomenda provisória ganha, NA migração, a ordem
//   "aguardando o sinal" — com o MESMO id da encomenda (bloco à mão da `0024`).
// - D-09: a `0024` e a `0025` vão na mesma publicação e são aplicadas numa sessão só de
//   `db:migrate`, pelo dono, depois de backup (Roteiro 16, plano 06.1-15).
// - D-10: os dias previstos padrão moram em `lib/producao/etapas.ts` (`DIAS_PREVISTOS_PADRAO`).
//   O bloco (b) da `0024` gravou 5/15/1/1/4/6; em 01/10/2026 o dono trocou o par para esmaltação 4
//   e queima de esmalte 1 (5/15/1/4/1/6) — a 0024 ficou como histórico (já aplicada, 0 ordens
//   convertidas em produção) e um teste fixa o texto dela.
// - Os dois vínculos que apontavam para `encomendas` (`orcamentos.encomenda_id` e
//   `movimentacoes_estoque.encomenda_id`) MANTÊM O NOME e passam a apontar para
//   `ordens_producao` — "encomenda_id" é o nome histórico do vínculo com a ordem de produção.
//   Decisão do plano 06.1-01: renomear faria o `drizzle-kit` perguntar (Pitfall 3), o destino
//   "Consumo em encomenda" do livro continua existindo com esse nome, e o Estoque, que está no
//   ar e verificado, não precisa mudar de nome de campo. Sem `on delete`: ordem não se apaga
//   (`revoke delete` das três tabelas para `amassa_app`, à mão na `0024`) — só se cancela.
//
// `etapa_producao` tem os MESMOS seis valores do antigo `etapa_encomenda`: é o que mantém os
// tokens `--color-{etapa}` de `app/globals.css` (os "NÃO ALTERAR") valendo sem tradução.
// ---------------------------------------------------------------------------------------------
export const tipoOrdem = pgEnum("tipo_ordem", ["encomenda", "casa"]);
// Quick 261211-0fm (0033): `comeca_no_biscoito` — peça comprada já em biscoito, que só passa pela
// esmaltação, pela queima de esmalte e pela entrega. `biscoito` continua sendo "termina no biscoito".
export const caminhoOrdem = pgEnum("caminho_ordem", ["completo", "biscoito", "comeca_no_biscoito"]);
export const statusOrdem = pgEnum("status_ordem", [
  "aguardando_sinal",
  "ativa",
  "concluida",
  "cancelada",
]);
export const etapaProducao = pgEnum("etapa_producao", [
  "producao",
  "secagem",
  "queima1",
  "esmaltacao",
  "queima2",
  "entrega",
]);
export const destinoExtras = pgEnum("destino_extras", ["estoque", "sem_destino"]);
// Qual material do previsto uma baixa "consumo em encomenda" cobre (a ficha diz "argila" e
// "esmalte" sem dizer qual item do estoque — a escolha é de quem dá a baixa).
export const materialDaOrdem = pgEnum("material_da_ordem", ["argila", "esmalte"]);

// A ordem de produção: encomenda (tem cliente) ou produção da casa. `inicio` nulo = aguardando o
// sinal (o prazo ainda não conta); `concluida_em` e `cancelada_em` andam junto do status — os
// `check`s abaixo fazem disso invariante do banco, não só da tela. Datas civis em `date`
// (`mode: "string"`, `YYYY-MM-DD` do banco à tela); o cancelamento é um momento (`timestamptz`).
export const ordensProducao = pgTable(
  "ordens_producao",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    // "ordem nº 9" — gerado pelo banco, nunca pela aplicação.
    numero: integer("numero").notNull().generatedAlwaysAsIdentity(),
    tipo: tipoOrdem("tipo").notNull(),
    caminho: caminhoOrdem("caminho").notNull().default("completo"),
    status: statusOrdem("status").notNull(),
    nome: text("nome").notNull(),
    clienteNome: text("cliente_nome"),
    entregaPrometida: date("entrega_prometida", { mode: "string" }),
    inicio: date("inicio", { mode: "string" }),
    concluidaEm: date("concluida_em", { mode: "string" }),
    entregaParcial: boolean("entrega_parcial").notNull().default(false),
    canceladaEm: timestamp("cancelada_em", { withTimezone: true }),
    canceladaPor: uuid("cancelada_por").references(() => usuarios.id),
    // D-07: a ordem ainda aguardando o sinal cancelada JUNTO com a venda no Caixa.
    canceladaPelaVenda: boolean("cancelada_pela_venda").notNull().default(false),
    // `set null` (como era na antiga `encomendas`): desativar/remover uma conta nunca apaga o
    // histórico.
    criadoPor: uuid("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("ordens_producao_numero_uk").on(tabela.numero),
    check(
      "ordens_producao_nome_comprimento",
      sql`length(trim(${tabela.nome})) between 1 and 120`,
    ),
    check(
      "ordens_producao_cliente_comprimento",
      sql`${tabela.clienteNome} is null or length(trim(${tabela.clienteNome})) between 1 and 160`,
    ),
    check(
      "ordens_producao_cliente_so_em_encomenda",
      sql`${tabela.tipo} = 'encomenda' or ${tabela.clienteNome} is null`,
    ),
    // Aguardando o sinal não tem início; ativa e concluída têm. A cancelada aceita os dois: a que
    // caiu ainda aguardando (D-07, "Cancelar ordem") fica sem início, a liberada guarda o dela.
    check(
      "ordens_producao_aguardando_sem_inicio",
      sql`(${tabela.status} = 'aguardando_sinal' and ${tabela.inicio} is null) or (${tabela.status} in ('ativa', 'concluida') and ${tabela.inicio} is not null) or ${tabela.status} = 'cancelada'`,
    ),
    check(
      "ordens_producao_concluida_com_data",
      sql`(${tabela.status} = 'concluida') = (${tabela.concluidaEm} is not null)`,
    ),
    check(
      "ordens_producao_cancelada_com_data",
      sql`(${tabela.status} = 'cancelada') = (${tabela.canceladaEm} is not null)`,
    ),
    check(
      "ordens_producao_cancelada_por",
      sql`${tabela.canceladaEm} is null or ${tabela.canceladaPor} is not null`,
    ),
    check(
      "ordens_producao_parcial_so_concluida",
      sql`not ${tabela.entregaParcial} or ${tabela.status} = 'concluida'`,
    ),
    check(
      "ordens_producao_pela_venda_so_cancelada",
      sql`not ${tabela.canceladaPelaVenda} or ${tabela.status} = 'cancelada'`,
    ),
    index("ordens_producao_status_idx").on(tabela.status),
    // A perda medida dos últimos 6 meses (D-08) lê por data de conclusão.
    index("ordens_producao_concluida_em_idx").on(tabela.concluidaEm),
  ],
);

// As etapas do caminho da ordem (6 no completo, 4 no que termina no biscoito), uma linha por
// etapa. `feita_em` é o dia REAL em que a etapa foi marcada como feita; `passaram` é o parcial
// informativo da etapa atual ("já passaram 30 de 40"), apagado quando ela termina. As regras que o
// banco não expressa (as feitas formam um prefixo do caminho; `feita_em` não decresce; `passaram`
// só na etapa atual) moram no módulo puro `lib/producao/` e nos testes dele.
export const ordemEtapas = pgTable(
  "ordem_etapas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    ordemId: uuid("ordem_id")
      .notNull()
      .references(() => ordensProducao.id),
    etapa: etapaProducao("etapa").notNull(),
    posicao: integer("posicao").notNull(),
    diasPrevistos: integer("dias_previstos").notNull(),
    feitaEm: date("feita_em", { mode: "string" }),
    passaram: integer("passaram"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("ordem_etapas_ordem_etapa_uk").on(tabela.ordemId, tabela.etapa),
    unique("ordem_etapas_ordem_posicao_uk").on(tabela.ordemId, tabela.posicao),
    check("ordem_etapas_posicao_faixa", sql`${tabela.posicao} between 0 and 5`),
    check("ordem_etapas_dias_previstos_faixa", sql`${tabela.diasPrevistos} between 1 and 365`),
    check(
      "ordem_etapas_passaram_nao_negativo",
      sql`${tabela.passaram} is null or ${tabela.passaram} >= 0`,
    ),
  ],
);

// Fase 4 — Contador de Queima (módulo de Fornos). SQL literal em
// amassa-plataforma/02-MODELO-DE-DADOS.md §3. Migração 0007_queimas (não 0004 — ver Desvio 1 de
// 04-01-PLAN.md: o `.planning/ROADMAP.md` nomeia a migração antes da ordem de execução ter sido
// antecipada; 0000-0006 já existem no repositório). Checkpoint 04-01/Tarefa 1: gerar agora,
// aplicar em produção só no plano de fechamento (04-07), depois de um backup, à mão.
//
// `ocorrida_em`/`ocorridaEm` é timestamptz (instante), NUNCA date (dia civil) — o oposto de
// `ordens_producao.inicio` (e da antiga `encomendas.data_inicio`): uma queima acontece num
// momento preciso do dia, não é um marco de calendário. A view de apoio `fornos_medidos` do documento fonte NÃO é criada (Desvio 2): o
// módulo puro `lib/queimas/contador.ts` já calcula nível a partir de dados carregados, e
// `lib/queimas/consultas.ts` reproduz o mesmo `left join lateral` — uma view a mais seria um
// segundo lugar com a mesma regra, fora de `TABELAS_ESPERADAS` e invisível a `test:migracoes`.
export const tipoQueima = pgEnum("tipo_queima", ["biscoito", "esmalte", "ouro"]);

// Um forno do ateliê. `limite`/`ativo` editáveis só pela página do próprio forno (D-02: não
// existe tela de cadastro dedicada — o botão do índice cria com os padrões, e o resto se edita
// depois). `onDelete: "cascade"` fica como rede para exclusão manual no banco; a aplicação nunca
// oferece apagar um forno (04-CONTEXT.md §Fora desta fase).
export const fornos = pgTable(
  "fornos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    descricao: text("descricao"),
    limite: integer("limite").notNull().default(100),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("fornos_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 80`),
    check("fornos_limite_minimo", sql`${tabela.limite} >= 10`),
  ],
);

// Uma queima registrada num forno — o fluxo de dois toques (D-04) grava uma linha aqui na hora
// do toque; "Desfazer" apaga a linha (excluirQueima), nunca o inverso. `registradoPor` é sempre
// `usuarioAtual.id` de `exigirUsuario()`, nunca aceito do cliente (T-04-02) — `set null`
// preserva a queima quando um usuário for desativado/removido no futuro.
export const queimas = pgTable(
  "queimas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    fornoId: uuid("forno_id")
      .notNull()
      .references(() => fornos.id, { onDelete: "cascade" }),
    tipo: tipoQueima("tipo").notNull(),
    ocorridaEm: timestamp("ocorrida_em", { withTimezone: true }).notNull().defaultNow(),
    registradoPor: uuid("registrado_por").references(() => usuarios.id, { onDelete: "set null" }),
    observacoes: text("observacoes"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    index("queimas_forno_data_idx").on(tabela.fornoId, tabela.ocorridaEm.desc()),
    index("queimas_data_idx").on(tabela.ocorridaEm.desc()),
  ],
);

// Fase 4.2 — Abertura do Espaço. MÓDULO TEMPORÁRIO (D-01/ABE-15): as três tabelas abaixo saem
// por inteiro, numa migração de remoção, no dia em que o espaço abrir — nenhuma delas sobrevive
// à vida útil deste módulo. O prefixo `abertura_` no nome do Postgres não é estética: é o que
// torna a remoção do plano 04.2-05 uma lista curta e inequívoca.
export const categoriaItemAbertura = pgEnum("categoria_item_abertura", [
  "moveis",
  "equipamentos",
  "material",
  "utensilios",
  "obra",
  "outros",
]);
export const formaPagamentoAbertura = pgEnum("forma_pagamento_abertura", ["vista", "prazo"]);
// Consumido pelo plano 04.2-02 (tarefas) — criado já aqui para que as três tabelas do módulo
// nasçam numa migração só, o que faz a remoção do plano 04.2-05 também ser uma só.
export const grupoTarefaAbertura = pgEnum("grupo_tarefa_abertura", [
  "obra",
  "documentacao",
  "aquisicao",
  "montagem",
  "divulgacao",
  "outros",
]);

// Um item a comprar para a abertura do espaço. Parcelas são CALCULADAS, nunca armazenadas
// linha a linha (D-05, `lib/abertura/parcelas.ts`) — esta tabela guarda só valor total, número
// de parcelas e a data da primeira. `resolvido` (D-07) é consumido a partir do plano 04.2-03.
export const aberturaItens = pgTable(
  "abertura_itens",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    categoria: categoriaItemAbertura("categoria").notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    formaPagamento: formaPagamentoAbertura("forma_pagamento").notNull(),
    parcelas: integer("parcelas").notNull().default(1),
    // Dia civil, nunca timestamptz — o dia de hoje entra sempre por argumento na aplicação,
    // calculado em America/Sao_Paulo na borda (`hojeEmBrasilia`), nunca `current_date` cru.
    primeiraParcelaEm: date("primeira_parcela_em", { mode: "string" }).notNull(),
    // Opcional (D-04/ABE-03): item pago e ainda não entregue é o pior dos dois mundos, e sem
    // esta data separada isso não aparece em lugar nenhum.
    entregaPrevistaEm: date("entrega_prevista_em", { mode: "string" }),
    resolvido: boolean("resolvido").notNull().default(false),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("abertura_itens_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    // Teto de dez milhões de reais (10^9 centavos): mantém a conta longe do limite do inteiro
    // de 32 bits e um valor acima disso é erro de digitação, não compra de ateliê.
    check(
      "abertura_itens_valor_nao_negativo",
      sql`${tabela.valorCentavos} >= 0 and ${tabela.valorCentavos} <= 1000000000`,
    ),
    // Teto de 36 parcelas (o mesmo `max` do campo do protótipo) — também a defesa de
    // disponibilidade do módulo (T-04.2-03): sem teto, um número grande no campo faria a visão
    // por mês do plano 04.2-04 desenhar milhares de linhas a partir de uma linha só do banco.
    check("abertura_itens_parcelas_no_intervalo", sql`${tabela.parcelas} between 1 and 36`),
    check(
      "abertura_itens_vista_uma_parcela",
      sql`${tabela.formaPagamento} <> 'vista' or ${tabela.parcelas} = 1`,
    ),
    check(
      "abertura_itens_prazo_duas_ou_mais",
      sql`${tabela.formaPagamento} <> 'prazo' or ${tabela.parcelas} >= 2`,
    ),
    index("abertura_itens_categoria_idx").on(tabela.categoria, tabela.nome),
  ],
);

// Uma tarefa até a inauguração (plano 04.2-02). `responsavelId`/`itemId` aceitam nulo de
// propósito: "ninguém ainda" é estado válido (D-11), e remover um item solta a tarefa em vez de
// apagá-la (D-14) — por isso `set null` nos dois, nunca `cascade`.
export const aberturaTarefas = pgTable(
  "abertura_tarefas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    descricao: text("descricao").notNull(),
    grupo: grupoTarefaAbertura("grupo").notNull(),
    prazoEm: date("prazo_em", { mode: "string" }).notNull(),
    responsavelId: uuid("responsavel_id").references(() => usuarios.id, { onDelete: "set null" }),
    itemId: uuid("item_id").references(() => aberturaItens.id, { onDelete: "set null" }),
    concluida: boolean("concluida").notNull().default(false),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "abertura_tarefas_descricao_comprimento",
      sql`length(trim(${tabela.descricao})) between 1 and 160`,
    ),
    index("abertura_tarefas_grupo_prazo_idx").on(tabela.grupo, tabela.prazoEm),
    index("abertura_tarefas_item_idx").on(tabela.itemId),
  ],
);

// A data de inauguração (D-17/ABE-14, consumida pelo plano 04.2-04). O par `unique` + `check`
// garante que a tabela nunca tem mais de uma linha. A migração NÃO semeia linha nenhuma: sem
// data definida, a leitura devolve nulo e a tela pede a data — inventar um `default` aqui seria
// gravar uma informação que ninguém deu.
export const aberturaConfiguracao = pgTable(
  "abertura_configuracao",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    linhaUnica: boolean("linha_unica").notNull().default(true),
    inauguracaoEm: date("inauguracao_em", { mode: "string" }).notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("abertura_configuracao_linha_unica_uk").on(tabela.linhaUnica),
    check("abertura_configuracao_linha_unica", sql`${tabela.linhaUnica}`),
  ],
);

// Uma manutenção zera o contador do forno *por consequência do corte de data*, nunca por
// exclusão — `queimasAcumuladas` grava o valor que o contador tinha naquele instante, para o
// histórico completo do forno continuar consultável mesmo depois do corte.
export const manutencoes = pgTable(
  "manutencoes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    fornoId: uuid("forno_id")
      .notNull()
      .references(() => fornos.id, { onDelete: "cascade" }),
    ocorridaEm: timestamp("ocorrida_em", { withTimezone: true }).notNull().defaultNow(),
    responsavel: text("responsavel"),
    observacoes: text("observacoes"),
    queimasAcumuladas: integer("queimas_acumuladas").notNull(),
    registradoPor: uuid("registrado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "manutencoes_queimas_acumuladas_nao_negativo",
      sql`${tabela.queimasAcumuladas} >= 0`,
    ),
    index("manutencoes_forno_idx").on(tabela.fornoId, tabela.ocorridaEm.desc()),
  ],
);

// Fase 4.3 — Comparador de Compras (aba dentro do módulo Abertura do Espaço, D-02). As duas
// tabelas abaixo NÃO fazem parte do módulo temporário acima, e isso é deliberado (D-03): elas
// ARQUIVAM, nunca são apagadas. Três decisões merecem comentário porque um leitor futuro vai
// estranhar:
//
// (a) `cotacoes.categoriaId` referencia `cotacaoCategorias` EM CASCATA — o oposto de
// `aberturaTarefas.itemId` (`set null`) acima. Aqui perder a categoria É perder as cotações
// dela, de propósito (D-15: a confirmação de exclusão da categoria diz quantas cotações se
// perdem antes de o usuário confirmar).
//
// (b) As duas tabelas NÃO levam o prefixo `abertura_`, ao contrário de todo o bloco anterior.
// Neste projeto esse prefixo significa "sai quando o módulo for desmontado" — e a remoção do
// módulo (`db/remocao/remover-abertura-do-espaco.sql`) varre exatamente as tabelas prefixadas.
// Estas duas são arquivadas, não apagadas (D-03), então um nome prefixado mentiria sobre o
// ciclo de vida delas e convidaria alguém a "completar" a lista de remoção por prefixo num dia
// corrido. `npm run test:migracoes` prova a sobrevivência das duas depois da remoção da
// Abertura (D-26).
//
// (c) Nenhuma chave estrangeira daqui para `aberturaItens` nem `aberturaTarefas` (D-04) — é
// isso que permite (b) sem cascata cruzada: o comparador é independente da lista de compras.
export const situacaoCotacao = pgEnum("situacao_cotacao", ["cotando", "favorito", "descartado"]);

// Uma categoria de cotação (o protótipo as chama de "tabelas"): nome e ordem de exibição, que é
// a própria ordem de criação (UI-SPEC §Assunções item 6, D-14 — sem reordenação, não é
// critério).
export const cotacaoCategorias = pgTable(
  "cotacao_categorias",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "cotacao_categorias_nome_comprimento",
      sql`length(trim(${tabela.nome})) between 1 and 60`,
    ),
    index("cotacao_categorias_criado_em_idx").on(tabela.criadoEm),
  ],
);

// Uma cotação (item) dentro de uma categoria: empresa, especificação, preço (D-07: anulável —
// nulo é "sob consulta", nunca zero) e os seis campos longos de D-06. `produto` e os seis
// campos longos nascem com padrão de texto vazio (nunca nulo) — o formulário sempre envia os
// seis, mesmo em branco, e um valor ausente e um valor vazio são a mesma informação aqui.
export const cotacoes = pgTable(
  "cotacoes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => cotacaoCategorias.id, { onDelete: "cascade" }),
    empresa: text("empresa").notNull(),
    produto: text("produto").notNull().default(""),
    // Anulável de propósito (D-07): nulo = "sob consulta", exibido como "—". Nunca confundir
    // com zero, que é um preço de graça — informação diferente.
    precoCentavos: integer("preco_centavos"),
    situacao: situacaoCotacao("situacao").notNull().default("cotando"),
    diferenciais: text("diferenciais").notNull().default(""),
    assistencia: text("assistencia").notNull().default(""),
    pagamento: text("pagamento").notNull().default(""),
    contato: text("contato").notNull().default(""),
    observacoes: text("observacoes").notNull().default(""),
    alertas: text("alertas").notNull().default(""),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("cotacoes_empresa_comprimento", sql`length(trim(${tabela.empresa})) between 1 and 160`),
    check("cotacoes_produto_comprimento", sql`length(${tabela.produto}) <= 200`),
    check("cotacoes_diferenciais_comprimento", sql`length(${tabela.diferenciais}) <= 2000`),
    check("cotacoes_assistencia_comprimento", sql`length(${tabela.assistencia}) <= 2000`),
    check("cotacoes_pagamento_comprimento", sql`length(${tabela.pagamento}) <= 2000`),
    check("cotacoes_contato_comprimento", sql`length(${tabela.contato}) <= 2000`),
    check("cotacoes_observacoes_comprimento", sql`length(${tabela.observacoes}) <= 2000`),
    check("cotacoes_alertas_comprimento", sql`length(${tabela.alertas}) <= 2000`),
    // Mesmo teto de dez milhões de reais (10^9 centavos) de `abertura_itens.valor_centavos`,
    // pelo mesmo motivo: mantém a conta longe do limite do inteiro de 32 bits.
    check(
      "cotacoes_preco_no_intervalo",
      sql`${tabela.precoCentavos} is null or (${tabela.precoCentavos} >= 0 and ${tabela.precoCentavos} <= 1000000000)`,
    ),
    index("cotacoes_categoria_idx").on(tabela.categoriaId, tabela.criadoEm),
  ],
);

// Fase 04.4 — Financeiro (migração 0014_financeiro). Estas tabelas são PERMANENTES: ao
// contrário do bloco da Abertura do Espaço acima, nenhuma delas sai numa migração de remoção.
// `itens_catalogo` é o cadastro único de itens da plataforma inteira — o módulo Estoque (fase
// futura) liga saldo, custo médio e movimentações a esta MESMA tabela (`controla_estoque`,
// `unidade`, `categoria_compra_id`), nunca a uma segunda tabela "materiais".
//
// Dinheiro é inteiro em centavos em toda coluna de valor, com teto de 10^9 (dez milhões de
// reais), seguindo `abertura_itens.valor_centavos`/`cotacoes.preco_centavos` — o `numeric(12,2)`
// do briefing original foi descartado de propósito (04.4-CONTEXT.md, Claude's Discretion).
// Quantidade de estoque/ficha técnica é `numeric(12,3)` (0,04 kg existe).
//
// Nenhuma chave estrangeira usa `cascade` — nada do financeiro se apaga, então toda referência é
// a padrão (restringe). Nenhuma chave estrangeira liga estas tabelas a `abertura_*`/`cotacao*` —
// a virada (plano futuro) guarda só um texto de origem (`chave_de_importacao`), nunca uma
// referência, porque a Abertura é módulo temporário e não pode levar o Financeiro junto no dia
// em que for desmontada.
export const grupoCategoria = pgEnum("grupo_categoria", ["receita", "custo", "geral", "fora"]);
export const areaFinanceira = pgEnum("area_financeira", [
  "cafeteria",
  "espaco",
  "pecas",
  "loja",
  "geral",
]);
export const formaPagamento = pgEnum("forma_pagamento", ["dinheiro", "pix", "cartao"]);
export const tipoDocumento = pgEnum("tipo_documento", ["venda", "despesa"]);
// A lista de unidades do protótipo do Estoque (`.planning/phases/06-estoque/prototipo.html`) —
// exibida com "L" maiúsculo só na tela, nunca no banco.
export const unidadeEstoque = pgEnum("unidade_estoque", ["un", "g", "kg", "ml", "l", "m"]);

// Uma categoria de venda/despesa: pertence a um grupo e a uma área (D-14/04.4-CONTEXT.md). O
// gestor nunca escolhe a área ao lançar — ela vem sempre da categoria (BRIEFING §2). O grupo
// `geral`/`fora` SEMPRE anda com área `geral`; o grupo `receita`/`custo` SEMPRE anda com uma das
// quatro áreas de verdade — a restrição de coerência abaixo prova isso no banco, não só no Zod.
// `chaveDoSistema` marca a categoria achada por código, nunca por nome editável pelo dono
// (D-01/D-02/D-14): "diferenca" é a categoria "Juros, multas e descontos" da semente 0016; desde a 0036
// (quick 261211-cj7, Theo no chat em 11/12/2026) "argila", "esmalte" e "insumo_pecas" são as três
// categorias de compra da produção ("Argila", "Esmalte" e "Insumo", custo · peças) — a Produção lista a
// argila e o esmalte de cada linha de peça pela categoria de compra do item. Desde a 0039 (quick 261211-jgz)
// "custos_evento" é "Custos de eventos" (custo · espaço): as contas a pagar que a baixa de um evento lança
// (os "outros custos" da ficha e os custos avulsos). A lista do check só cresce.
export const categorias = pgTable(
  "categorias",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    grupo: grupoCategoria("grupo").notNull(),
    area: areaFinanceira("area").notNull(),
    ativa: boolean("ativa").notNull().default(true),
    chaveDoSistema: text("chave_do_sistema"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("categorias_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    unique("categorias_chave_do_sistema_uk").on(tabela.chaveDoSistema),
    check(
      "categorias_chave_do_sistema_valida",
      sql`${tabela.chaveDoSistema} is null or ${tabela.chaveDoSistema} in ('diferenca','argila','esmalte','insumo_pecas','custos_evento')`,
    ),
    // Equivalência (não um "OU" solto): grupo em (geral, fora) SE E SOMENTE SE área = geral.
    check(
      "categorias_grupo_area_coerente",
      sql`(${tabela.grupo} in ('geral','fora')) = (${tabela.area} = 'geral')`,
    ),
    uniqueIndex("categorias_nome_normalizado_idx").on(sql`lower(trim(${tabela.nome}))`),
  ],
);

// O cadastro único de itens da plataforma (venda E compra). `aparece_na_venda`/`controla_estoque`
// não são exclusivos (um item pode vender e controlar estoque ao mesmo tempo) mas pelo menos um
// dos dois tem de ser verdadeiro — um item que não vende e não controla estoque não serve para
// nada neste módulo. `precoVendaCentavos` nulo = "valor na hora" (preço decidido no balcão).
export const itensCatalogo = pgTable(
  "itens_catalogo",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    categoriaVendaId: uuid("categoria_venda_id").references(() => categorias.id),
    precoVendaCentavos: integer("preco_venda_centavos"),
    aparecenaVenda: boolean("aparece_na_venda").notNull().default(false),
    atalhoVenda: boolean("atalho_venda").notNull().default(false),
    controlaEstoque: boolean("controla_estoque").notNull().default(false),
    atalhoCompra: boolean("atalho_compra").notNull().default(false),
    unidade: unidadeEstoque("unidade"),
    categoriaCompraId: uuid("categoria_compra_id").references(() => categorias.id),
    // Fase 06 — Estoque (migração 0023, D-01/D-20): o Estoque NÃO tem cadastro próprio; acrescenta
    // ao item só o que é dele. Mínimo em MILÉSIMOS inteiros da unidade (mesma escala de
    // `movimentacoes_estoque.quantidade_milesimos`); zero = "nunca avisa" (EST-04). `ativo` no
    // MESMO padrão de `categorias.ativa`: item com movimentação ou venda se desativa, nunca se
    // apaga (o `revoke delete` da 0015 continua valendo). Nenhuma coluna de SALDO aqui — o saldo é
    // sempre a soma do livro (EST-02).
    estoqueMinimoMilesimos: bigint("estoque_minimo_milesimos", { mode: "number" })
      .notNull()
      .default(0),
    observacoes: text("observacoes"),
    ativo: boolean("ativo").notNull().default(true),
    // Fase 5 — Agenda (migração 0026, D-17): o item achado por CÓDIGO, nunca pelo nome editável —
    // "Mensalidade", "Inscrição em oficina" e "Uso livre (hora)", semeados na 0026 sem preço
    // (AGE-17). O gatilho `travar_item_do_sistema` (0026) recusa desativar, tirar da venda, trocar
    // a chave ou apagar um item com chave; nome, preço e categoria continuam editáveis.
    chaveDoSistema: text("chave_do_sistema"),
    // Quick 261211-0fm (0033, esmaltação — entrega 1): o código curto da casa (argilas MA, LO, BE;
    // esmaltes B07, A25, R40, T00), opcional. Gravado aparado e em MAIÚSCULAS pelo servidor; o `check`
    // de formato só aceita maiúscula e dígito, então o `unique` já é sem caixa. Nulo = item comum. A
    // combinação argila + esmalte (MAB07) nasce de dois códigos. Se o item é argila ou esmalte quem diz
    // é a CATEGORIA de compra (chaves `argila`/`esmalte`, 0036) — o "tipo" separado da primeira versão
    // da 0033 saiu antes de publicar (quick 261211-cj7).
    codigo: text("codigo"),
    // Quick 261221-mri (0042): a foto OPCIONAL do material, só para reconhecer rápido — a aba Esmaltes do
    // Estoque. Aqui só o NOME do arquivo (uuid + ".jpg", gerado pelo servidor); os bytes moram em
    // `<pasta das fotos>/esmaltes/` (`lib/estoque/caminho-fotos.ts`), dentro do backup. Uma foto só, sem legenda
    // nem autor: por isso coluna, e não tabela. Mudar de categoria ou desativar NÃO a apaga.
    fotoArquivo: text("foto_arquivo"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("itens_catalogo_chave_do_sistema_uk").on(tabela.chaveDoSistema),
    unique("itens_catalogo_codigo_uk").on(tabela.codigo),
    unique("itens_catalogo_foto_arquivo_uk").on(tabela.fotoArquivo),
    check(
      "itens_catalogo_foto_arquivo_formato",
      // A MESMA expressão de `indicacoes_foto_formato` (barra dupla: no template do `sql` uma some).
      sql`${tabela.fotoArquivo} is null or ${tabela.fotoArquivo} ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.jpg$'`,
    ),
    check(
      "itens_catalogo_codigo_formato",
      sql`${tabela.codigo} is null or ${tabela.codigo} ~ '^[A-Z0-9]{1,6}$'`,
    ),
    check(
      "itens_catalogo_chave_do_sistema_valida",
      // Fase 06.4 (0030, D-05): as três chaves das Queimas entram depois das três da Agenda — a
      // lista só cresce, nada que valia passa a ser recusado.
      sql`${tabela.chaveDoSistema} is null or ${tabela.chaveDoSistema} in ('mensalidade','inscricao_oficina','uso_livre_hora','queima_externa_p','queima_externa_m','queima_externa_g')`,
    ),
    check("itens_catalogo_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    check(
      "itens_catalogo_minimo_nao_negativo",
      sql`${tabela.estoqueMinimoMilesimos} >= 0`,
    ),
    check(
      "itens_catalogo_observacoes_comprimento",
      sql`${tabela.observacoes} is null or length(trim(${tabela.observacoes})) between 1 and 500`,
    ),
    check(
      "itens_catalogo_preco_no_intervalo",
      sql`${tabela.precoVendaCentavos} is null or (${tabela.precoVendaCentavos} >= 1 and ${tabela.precoVendaCentavos} <= 1000000000)`,
    ),
    check(
      "itens_catalogo_aparece_exige_categoria_venda",
      sql`not ${tabela.aparecenaVenda} or ${tabela.categoriaVendaId} is not null`,
    ),
    check(
      "itens_catalogo_controla_exige_unidade_e_categoria_compra",
      sql`not ${tabela.controlaEstoque} or (${tabela.unidade} is not null and ${tabela.categoriaCompraId} is not null)`,
    ),
    check(
      "itens_catalogo_aparece_ou_controla",
      sql`${tabela.aparecenaVenda} or ${tabela.controlaEstoque}`,
    ),
    check(
      "itens_catalogo_atalho_venda_exige_aparece",
      sql`not ${tabela.atalhoVenda} or ${tabela.aparecenaVenda}`,
    ),
    check(
      "itens_catalogo_atalho_compra_exige_controla",
      sql`not ${tabela.atalhoCompra} or ${tabela.controlaEstoque}`,
    ),
  ],
);

// Um nível só (D-01 do briefing §4/plano 03): o cálculo do efeito no estoque nunca recursa.
// `insumoId` também referencia `itens_catalogo` — o insumo É um item do catálogo, marcado
// `controla_estoque`.
export const fichaTecnica = pgTable(
  "ficha_tecnica",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    itemId: uuid("item_id")
      .notNull()
      .references(() => itensCatalogo.id),
    insumoId: uuid("insumo_id")
      .notNull()
      .references(() => itensCatalogo.id),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }).notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("ficha_tecnica_item_insumo_uk").on(tabela.itemId, tabela.insumoId),
    check("ficha_tecnica_item_diferente_insumo", sql`${tabela.itemId} <> ${tabela.insumoId}`),
    check("ficha_tecnica_quantidade_positiva", sql`${tabela.quantidade} > 0`),
  ],
);

// Uma conta que se repete todo mês (aluguel, água e luz...). "Gerar as contas de <mês>" (plano
// 07) cria um `documentos` de despesa por conta ativa — idempotente por (conta_fixa_id,
// mes_referencia), a restrição única de `documentos` abaixo.
export const contasFixas = pgTable(
  "contas_fixas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categorias.id),
    valorEsperadoCentavos: integer("valor_esperado_centavos").notNull(),
    diaVencimento: integer("dia_vencimento").notNull(),
    ativa: boolean("ativa").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("contas_fixas_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    check(
      "contas_fixas_valor_no_intervalo",
      sql`${tabela.valorEsperadoCentavos} >= 1 and ${tabela.valorEsperadoCentavos} <= 1000000000`,
    ),
    check(
      "contas_fixas_dia_vencimento_no_intervalo",
      sql`${tabela.diaVencimento} between 1 and 31`,
    ),
  ],
);

// Uma venda ou uma despesa — o "lançamento" que o gestor vê. `numero` é gerado pelo banco
// (`generated always as identity`, opção A do checkpoint do dono, 04.4-01-SUMMARY.md): uma
// sequência SÓ, para vendas e despesas juntas, sempre crescente, nunca repete, pode pular quando
// um lançamento falha no meio. O total do documento é SEMPRE a soma das linhas — nunca uma
// coluna gravada aqui (BRIEFING §5). `chaveDeImportacao` é texto puro (nunca uma chave
// estrangeira) para a virada da Abertura (plano futuro) não criar dependência entre os módulos.
export const documentos = pgTable(
  "documentos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    numero: integer("numero").notNull().generatedAlwaysAsIdentity(),
    tipo: tipoDocumento("tipo").notNull(),
    // Dia civil, nunca timestamptz — o "hoje" do módulo é `hojeEmBrasilia(new Date())`,
    // calculado na borda, nunca `current_date` cru nem `new Date()` dentro de módulo puro.
    data: date("data", { mode: "string" }).notNull(),
    pessoaNome: text("pessoa_nome"),
    // Fase 5 — Agenda (D-01, "acrescentar ao lado agora, promover depois"): o vínculo com o
    // cadastro de pessoas, AO LADO de `pessoa_nome` — que continua sendo gravado por toda venda,
    // com o nome congelado. Nulo por padrão; só as vendas criadas pela Agenda o gravam. A Venda
    // manual, o Orçamento e a Produção continuam com texto livre (ideia adiada do CONTEXT).
    clienteId: uuid("cliente_id").references((): AnyPgColumn => clientes.id),
    // Fase 06.2 — Fornecedores (D-04, "acrescentar ao lado", migração 0028): o vínculo com o
    // cadastro de fornecedores, AO LADO de `pessoa_nome` — que continua sendo gravado, com o nome
    // do fornecedor congelado no lançamento. Nulo por padrão, sem `on delete` (fornecedor não se
    // apaga); só a Despesa grava o vínculo (plano 10), e só quando a pessoa escolhe um fornecedor
    // da lista. Nada retroativo (BRIEFING §4): toda linha anterior à 0028 nasce com nulo.
    fornecedorId: uuid("fornecedor_id").references((): AnyPgColumn => fornecedores.id),
    titulo: text("titulo"),
    contaFixaId: uuid("conta_fixa_id").references(() => contasFixas.id),
    mesReferencia: date("mes_referencia", { mode: "string" }),
    chaveDeImportacao: text("chave_de_importacao"),
    canceladoEm: timestamp("cancelado_em", { withTimezone: true }),
    canceladoPor: uuid("cancelado_por").references(() => usuarios.id),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("documentos_numero_uk").on(tabela.numero),
    // Fase 06.5 (D-26, migração 0031): o par (conta fixa, mês) é único só ENTRE OS ATIVOS — uma
    // conta fixa cancelada libera o mês para ser gerada de novo; duas ativas no mesmo mês continuam
    // recusadas (23505). Substitui a única `documentos_conta_fixa_mes_uk` (0014). O
    // `onConflictDoNothing` de `gerarContasDoMes` leva o MESMO predicado.
    uniqueIndex("documentos_conta_fixa_mes_ativo_uk")
      .on(tabela.contaFixaId, tabela.mesReferencia)
      .where(sql`${tabela.canceladoEm} is null`),
    unique("documentos_chave_de_importacao_uk").on(tabela.chaveDeImportacao),
    check(
      "documentos_pessoa_nome_comprimento",
      sql`${tabela.pessoaNome} is null or length(trim(${tabela.pessoaNome})) between 1 and 160`,
    ),
    check(
      "documentos_titulo_comprimento",
      sql`${tabela.titulo} is null or length(trim(${tabela.titulo})) between 1 and 160`,
    ),
    check(
      "documentos_mes_referencia_primeiro_dia",
      sql`${tabela.mesReferencia} is null or extract(day from ${tabela.mesReferencia}) = 1`,
    ),
    check(
      "documentos_conta_fixa_e_mes_juntos",
      sql`(${tabela.contaFixaId} is null and ${tabela.mesReferencia} is null) or (${tabela.contaFixaId} is not null and ${tabela.mesReferencia} is not null)`,
    ),
    check(
      "documentos_cancelado_em_e_por_juntos",
      sql`(${tabela.canceladoEm} is null and ${tabela.canceladoPor} is null) or (${tabela.canceladoEm} is not null and ${tabela.canceladoPor} is not null)`,
    ),
    // D-01: vínculo com pessoa só com o nome congelado junto — `pessoa_nome` nunca fica vazio
    // numa venda ligada ao cadastro.
    check(
      "documentos_cliente_exige_pessoa_nome",
      sql`${tabela.clienteId} is null or ${tabela.pessoaNome} is not null`,
    ),
    // D-04 (Fase 06.2): o vínculo com o fornecedor anda com o nome congelado — o extrato, o Caixa
    // e o PDF continuam lendo `pessoa_nome` — e só existe em despesa (fornecedor não vende).
    check(
      "documentos_fornecedor_exige_pessoa_nome",
      sql`${tabela.fornecedorId} is null or ${tabela.pessoaNome} is not null`,
    ),
    check(
      "documentos_fornecedor_so_em_despesa",
      sql`${tabela.fornecedorId} is null or ${tabela.tipo} = 'despesa'`,
    ),
    index("documentos_data_idx").on(tabela.data),
    index("documentos_tipo_data_idx").on(tabela.tipo, tabela.data),
    index("documentos_cliente_idx").on(tabela.clienteId),
    // "Compras dele" (FRN-13) lê as despesas por fornecedor.
    index("documentos_fornecedor_idx").on(tabela.fornecedorId),
  ],
);

// Uma parcela é QUANDO e COMO o dinheiro entra/sai — a forma de pagamento mora AQUI, nunca no
// documento (D-07 do 04.4-CONTEXT.md): uma venda pode ter uma parcela no Pix e outra em dinheiro
// (D-08, pagamento misto). `valorPrevistoCentavos`/`formaPrevista` só existem depois de um
// "Paguei"/"Recebi" com valor diferente do esperado — é o que faz o "Desfazer" (D-03) ser o
// inverso exato: sem guardar o valor original aqui, desfazer vira migração de dado depois.
export const parcelas = pgTable(
  "parcelas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    documentoId: uuid("documento_id")
      .notNull()
      .references(() => documentos.id),
    numero: integer("numero").notNull(),
    vencimento: date("vencimento", { mode: "string" }).notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    forma: formaPagamento("forma").notNull(),
    pagoEm: date("pago_em", { mode: "string" }),
    pagoPor: uuid("pago_por").references(() => usuarios.id),
    // Congelada no momento do pagamento no cartão (BRIEFING §5) — mudar a taxa em Cadastros
    // depois não reescreve o passado.
    taxaPontosBase: integer("taxa_pontos_base"),
    valorPrevistoCentavos: integer("valor_previsto_centavos"),
    formaPrevista: formaPagamento("forma_prevista"),
    rotulo: text("rotulo"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("parcelas_documento_numero_uk").on(tabela.documentoId, tabela.numero),
    check(
      "parcelas_valor_no_intervalo",
      sql`${tabela.valorCentavos} >= 1 and ${tabela.valorCentavos} <= 1000000000`,
    ),
    check(
      "parcelas_taxa_no_intervalo",
      sql`${tabela.taxaPontosBase} is null or (${tabela.taxaPontosBase} >= 0 and ${tabela.taxaPontosBase} <= 10000)`,
    ),
    check(
      "parcelas_valor_previsto_no_intervalo",
      sql`${tabela.valorPrevistoCentavos} is null or (${tabela.valorPrevistoCentavos} >= 1 and ${tabela.valorPrevistoCentavos} <= 1000000000)`,
    ),
    check(
      "parcelas_rotulo_comprimento",
      sql`${tabela.rotulo} is null or length(trim(${tabela.rotulo})) between 1 and 40`,
    ),
    check(
      "parcelas_taxa_exige_pago_no_cartao",
      sql`${tabela.taxaPontosBase} is null or (${tabela.pagoEm} is not null and ${tabela.forma} = 'cartao')`,
    ),
    check(
      "parcelas_previsto_e_forma_prevista_juntos",
      sql`(${tabela.valorPrevistoCentavos} is null and ${tabela.formaPrevista} is null) or (${tabela.valorPrevistoCentavos} is not null and ${tabela.formaPrevista} is not null)`,
    ),
    check(
      "parcelas_previsto_exige_pago",
      sql`${tabela.valorPrevistoCentavos} is null or ${tabela.pagoEm} is not null`,
    ),
    index("parcelas_pago_em_idx").on(tabela.pagoEm),
    index("parcelas_documento_idx").on(tabela.documentoId),
    index("parcelas_vencimento_em_aberto_idx")
      .on(tabela.vencimento)
      .where(sql`${tabela.pagoEm} is null`),
  ],
);

// Cada linha de um documento (o que foi vendido/comprado). `valorCentavos` é o valor da LINHA
// INTEIRA, já com desconto — nunca preço unitário: o desconto proporcional (D-09/D-10) não
// divide por quantidade em centavos exatos. `parcelaDiferencaId` marca a ÚNICA linha que pode
// ter valor negativo (D-01/D-02) — a "diferença" que um "Paguei/Recebi" com valor divergente
// acrescenta sozinho, sempre na categoria de `chave_do_sistema = 'diferenca'`.
export const documentoLinhas = pgTable(
  "documento_linhas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    documentoId: uuid("documento_id")
      .notNull()
      .references(() => documentos.id),
    ordem: integer("ordem").notNull().default(0),
    itemId: uuid("item_id").references(() => itensCatalogo.id),
    descricao: text("descricao").notNull(),
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categorias.id),
    quantidade: integer("quantidade").notNull().default(1),
    quantidadeEstoque: numeric("quantidade_estoque", { precision: 12, scale: 3 }),
    valorCentavos: integer("valor_centavos").notNull(),
    parcelaDiferencaId: uuid("parcela_diferenca_id").references(() => parcelas.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("documento_linhas_parcela_diferenca_uk").on(tabela.parcelaDiferencaId),
    check(
      "documento_linhas_descricao_comprimento",
      sql`length(trim(${tabela.descricao})) between 1 and 160`,
    ),
    check(
      "documento_linhas_quantidade_no_intervalo",
      sql`${tabela.quantidade} between 1 and 99999`,
    ),
    check(
      "documento_linhas_quantidade_estoque_positiva",
      sql`${tabela.quantidadeEstoque} is null or ${tabela.quantidadeEstoque} > 0`,
    ),
    check(
      "documento_linhas_valor_conforme_diferenca",
      sql`(${tabela.parcelaDiferencaId} is null and ${tabela.valorCentavos} between 0 and 1000000000) or (${tabela.parcelaDiferencaId} is not null and ${tabela.valorCentavos} between -1000000000 and 1000000000 and ${tabela.valorCentavos} <> 0)`,
    ),
    index("documento_linhas_documento_ordem_idx").on(tabela.documentoId, tabela.ordem),
    index("documento_linhas_categoria_idx").on(tabela.categoriaId),
  ],
);

// Linha única de configuração (mesmo padrão de `aberturaConfiguracao` acima). A migração NÃO
// semeia linha nenhuma: ausente = taxa 0, saldo 0, sem data — nunca um valor inventado.
export const configuracaoFinanceira = pgTable(
  "configuracao_financeira",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    linhaUnica: boolean("linha_unica").notNull().default(true),
    // 0 a 10000 pontos-base (3,5% = 350).
    taxaCartaoPontosBase: integer("taxa_cartao_pontos_base").notNull().default(0),
    saldoInicialCentavos: integer("saldo_inicial_centavos").notNull().default(0),
    dataSaldoInicial: date("data_saldo_inicial", { mode: "string" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("configuracao_financeira_linha_unica_uk").on(tabela.linhaUnica),
    check("configuracao_financeira_linha_unica", sql`${tabela.linhaUnica}`),
    check(
      "configuracao_financeira_taxa_no_intervalo",
      sql`${tabela.taxaCartaoPontosBase} between 0 and 10000`,
    ),
    check(
      "configuracao_financeira_saldo_no_intervalo",
      sql`${tabela.saldoInicialCentavos} >= -1000000000 and ${tabela.saldoInicialCentavos} <= 1000000000`,
    ),
  ],
);

// Fase 04.5 — Financeiro, parte 2: Precificação e Orçamento (migração 0017). O traçador da fase
// (04.5-01-PLAN.md): oito tabelas novas, todas PERMANENTES, mesmo espírito do bloco do
// Financeiro acima (nenhuma sai numa migração de remoção, nenhuma chave estrangeira usa
// `cascade`). Dinheiro em centavos inteiros com teto de 10^9; percentual em pontos-base inteiros
// (3,5% = 350, mesma convenção de `configuracao_financeira.taxa_cartao_pontos_base` — D-16: a
// taxa do cartão NÃO é duplicada aqui, `calcularPeca` a recebe por argumento); medidas físicas em
// milímetros/miligramas/milésimos, nunca ponto flutuante numa coluna que entra em cálculo.
export const statusOrcamento = pgEnum("status_orcamento", [
  "rascunho",
  "enviado",
  "aprovado",
  "recusado",
]);
export const planoPagamentoOrcamento = pgEnum("plano_pagamento_orcamento", [
  "sinal",
  "avista",
  "3x",
]);

// Parâmetros do cálculo de precificação, COM HISTÓRICO (D-15): mudar um valor cria uma linha
// nova com data, nunca sobrescreve — o gatilho `recusar_mudanca_de_valor_do_parametro()`
// (migração 0018) recusa qualquer `update` que altere `valor_inteiro`/`vigente_desde`; só
// `medido` é atualizável. `chave` é uma das 18 chaves fechadas de
// `lib/precificacao/parametros.ts::CATALOGO_DE_PARAMETROS` (plano 04.5-01, Tarefa 2) — o `check`
// abaixo espelha essa lista literalmente, e a semente de `0019` também: três lugares, uma
// verdade, divergir quebra `npm run test:migracoes`. `criadoPor` nulo = nasceu com a migração de
// semente (0019), que não tem usuário logado.
export const parametrosPrecificacao = pgTable(
  "parametros_precificacao",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    chave: text("chave").notNull(),
    valorInteiro: integer("valor_inteiro").notNull(),
    medido: boolean("medido").notNull().default(false),
    vigenteDesde: date("vigente_desde", { mode: "string" }).notNull(),
    criadoPor: uuid("criado_por").references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("parametros_precificacao_chave_vigencia_uk").on(tabela.chave, tabela.vigenteDesde),
    // Fase 06.4 (0030, D-03): + as duas chaves da régua P · M · G das Queimas, depois das 18 da
    // 0019 — a lista só cresce.
    check(
      "parametros_precificacao_chave_valida",
      sql`${tabela.chave} in (
        'material_argila','material_esmalte','trabalho_hora','forno_tarifa_energia',
        'forno_kwh_biscoito','forno_kwh_esmalte','forno_largura_util','forno_profundidade_util',
        'forno_altura_util','forno_folga_entre_pecas','forno_prateleira_e_pilar',
        'forno_fator_biscoito','forno_desgaste_por_fornada','perda_unica','preco_lucro',
        'preco_folga_negociacao','preco_imposto_sobre_venda','preco_comissao_galeria',
        'queima_regua_p_ate','queima_regua_m_ate'
      )`,
    ),
    check(
      "parametros_precificacao_valor_no_intervalo",
      sql`${tabela.valorInteiro} between 0 and 1000000000`,
    ),
    index("parametros_precificacao_chave_vigencia_idx").on(
      tabela.chave,
      tabela.vigenteDesde.desc(),
    ),
  ],
);

// Ficha de precificação de uma peça (D-18/D-19): argila/esmalte em miligramas, horas em
// milésimos, medidas em milímetros (a tela pede cm, a conversão é na borda). Ficha "de linha"
// (`itemCatalogoId` preenchido) tem o preço praticado NO `itens_catalogo` — uma verdade só, por
// isso `precoPraticadoCentavos` é exigido nulo nesse caso (D-18); ficha exclusiva
// (`exclusiva = true`) não referencia catálogo nenhum e guarda o próprio preço praticado.
export const fichasPrecificacao = pgTable(
  "fichas_precificacao",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    argilaMiligramas: integer("argila_miligramas").notNull().default(0),
    esmalteMiligramas: integer("esmalte_miligramas").notNull().default(0),
    horasMilesimos: integer("horas_milesimos").notNull().default(0),
    larguraMm: integer("largura_mm").notNull().default(0),
    profundidadeMm: integer("profundidade_mm").notNull().default(0),
    alturaMm: integer("altura_mm").notNull().default(0),
    embalagemCentavos: integer("embalagem_centavos").notNull().default(0),
    // "Já contei" (D-12): substitui o calculado por `quantasCabem`, independentemente um do
    // outro. Anuláveis — nulo = "não contei, calcule pelas medidas".
    cabemBiscoitoInformado: integer("cabem_biscoito_informado"),
    cabemEsmalteInformado: integer("cabem_esmalte_informado"),
    precoMercadoCentavos: integer("preco_mercado_centavos"),
    precoPraticadoCentavos: integer("preco_praticado_centavos"),
    exclusiva: boolean("exclusiva").notNull().default(false),
    itemCatalogoId: uuid("item_catalogo_id").references(() => itensCatalogo.id),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "fichas_precificacao_nome_comprimento",
      sql`length(trim(${tabela.nome})) between 1 and 120`,
    ),
    check(
      "fichas_precificacao_argila_no_intervalo",
      sql`${tabela.argilaMiligramas} between 0 and 10000000`,
    ),
    check(
      "fichas_precificacao_esmalte_no_intervalo",
      sql`${tabela.esmalteMiligramas} between 0 and 10000000`,
    ),
    check(
      "fichas_precificacao_horas_no_intervalo",
      sql`${tabela.horasMilesimos} between 0 and 10000000`,
    ),
    check(
      "fichas_precificacao_largura_no_intervalo",
      sql`${tabela.larguraMm} between 0 and 10000000`,
    ),
    check(
      "fichas_precificacao_profundidade_no_intervalo",
      sql`${tabela.profundidadeMm} between 0 and 10000000`,
    ),
    check(
      "fichas_precificacao_altura_no_intervalo",
      sql`${tabela.alturaMm} between 0 and 10000000`,
    ),
    check(
      "fichas_precificacao_embalagem_no_intervalo",
      sql`${tabela.embalagemCentavos} between 0 and 1000000000`,
    ),
    check(
      "fichas_precificacao_cabem_biscoito_nao_negativo",
      sql`${tabela.cabemBiscoitoInformado} is null or ${tabela.cabemBiscoitoInformado} >= 0`,
    ),
    check(
      "fichas_precificacao_cabem_esmalte_nao_negativo",
      sql`${tabela.cabemEsmalteInformado} is null or ${tabela.cabemEsmalteInformado} >= 0`,
    ),
    check(
      "fichas_precificacao_preco_mercado_no_intervalo",
      sql`${tabela.precoMercadoCentavos} is null or (${tabela.precoMercadoCentavos} >= 0 and ${tabela.precoMercadoCentavos} <= 1000000000)`,
    ),
    check(
      "fichas_precificacao_preco_praticado_no_intervalo",
      sql`${tabela.precoPraticadoCentavos} is null or (${tabela.precoPraticadoCentavos} >= 0 and ${tabela.precoPraticadoCentavos} <= 1000000000)`,
    ),
    unique("fichas_precificacao_item_catalogo_uk").on(tabela.itemCatalogoId),
    // D-18 no banco, não só na tela: ficha exclusiva não tem item de catálogo; ficha de linha
    // tem item de catálogo E não guarda preço praticado próprio (o preço é o do item).
    check(
      "fichas_precificacao_exclusividade_coerente",
      sql`(${tabela.exclusiva} and ${tabela.itemCatalogoId} is null) or (not ${tabela.exclusiva} and ${tabela.itemCatalogoId} is not null and ${tabela.precoPraticadoCentavos} is null)`,
    ),
  ],
);

// Fase 06.1 — as peças de uma ordem de produção (migração 0024_producao). A ficha é REFERÊNCIA,
// não cópia: material previsto e fornadas leem a ficha ao vivo. Peça da casa escolhida em "Itens
// do estoque", sem ficha, leva só o item (D-13); peça em texto livre não leva nenhum dos dois
// (D-04). `descricao` é congelada (o nome do snapshot do orçamento, da ficha ou o texto livre).
// `perdidas`, `para_estoque` e `sem_destino` nascem nulos e são preenchidos JUNTOS na conclusão.
export const ordemPecas = pgTable(
  "ordem_pecas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    ordemId: uuid("ordem_id")
      .notNull()
      .references(() => ordensProducao.id),
    posicao: integer("posicao").notNull(),
    fichaId: uuid("ficha_id").references(() => fichasPrecificacao.id),
    itemCatalogoId: uuid("item_catalogo_id").references(() => itensCatalogo.id),
    descricao: text("descricao").notNull(),
    quantidade: integer("quantidade").notNull(),
    aMais: integer("a_mais").notNull().default(0),
    cor: text("cor"),
    personalizacao: text("personalizacao"),
    perdidas: integer("perdidas"),
    destinoExtras: destinoExtras("destino_extras"),
    paraEstoque: integer("para_estoque"),
    semDestino: integer("sem_destino"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("ordem_pecas_ordem_posicao_uk").on(tabela.ordemId, tabela.posicao),
    check("ordem_pecas_posicao_nao_negativa", sql`${tabela.posicao} >= 0`),
    check(
      "ordem_pecas_descricao_comprimento",
      sql`length(trim(${tabela.descricao})) between 1 and 160`,
    ),
    check("ordem_pecas_quantidade_faixa", sql`${tabela.quantidade} between 1 and 100000`),
    check("ordem_pecas_a_mais_faixa", sql`${tabela.aMais} between 0 and 100000`),
    check(
      "ordem_pecas_cor_comprimento",
      sql`${tabela.cor} is null or length(trim(${tabela.cor})) between 1 and 80`,
    ),
    check(
      "ordem_pecas_personalizacao_comprimento",
      sql`${tabela.personalizacao} is null or length(trim(${tabela.personalizacao})) between 1 and 200`,
    ),
    check(
      "ordem_pecas_perdidas_faixa",
      sql`${tabela.perdidas} is null or ${tabela.perdidas} between 0 and ${tabela.quantidade} + ${tabela.aMais}`,
    ),
    check(
      "ordem_pecas_conclusao_junta",
      sql`(${tabela.perdidas} is null and ${tabela.paraEstoque} is null and ${tabela.semDestino} is null) or (${tabela.perdidas} is not null and ${tabela.paraEstoque} is not null and ${tabela.semDestino} is not null)`,
    ),
    check(
      "ordem_pecas_destinos_cabem",
      sql`${tabela.paraEstoque} is null or (${tabela.paraEstoque} >= 0 and ${tabela.semDestino} >= 0 and ${tabela.paraEstoque} + ${tabela.semDestino} <= ${tabela.quantidade} + ${tabela.aMais} - ${tabela.perdidas})`,
    ),
  ],
);

// Quick 261211-0zn (0034, esmaltação — entrega 2): o PLANO de uma peça da ordem — a peça dividida em
// linhas, cada uma com a quantidade, a argila, o esmalte e se vai pintada. É uma camada POR CIMA de
// `ordem_pecas`: quantidade, a mais, perdidas, destino e conclusão continuam lá, intocados. A regra
// (as linhas somam pedido + a mais; a primeira fica com o resto) mora em `lib/producao/plano.ts` e é
// conferida pela ação sob a trava da ordem. Peça sem linha = sem plano (como antes da 0034).
// `posicao` só ordena — sem `unique`, para a ação renumerar sem truque de transação. O `id` é estável
// de propósito: a entrega 3 pendura as fotos da combinação na linha. Linha do plano se apaga de verdade
// (remover a linha na tela, com confirmação) — não é registro de dinheiro nem de estoque.
export const ordemPecaLinhas = pgTable(
  "ordem_peca_linhas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    ordemPecaId: uuid("ordem_peca_id")
      .notNull()
      .references(() => ordemPecas.id),
    posicao: integer("posicao").notNull(),
    quantidade: integer("quantidade").notNull(),
    argilaItemId: uuid("argila_item_id").references(() => itensCatalogo.id),
    esmalteItemId: uuid("esmalte_item_id").references(() => itensCatalogo.id),
    pintada: boolean("pintada").notNull().default(false),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    index("ordem_peca_linhas_peca_idx").on(tabela.ordemPecaId, tabela.posicao),
    check("ordem_peca_linhas_posicao_nao_negativa", sql`${tabela.posicao} >= 0`),
    check("ordem_peca_linhas_quantidade_faixa", sql`${tabela.quantidade} between 1 and 200000`),
  ],
);

// Quick 261211-1tx (0035, esmaltação — entrega 3): a FICHA de uma combinação argila + esmalte (código
// "MAB07" = código da argila + código do esmalte, derivado AO VIVO dos itens — `lib/combinacoes/regras.ts`).
// Nasce na primeira foto de uma linha do plano com esse par (Theo, 11/12/2026: nada pré-criado). Reagente
// por cima não é combinação própria — é observação. `capa_foto_id` é a foto que o Theo marcou como capa;
// nula = a mais recente. Remover a última foto NÃO apaga a ficha (a observação geral não some em silêncio).
export const combinacoes = pgTable(
  "combinacoes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    argilaItemId: uuid("argila_item_id")
      .notNull()
      .references(() => itensCatalogo.id),
    esmalteItemId: uuid("esmalte_item_id")
      .notNull()
      .references(() => itensCatalogo.id),
    // `set null`: remover a foto que era capa devolve a capa ao padrão (a mais recente).
    capaFotoId: uuid("capa_foto_id").references((): AnyPgColumn => combinacaoFotos.id, {
      onDelete: "set null",
    }),
    observacoes: text("observacoes"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("combinacoes_par_uk").on(tabela.argilaItemId, tabela.esmalteItemId),
    check(
      "combinacoes_observacoes_comprimento",
      sql`${tabela.observacoes} is null or length(trim(${tabela.observacoes})) between 1 and 2000`,
    ),
    index("combinacoes_esmalte_idx").on(tabela.esmalteItemId),
  ],
);

// Uma foto de uma combinação, tirada de uma linha do plano de uma ordem. O arquivo mora na subpasta
// `combinacoes/` da pasta de fotos (`lib/combinacoes/caminho-fotos.ts`) — dentro do bind mount e do backup
// que já existem. `ordem_peca_linha_id` com `set null`: o Salvar do plano apaga a linha removida, e a foto
// continua na ficha; por isso `descricao_peca` congela a descrição da peça no envio.
export const combinacaoFotos = pgTable(
  "combinacao_fotos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    combinacaoId: uuid("combinacao_id")
      .notNull()
      .references((): AnyPgColumn => combinacoes.id),
    ordemId: uuid("ordem_id")
      .notNull()
      .references(() => ordensProducao.id),
    ordemPecaLinhaId: uuid("ordem_peca_linha_id").references(() => ordemPecaLinhas.id, {
      onDelete: "set null",
    }),
    descricaoPeca: text("descricao_peca").notNull(),
    arquivo: text("arquivo").notNull(),
    bytes: integer("bytes").notNull(),
    larguraPx: integer("largura_px"),
    alturaPx: integer("altura_px"),
    observacao: text("observacao"),
    anexadoPor: uuid("anexado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("combinacao_fotos_arquivo_uk").on(tabela.arquivo),
    check(
      "combinacao_fotos_arquivo_formato",
      // Barra dupla, como em `fornecedor_anexos`: no template do `sql` uma barra só some e o ponto vira
      // "qualquer caractere" (o check de `orcamento_fotos`, na 0017, ficou assim).
      sql`${tabela.arquivo} ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.jpg$'`,
    ),
    check(
      "combinacao_fotos_descricao_comprimento",
      sql`length(trim(${tabela.descricaoPeca})) between 1 and 160`,
    ),
    check(
      "combinacao_fotos_observacao_comprimento",
      sql`${tabela.observacao} is null or length(trim(${tabela.observacao})) between 1 and 500`,
    ),
    check("combinacao_fotos_bytes_no_intervalo", sql`${tabela.bytes} between 0 and 1000000000`),
    check(
      "combinacao_fotos_largura_positiva",
      sql`${tabela.larguraPx} is null or ${tabela.larguraPx} > 0`,
    ),
    check(
      "combinacao_fotos_altura_positiva",
      sql`${tabela.alturaPx} is null or ${tabela.alturaPx} > 0`,
    ),
    index("combinacao_fotos_combinacao_idx").on(tabela.combinacaoId, tabela.criadoEm),
    index("combinacao_fotos_linha_idx").on(tabela.ordemPecaLinhaId),
    index("combinacao_fotos_ordem_idx").on(tabela.ordemId),
  ],
);

// Um orçamento (D-05/D-06/D-07/D-21/D-22). `sequencial` nasce de
// `lib/orcamentos/numero.ts::proximoSequencialDeOrcamento`, dentro da MESMA transação que grava
// esta linha — nunca de uma contagem lida antes (D-06). `snapshot`/`congeladoEm` gravam juntos,
// só quando "Marcar como enviado" congela (D-21): a restrição de coerência abaixo faz
// "rascunho calcula ao vivo, enviado está congelado" ser invariante de banco, não só de tela.
// `documentoId`/`encomendaId` são os vínculos da aprovação (D-25), gravados nos dois sentidos.
export const orcamentos = pgTable(
  "orcamentos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    ano: integer("ano").notNull(),
    sequencial: integer("sequencial").notNull(),
    revisao: integer("revisao").notNull().default(1),
    status: statusOrcamento("status").notNull().default("rascunho"),
    clienteNome: text("cliente_nome"),
    titulo: text("titulo"),
    data: date("data", { mode: "string" }).notNull(),
    validadeDias: integer("validade_dias").notNull().default(10),
    entregaPrevista: date("entrega_prevista", { mode: "string" }).notNull(),
    plano: planoPagamentoOrcamento("plano").notNull().default("sinal"),
    sinalPercentual: integer("sinal_percentual").notNull().default(50),
    freteCentavos: integer("frete_centavos").notNull().default(0),
    observacoes: text("observacoes"),
    congeladoEm: timestamp("congelado_em", { withTimezone: true }),
    snapshot: jsonb("snapshot"),
    documentoId: uuid("documento_id").references(() => documentos.id),
    // Fase 06.1 (migração 0024): "encomenda_id" é o nome histórico do vínculo com a ORDEM DE
    // PRODUÇÃO — aponta para `ordens_producao` desde a 0024 (ver o comentário de `ordensProducao`).
    encomendaId: uuid("encomenda_id").references(() => ordensProducao.id),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("orcamentos_ano_sequencial_uk").on(tabela.ano, tabela.sequencial),
    unique("orcamentos_documento_id_uk").on(tabela.documentoId),
    unique("orcamentos_encomenda_id_uk").on(tabela.encomendaId),
    check(
      "orcamentos_cliente_nome_comprimento",
      sql`${tabela.clienteNome} is null or length(trim(${tabela.clienteNome})) between 1 and 160`,
    ),
    check(
      "orcamentos_titulo_comprimento",
      sql`${tabela.titulo} is null or length(trim(${tabela.titulo})) between 1 and 160`,
    ),
    check(
      "orcamentos_observacoes_comprimento",
      sql`${tabela.observacoes} is null or length(trim(${tabela.observacoes})) between 1 and 300`,
    ),
    check("orcamentos_validade_dias_no_intervalo", sql`${tabela.validadeDias} between 1 and 365`),
    check(
      "orcamentos_sinal_percentual_no_intervalo",
      sql`${tabela.sinalPercentual} between 1 and 100`,
    ),
    check("orcamentos_frete_no_intervalo", sql`${tabela.freteCentavos} between 0 and 1000000000`),
    check("orcamentos_revisao_minima", sql`${tabela.revisao} >= 1`),
    check(
      "orcamentos_rascunho_sem_snapshot",
      sql`(${tabela.status} = 'rascunho') = (${tabela.snapshot} is null)`,
    ),
    check(
      "orcamentos_snapshot_e_congelado_juntos",
      sql`(${tabela.snapshot} is null) = (${tabela.congeladoEm} is null)`,
    ),
    check(
      "orcamentos_documento_exige_aprovado",
      sql`${tabela.documentoId} is null or ${tabela.status} = 'aprovado'`,
    ),
    index("orcamentos_ano_sequencial_idx").on(tabela.ano.desc(), tabela.sequencial.desc()),
  ],
);

// Uma linha de peça dentro do orçamento (`ordem` decide a posição na lista).
export const orcamentoLinhas = pgTable(
  "orcamento_linhas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orcamentoId: uuid("orcamento_id")
      .notNull()
      .references(() => orcamentos.id),
    fichaId: uuid("ficha_id")
      .notNull()
      .references(() => fichasPrecificacao.id),
    quantidade: integer("quantidade").notNull(),
    precoUnitarioCentavos: integer("preco_unitario_centavos").notNull(),
    cor: text("cor"),
    personalizacao: text("personalizacao"),
    ordem: integer("ordem").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("orcamento_linhas_quantidade_no_intervalo", sql`${tabela.quantidade} between 1 and 100000`),
    check(
      "orcamento_linhas_preco_no_intervalo",
      sql`${tabela.precoUnitarioCentavos} between 0 and 1000000000`,
    ),
    check(
      "orcamento_linhas_cor_comprimento",
      sql`${tabela.cor} is null or length(trim(${tabela.cor})) between 1 and 80`,
    ),
    check(
      "orcamento_linhas_personalizacao_comprimento",
      sql`${tabela.personalizacao} is null or length(trim(${tabela.personalizacao})) between 1 and 200`,
    ),
    unique("orcamento_linhas_orcamento_ordem_uk").on(tabela.orcamentoId, tabela.ordem),
    index("orcamento_linhas_orcamento_idx").on(tabela.orcamentoId),
  ],
);

// Custo de projeto do orçamento — molde, protótipo, carimbo etc. (`ordem` decide a posição).
export const orcamentoProjeto = pgTable(
  "orcamento_projeto",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orcamentoId: uuid("orcamento_id")
      .notNull()
      .references(() => orcamentos.id),
    descricao: text("descricao").notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    ordem: integer("ordem").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "orcamento_projeto_descricao_comprimento",
      sql`length(trim(${tabela.descricao})) between 1 and 120`,
    ),
    check(
      "orcamento_projeto_valor_no_intervalo",
      sql`${tabela.valorCentavos} between 0 and 1000000000`,
    ),
    unique("orcamento_projeto_orcamento_ordem_uk").on(tabela.orcamentoId, tabela.ordem),
    index("orcamento_projeto_orcamento_idx").on(tabela.orcamentoId),
  ],
);

// Foto de referência do orçamento (D-26/D-27), até 3 por orçamento (`ordem between 0 and 2`, o
// limite mora no banco, não só na tela). `arquivo` guarda só o NOME gerado pelo servidor
// (`<uuid>.jpg`) — o `check` de formato fecha a porta de travessia de caminho (`../`) antes de
// qualquer código de leitura existir (a leitura é do plano 10).
export const orcamentoFotos = pgTable(
  "orcamento_fotos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orcamentoId: uuid("orcamento_id")
      .notNull()
      .references(() => orcamentos.id),
    ordem: integer("ordem").notNull(),
    arquivo: text("arquivo").notNull(),
    legenda: text("legenda"),
    bytes: integer("bytes").notNull(),
    larguraPx: integer("largura_px"),
    alturaPx: integer("altura_px"),
    anexadoPor: uuid("anexado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("orcamento_fotos_ordem_no_intervalo", sql`${tabela.ordem} between 0 and 2`),
    unique("orcamento_fotos_orcamento_ordem_uk").on(tabela.orcamentoId, tabela.ordem),
    unique("orcamento_fotos_arquivo_uk").on(tabela.arquivo),
    check(
      "orcamento_fotos_legenda_comprimento",
      sql`${tabela.legenda} is null or length(trim(${tabela.legenda})) between 1 and 80`,
    ),
    check("orcamento_fotos_bytes_no_intervalo", sql`${tabela.bytes} between 0 and 1000000000`),
    check(
      "orcamento_fotos_largura_positiva",
      sql`${tabela.larguraPx} is null or ${tabela.larguraPx} > 0`,
    ),
    check(
      "orcamento_fotos_altura_positiva",
      sql`${tabela.alturaPx} is null or ${tabela.alturaPx} > 0`,
    ),
    check(
      "orcamento_fotos_arquivo_formato",
      sql`${tabela.arquivo} ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'`,
    ),
    index("orcamento_fotos_orcamento_idx").on(tabela.orcamentoId),
  ],
);

// Histórico de revisão de "Atualizar preços" (D-07/D-23) — SEM `atualizado_em` e sem gatilho,
// a mesma exceção "só inserção" que `execucoes_backup` já usa: cada revisão é uma linha nova,
// nenhuma linha é alterada depois de escrita. `snapshot` aqui é o congelamento da revisão
// ANTERIOR, guardado no momento em que uma nova revisão nasce.
export const orcamentoRevisoes = pgTable(
  "orcamento_revisoes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orcamentoId: uuid("orcamento_id")
      .notNull()
      .references(() => orcamentos.id),
    revisao: integer("revisao").notNull(),
    enviadoEm: timestamp("enviado_em", { withTimezone: true }),
    totalCentavos: integer("total_centavos").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("orcamento_revisoes_orcamento_revisao_uk").on(tabela.orcamentoId, tabela.revisao),
    check(
      "orcamento_revisoes_total_no_intervalo",
      sql`${tabela.totalCentavos} between 0 and 1000000000`,
    ),
    index("orcamento_revisoes_orcamento_idx").on(tabela.orcamentoId),
  ],
);

// Tabela de uma linha por ano, para a numeração `ORC-{ano}-{sequencial}` (D-06, RESEARCH.md
// Pattern 1). Incrementada por `insert ... on conflict do update ... returning` DENTRO da mesma
// transação que grava o orçamento (`lib/orcamentos/numero.ts`) — nunca `select max(...)+1`.
// Nenhuma coluna de data: é um contador, não um registro de histórico.
export const contadoresOrcamento = pgTable(
  "contadores_orcamento",
  {
    ano: integer("ano").primaryKey(),
    ultimoNumero: integer("ultimo_numero").notNull().default(0),
  },
  (tabela) => [
    check("contadores_orcamento_ano_no_intervalo", sql`${tabela.ano} between 2020 and 2200`),
    check(
      "contadores_orcamento_ultimo_numero_no_intervalo",
      sql`${tabela.ultimoNumero} between 0 and 999999`,
    ),
  ],
);

// Fase 04.6, plano 07 — Anotações da casa (migração 0022, D-08/GES-10): uma folha só,
// compartilhada por toda a casa — o que um escreve, o outro vê. `linhaUnica` + `unique` + `check`
// é o MESMO molde de `aberturaConfiguracao`/`configuracaoFinanceira` acima: a garantia de linha
// única mora no BANCO, não na disciplina da aplicação. `salvoPor` é ANULÁVEL — nulo significa
// "ninguém salvou ainda", o estado que a semente da migração 0022 cria (mesmo comentário de
// `parametrosPrecificacao.criadoPor` acima: nulo = nasceu com a migração, sem usuário logado).
//
// 🔴 `atualizadoEm` É A MARCA DE VERSÃO usada para detectar escrita velha (D-08): quem gravá-lo à
// mão, em vez de deixar o gatilho `tocar_atualizado_em_anotacoes_da_casa` (migração 0022) fazer
// isso, transforma a detecção numa comparação que a própria aplicação controla — e ela deixa de
// detectar qualquer coisa. `decidirGravacao` (lib/anotacoes/folha.ts) compara este valor DENTRO
// da transação que grava, depois de travar a linha com `select ... for update` — comparado fora
// da transação, a janela entre ler e escrever é exatamente o defeito que D-08 pede para fechar.
// `texto` tem `check` de comprimento espelhando o limite do Zod (`LIMITE_DE_CARACTERES` em
// `lib/anotacoes/folha.ts`, 10.000) — `length()` do Postgres conta caracteres, não bytes.
export const anotacoesDaCasa = pgTable(
  "anotacoes_da_casa",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    linhaUnica: boolean("linha_unica").notNull().default(true),
    texto: text("texto").notNull().default(""),
    salvoPor: uuid("salvo_por").references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("anotacoes_da_casa_linha_unica_uk").on(tabela.linhaUnica),
    check("anotacoes_da_casa_linha_unica", sql`${tabela.linhaUnica}`),
    check("anotacoes_da_casa_texto_comprimento", sql`length(${tabela.texto}) <= 10000`),
  ],
);

// ─────────────────────────────────────────────────────────────────────────────────────────────
// Fase 06 — Estoque (migração 0023_estoque). O LIVRO IMUTÁVEL de onde o saldo sai.
//
// D-01 (ADENDO §1): NÃO existe tabela de materiais — o Estoque trabalha sobre `itens_catalogo`
// com `controla_estoque`. EST-02: NÃO existe coluna de saldo nem view de saldos em lugar nenhum —
// o saldo é `SUM(quantidade_milesimos)` e o valor em estoque é `SUM(valor_centavos)` sobre esta
// tabela, lidos por `lib/estoque/consultas.ts::listarSaldos`. Correção é um AJUSTE (linha nova);
// cancelamento é um ESTORNO (linha nova que aponta para a original por `estorno_de_id`). A migração
// 0023 revoga `update` e `delete` de `amassa_app` — é o `revoke` que a 0003 antecipava.
//
// D-02 (ADENDO §3): a origem é `venda` · `compra` · `producao` · `manual`. `producao` existe no
// modelo mas nada a produz até o redesenho da Produção.
//
// Deliberadamente SEM `atualizado_em` e SEM gatilho de toque — a exceção que
// `02-MODELO-DE-DADOS.md` §0 abre para esta tabela (a mesma de `execucoes_backup` acima): linha
// escrita nunca é alterada.
//
// A ORDEM do livro é `numero` (identity), NUNCA `criado_em`: `now()` é o instante de INÍCIO da
// transação — todas as linhas de uma venda empatam, e uma transação que começou antes e comitou
// depois ficaria "antes" (06-RESEARCH.md §Pergunta 4).
//
// 🔴 D-33 — ordem de publicação: o código que grava aqui de dentro da venda e da compra QUEBRA TODA
// VENDA se chegar à produção antes da migração. Backup → migração 0023 → conferência de fora → só
// então o código (roteiro do plano 06-11). A migração só ACRESCENTA, então o código antigo roda com
// ela aplicada.
//
// Quantidade em MILÉSIMOS inteiros e dinheiro em CENTAVOS inteiros, ambos `bigint` (Pitfall 11: a
// linha de venda aceita 99.999 unidades e a ficha 999.999 por unidade — passa de 2^31). O valor de
// cada linha é decidido por `lib/estoque/custo.ts` (custo médio móvel, D-25), sob a trava de
// `lib/estoque/gravacao.ts` — a única porta de escrita desta tabela.
export const origemMovimentacao = pgEnum("origem_movimentacao", [
  "venda",
  "compra",
  "producao",
  "manual",
]);
export const tipoMovimentacao = pgEnum("tipo_movimentacao", ["entrada", "saida", "ajuste"]);
// Os cinco destinos da saída MANUAL (D-15), cada um com a área que paga em
// `lib/estoque/destinos.ts` (D-14). "Venda na loja" não existe: venda só nasce no Financeiro.
// Fase 5 (D-06, migração 0026): o sexto, `uso_livre`, NO FIM (o `drizzle-kit` gera `ADD VALUE`),
// gravado só pela Agenda ao encerrar um uso livre, sempre com `uso_livre_id`.
export const destinoSaida = pgEnum("destino_saida", [
  "aula",
  "encomenda",
  "cafeteria",
  "atelie",
  "perda",
  "uso_livre",
]);
export const motivoMovimentacao = pgEnum("motivo_movimentacao", ["saldo_inicial", "peca_pronta"]);

export const movimentacoesEstoque = pgTable(
  "movimentacoes_estoque",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    numero: bigint("numero", { mode: "number" }).notNull().generatedAlwaysAsIdentity(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => itensCatalogo.id),
    origem: origemMovimentacao("origem").notNull(),
    tipo: tipoMovimentacao("tipo").notNull(),
    motivo: motivoMovimentacao("motivo"),
    destino: destinoSaida("destino"),
    // A área do Financeiro que PAGOU esta saída: saída manual pelo destino (D-14), venda pela
    // categoria de venda da linha (D-27). Decidida no servidor, nunca aceita do cliente.
    area: areaFinanceira("area"),
    // Com sinal: entrada > 0, saída < 0, ajuste qualquer (a diferença contra o saldo do instante).
    quantidadeMilesimos: bigint("quantidade_milesimos", { mode: "number" }).notNull(),
    // Efeito COM SINAL no valor em estoque (custo médio do instante, D-07).
    valorCentavos: bigint("valor_centavos", { mode: "number" }).notNull(),
    // O que se pagou/digitou numa entrada ("quanto custou ao todo", nota da compra). Pode diferir
    // de `valor_centavos` quando a entrada chega com saldo negativo e reprecifica (caso 4).
    valorInformadoCentavos: bigint("valor_informado_centavos", { mode: "number" }),
    // O que se contou na prateleira — obrigatório no ajuste, permitido no saldo inicial.
    saldoContadoMilesimos: bigint("saldo_contado_milesimos", { mode: "number" }),
    documentoId: uuid("documento_id").references(() => documentos.id),
    documentoLinhaId: uuid("documento_linha_id").references(() => documentoLinhas.id),
    // Fase 06.1 (migração 0024): "encomenda_id" é o nome histórico do vínculo com a ORDEM DE
    // PRODUÇÃO — aponta para `ordens_producao` desde a 0024. Até a 0023 apontava para `encomendas`
    // com `on delete set null` (Pitfall 10 da Fase 06: `excluirEncomenda` apagava de verdade). A
    // ordem não se apaga (`revoke delete` para `amassa_app`), então o vínculo não tem `on delete`.
    // Na saída manual é o "Consumo em encomenda" ligado à ordem; na entrada `producao` (peça
    // pronta que entra no Estoque na conclusão) é obrigatório — os `check`s abaixo.
    encomendaId: uuid("encomenda_id").references(() => ordensProducao.id),
    // Qual material do previsto da ordem esta baixa cobre (Fase 06.1) — só na saída manual
    // "consumo em encomenda" ligada a uma ordem.
    materialDaOrdem: materialDaOrdem("material_da_ordem"),
    // Fase 5 — Agenda (D-06, migração 0026): o uso livre que consumiu este material — só na saída
    // manual de destino `uso_livre`, e obrigatório nela (os dois `check`s abaixo). Sem `on delete`:
    // o uso livre com baixa não se apaga.
    usoLivreId: uuid("uso_livre_id").references((): AnyPgColumn => usosLivres.id),
    // Texto livre curto: a turma da saída "Consumo em aula" (continua em texto livre — o uso livre é
    // que tem vínculo real), "o que aconteceu?", motivo do ajuste.
    nota: text("nota"),
    // Quick 261211-jgz (migração 0039): o evento da Agenda cuja baixa ("Aconteceu: dar baixa") consumiu este
    // material — só na saída manual de destino `aula` (o check abaixo). Sem `on delete`: evento não se apaga.
    // `eventos` é declarado depois: referência preguiçosa.
    eventoId: uuid("evento_id").references((): AnyPgColumn => eventos.id),
    // Um estorno por original (restrição única abaixo).
    estornoDeId: uuid("estorno_de_id").references((): AnyPgColumn => movimentacoesEstoque.id),
    registradoPor: uuid("registrado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("movimentacoes_estoque_numero_uk").on(tabela.numero),
    unique("movimentacoes_estoque_estorno_de_uk").on(tabela.estornoDeId),
    check("movimentacoes_estoque_quantidade_nao_zero", sql`${tabela.quantidadeMilesimos} <> 0`),
    check(
      "movimentacoes_estoque_sinal_do_tipo",
      sql`(${tabela.tipo} = 'entrada' and ${tabela.quantidadeMilesimos} > 0) or (${tabela.tipo} = 'saida' and ${tabela.quantidadeMilesimos} < 0) or ${tabela.tipo} = 'ajuste'`,
    ),
    // Venda só sai (ou estorna entrando); compra só entra (ou estorna saindo); produção só entra;
    // manual só é estorno ENTRANDO — a baixa de material de uma ordem, desfeita (quick 261226-dbx, 0045; até
    // 26/12/2026 manual nunca era estorno).
    check(
      "movimentacoes_estoque_origem_tipo_estorno",
      sql`(${tabela.origem} = 'venda' and ((${tabela.tipo} = 'saida' and ${tabela.estornoDeId} is null) or (${tabela.tipo} = 'entrada' and ${tabela.estornoDeId} is not null))) or (${tabela.origem} = 'compra' and ((${tabela.tipo} = 'entrada' and ${tabela.estornoDeId} is null) or (${tabela.tipo} = 'saida' and ${tabela.estornoDeId} is not null))) or (${tabela.origem} = 'producao' and ${tabela.tipo} = 'entrada' and ${tabela.estornoDeId} is null) or (${tabela.origem} = 'manual' and (${tabela.estornoDeId} is null or ${tabela.tipo} = 'entrada'))`,
    ),
    check(
      "movimentacoes_estoque_documento_da_origem",
      sql`(${tabela.documentoId} is not null) = (${tabela.origem} in ('venda', 'compra'))`,
    ),
    check(
      "movimentacoes_estoque_destino_da_saida_manual",
      sql`(${tabela.destino} is not null) = (${tabela.origem} = 'manual' and ${tabela.tipo} = 'saida')`,
    ),
    check(
      "movimentacoes_estoque_destino_exige_area",
      sql`${tabela.destino} is null or ${tabela.area} is not null`,
    ),
    check(
      "movimentacoes_estoque_venda_exige_area",
      sql`${tabela.origem} <> 'venda' or ${tabela.area} is not null`,
    ),
    // Fase 06.1: substitui `movimentacoes_estoque_encomenda_so_no_destino_encomenda` — o vínculo
    // com a ordem vale na saída "consumo em encomenda" E na entrada da produção.
    check(
      "movimentacoes_estoque_ordem_so_no_destino_encomenda_ou_producao",
      sql`${tabela.encomendaId} is null or ${tabela.destino} = 'encomenda' or ${tabela.origem} = 'producao'`,
    ),
    check(
      "movimentacoes_estoque_producao_com_ordem",
      sql`${tabela.origem} <> 'producao' or ${tabela.encomendaId} is not null`,
    ),
    check(
      "movimentacoes_estoque_material_da_ordem_so_na_baixa",
      sql`${tabela.materialDaOrdem} is null or (${tabela.origem} = 'manual' and ${tabela.destino} = 'encomenda' and ${tabela.encomendaId} is not null)`,
    ),
    check(
      "movimentacoes_estoque_valor_informado_da_entrada",
      sql`(${tabela.valorInformadoCentavos} is not null) = (${tabela.tipo} = 'entrada')`,
    ),
    check(
      "movimentacoes_estoque_valor_informado_nao_negativo",
      sql`${tabela.valorInformadoCentavos} is null or ${tabela.valorInformadoCentavos} >= 0`,
    ),
    check(
      "movimentacoes_estoque_saldo_contado_nao_negativo",
      sql`${tabela.saldoContadoMilesimos} is null or ${tabela.saldoContadoMilesimos} >= 0`,
    ),
    check(
      "movimentacoes_estoque_ajuste_exige_saldo_contado",
      sql`${tabela.tipo} <> 'ajuste' or ${tabela.saldoContadoMilesimos} is not null`,
    ),
    check(
      "movimentacoes_estoque_saldo_contado_so_ajuste_ou_inicial",
      sql`${tabela.saldoContadoMilesimos} is null or ${tabela.tipo} = 'ajuste' or ${tabela.motivo} = 'saldo_inicial'`,
    ),
    check(
      "movimentacoes_estoque_motivo_so_manual",
      sql`${tabela.motivo} is null or ${tabela.origem} = 'manual'`,
    ),
    check(
      "movimentacoes_estoque_motivo_do_tipo",
      sql`${tabela.motivo} is null or (${tabela.motivo} = 'saldo_inicial' and ${tabela.tipo} in ('entrada', 'ajuste')) or (${tabela.motivo} = 'peca_pronta' and ${tabela.tipo} = 'entrada')`,
    ),
    // D-06: o enum comparado COMO TEXTO (`::text`). O migrador do Drizzle aplica todas as
    // pendentes numa transação só, e o Postgres 17 recusa o literal de um valor de enum acrescentado
    // na mesma transação ("unsafe use of new value", Pitfall 1) — o texto não instancia o valor.
    check(
      "movimentacoes_estoque_uso_livre_so_no_destino_uso_livre",
      sql`${tabela.usoLivreId} is null or ${tabela.destino}::text = 'uso_livre'`,
    ),
    check(
      "movimentacoes_estoque_destino_uso_livre_com_vinculo",
      sql`${tabela.destino} is null or ${tabela.destino}::text <> 'uso_livre' or ${tabela.usoLivreId} is not null`,
    ),
    check(
      "movimentacoes_estoque_nota_comprimento",
      sql`${tabela.nota} is null or length(trim(${tabela.nota})) between 1 and 160`,
    ),
    index("movimentacoes_estoque_item_numero_idx").on(tabela.itemId, tabela.numero),
    index("movimentacoes_estoque_documento_idx").on(tabela.documentoId),
    index("movimentacoes_estoque_criado_em_idx").on(tabela.criadoEm),
    index("movimentacoes_estoque_uso_livre_idx").on(tabela.usoLivreId),
    // Fase 06.5 (D-26, migração 0031): o consumo e a peça pronta de uma ordem, lidos por ordem.
    index("movimentacoes_estoque_encomenda_idx").on(tabela.encomendaId),
    // Quick 261211-jgz (0039): `aula` é valor antigo do enum — literal seguro, sem `::text`.
    check(
      "movimentacoes_estoque_evento_so_no_destino_aula",
      sql`${tabela.eventoId} is null or ${tabela.destino} = 'aula'`,
    ),
    index("movimentacoes_estoque_evento_idx").on(tabela.eventoId),
  ],
);

// =================================================================================================
// Fase 5 — Agenda (migração 0026_agenda). Turmas fixas, aulas e oficinas avulsas, dia fechado, a
// lista de quem vem a cada data com a presença, a mensalidade do mês e o uso livre do espaço — e o
// cadastro de PESSOAS (`clientes`, D-01). Datas civis em `date` (`mode: "string"`); horas de
// parede em `time` (o `pg` devolve "19:00:00" — `lib/agenda/horario.ts` aceita com e sem segundos,
// Pitfall 9); carimbos em `timestamptz`; dinheiro em centavos `integer`; material em milésimos
// `bigint`. Nenhuma tabela da fase guarda dinheiro PAGO: "pago" é sempre derivado de `documentos` +
// `parcelas` do Financeiro pelo `documento_id` (§5, AGE-15). Nenhuma FK de dinheiro ou de livro
// (`documento_id`, `uso_livre_id`, `movimentacao_id`) tem `on delete`: nada aqui apaga venda nem
// movimentação (AGE-20).
// =================================================================================================

// `contratado` (quick 261211-guo, 0038): o evento contratado — aniversário, empresa —, sempre na Agenda e nunca no
// site. Entrou no FIM da lista com `ALTER TYPE … ADD VALUE`; o porquê do `::text` está no comentário de `eventos`.
export const tipoEvento = pgEnum("tipo_evento", ["turma", "avulsa", "fechado", "contratado"]);
// Onde acontece o evento contratado (0038): no ateliê (ocupa o espaço) ou no local do cliente.
export const localEvento = pgEnum("local_evento", ["atelie", "cliente"]);
export const tipoInscricao = pgEnum("tipo_inscricao", ["aluno", "reposicao", "experimental", "oficina"]);
// "Nada marcado" é NULL na coluna, nunca um valor do enum.
export const presencaDaInscricao = pgEnum("presenca", ["veio", "faltou"]);
export const estadoUsoLivre = pgEnum("estado_uso_livre", ["reservado", "no_espaco", "encerrado"]);

// D-01 — o cadastro de pessoas, decisão de identidade do dono: "ACRESCENTAR AO LADO AGORA, PROMOVER
// DEPOIS". `clientes` nasce AO LADO de `documentos.pessoa_nome`, que continua com o mesmo tipo, o
// mesmo check e sendo preenchido por toda venda (o nome congelado no momento da venda — o Caixa, o
// extrato, o PDF e o Mês leem `pessoa_nome`). `documentos.cliente_id` é NULO por padrão, sem
// `on delete`, com o check `documentos_cliente_exige_pessoa_nome`; só as vendas criadas pela Agenda
// gravam o vínculo. A Venda manual, o Orçamento (`orcamentos.cliente_nome`) e a Produção
// (`ordens_producao.cliente_nome`) continuam com texto livre nesta fase — ligá-los ao cadastro é a
// ideia ADIADA do CONTEXT. Ninguém "corrige" isto apagando `pessoa_nome` nem tornando `cliente_id`
// obrigatório. Homônimos são permitidos (D-16): o índice por nome normalizado NÃO é único. Pessoa
// não se apaga (`revoke delete` na 0026): vendas, presenças e mensalidades apontam para ela.
export const clientes = pgTable(
  "clientes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    telefone: text("telefone"),
    criadoPor: uuid("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    // O mesmo teto de `documentos.pessoa_nome`: o nome sempre cabe na venda.
    check("clientes_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 160`),
    check(
      "clientes_telefone_comprimento",
      sql`${tabela.telefone} is null or length(trim(${tabela.telefone})) between 1 and 40`,
    ),
    // `nome_normalizado()` é criada à mão na 0026, ANTES deste índice (minúsculas, sem acento,
    // espaços colapsados) — "Joao" acha "João" no celular.
    index("clientes_nome_normalizado_idx").on(sql`nome_normalizado(${tabela.nome})`),
  ],
);

// A turma fixa (D-03): um dia da semana, um horário, vagas e a mensalidade. As DATAS da turma são
// linhas de `eventos` (tipo `turma`); editar a turma muda só as datas futuras. Desativar é
// `ativa = false` com o carimbo — turma não se apaga (`revoke delete`).
export const turmas = pgTable(
  "turmas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    // 0 = domingo … 6 = sábado (o `getDay()` do protótipo).
    diaSemana: smallint("dia_semana").notNull(),
    inicio: time("inicio").notNull(),
    fim: time("fim").notNull(),
    vagas: integer("vagas").notNull(),
    mensalidadeCentavos: integer("mensalidade_centavos").notNull(),
    // Até 28: `make_date` nunca cai num dia que o mês não tem.
    diaVencimento: integer("dia_vencimento").notNull(),
    publica: boolean("publica").notNull().default(true),
    ativa: boolean("ativa").notNull().default(true),
    desativadaEm: timestamp("desativada_em", { withTimezone: true }),
    desativadaPor: uuid("desativada_por").references(() => usuarios.id),
    criadoPor: uuid("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("turmas_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    check("turmas_dia_semana_faixa", sql`${tabela.diaSemana} between 0 and 6`),
    check("turmas_fim_depois_do_inicio", sql`${tabela.fim} > ${tabela.inicio}`),
    check("turmas_vagas_faixa", sql`${tabela.vagas} between 1 and 999`),
    check(
      "turmas_mensalidade_faixa",
      sql`${tabela.mensalidadeCentavos} between 1 and 1000000000`,
    ),
    check("turmas_dia_vencimento_faixa", sql`${tabela.diaVencimento} between 1 and 28`),
    check("turmas_ativa_coerente", sql`${tabela.ativa} = (${tabela.desativadaEm} is null)`),
    check(
      "turmas_desativada_por",
      sql`${tabela.desativadaEm} is null or ${tabela.desativadaPor} is not null`,
    ),
  ],
);

// Quem é aluno de qual turma, e desde/até quando. Sair da turma é `saiu_em`, nunca apagar a linha
// (`revoke delete`); a mesma pessoa pode voltar depois (linha nova). Uma matrícula ATIVA por
// pessoa e turma (índice único parcial).
export const turmaAlunos = pgTable(
  "turma_alunos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    turmaId: uuid("turma_id")
      .notNull()
      .references(() => turmas.id),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id),
    entrouEm: date("entrou_em", { mode: "string" }).notNull(),
    saiuEm: date("saiu_em", { mode: "string" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "turma_alunos_saida_depois_da_entrada",
      sql`${tabela.saiuEm} is null or ${tabela.saiuEm} >= ${tabela.entrouEm}`,
    ),
    uniqueIndex("turma_alunos_ativo_uk")
      .on(tabela.turmaId, tabela.clienteId)
      .where(sql`${tabela.saiuEm} is null`),
  ],
);

// Uma DATA na agenda: a data de uma turma fixa, uma aula/oficina avulsa ou o dia fechado ("dia
// todo", com o motivo em `titulo`). Cancelar uma data é `cancelado_em` (a data continua visível
// riscada); o dia fechado não se cancela, remove-se.
//
// Quick 261211-guo (0038) — eventos lançados pela FICHA e o EVENTO CONTRATADO:
//   * `ficha_evento_id` + `copia_da_ficha` andam juntas: a ficha usada e a cópia do dia (o custo de cada
//     material pelo custo médio daquele dia, calculada no servidor por `copiaDaFicha`, nunca vinda do
//     navegador); `tema` é opcional. Só em avulsa e contratado. Apagar ficha usada dá 23503 (sem `on delete`).
//   * O contratado guarda os CONVIDADOS em `vagas` (o check `eventos_aula_com_horario` já exige vagas,
//     início e fim) e NUNCA `preco_centavos`: o valor mora na venda ligada por `documento_id` (a soma das
//     parcelas — o Financeiro é a fonte do dinheiro). Sempre com cliente, local, venda e título; nunca público.
//   * REGRA DA TRANSAÇÃO: o migrador do Drizzle aplica as pendentes numa transação só e o Postgres não deixa
//     USAR um valor novo de enum antes do commit. Por isso todo check que cita `contratado` compara COMO TEXTO
//     (`tipo::text = 'contratado'`, molde da 0026) — senão a 0038 (ou o banco do e2e criado do zero) falharia.
export const eventos = pgTable(
  "eventos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    tipo: tipoEvento("tipo").notNull(),
    data: date("data", { mode: "string" }).notNull(),
    inicio: time("inicio"),
    fim: time("fim"),
    titulo: text("titulo"),
    turmaId: uuid("turma_id").references(() => turmas.id),
    vagas: integer("vagas"),
    precoCentavos: integer("preco_centavos"),
    publico: boolean("publico").notNull().default(false),
    // 0038 (quick 261211-guo). `fichasEvento` é declarado depois: referência preguiçosa.
    fichaEventoId: uuid("ficha_evento_id").references((): AnyPgColumn => fichasEvento.id),
    copiaDaFicha: jsonb("copia_da_ficha").$type<CopiaDaFicha>(),
    tema: text("tema"),
    clienteId: uuid("cliente_id").references(() => clientes.id),
    local: localEvento("local"),
    endereco: text("endereco"),
    documentoId: uuid("documento_id").references(() => documentos.id),
    canceladoEm: timestamp("cancelado_em", { withTimezone: true }),
    canceladoPor: uuid("cancelado_por").references(() => usuarios.id),
    // 0039 (quick 261211-jgz): a baixa do evento ("Aconteceu: dar baixa") — quando, quem e quantas pessoas
    // vieram. As três juntas; uma vez só (`update … where baixa_em is null` sob a trava do evento).
    baixaEm: timestamp("baixa_em", { withTimezone: true }),
    baixaPor: uuid("baixa_por").references(() => usuarios.id),
    pessoasVieram: integer("pessoas_vieram"),
    criadoPor: uuid("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "eventos_turma_so_no_tipo_turma",
      sql`(${tabela.tipo} = 'turma') = (${tabela.turmaId} is not null)`,
    ),
    check(
      "eventos_fechado_sem_aula",
      sql`${tabela.tipo} <> 'fechado' or (${tabela.inicio} is null and ${tabela.fim} is null and ${tabela.vagas} is null and ${tabela.precoCentavos} is null and not ${tabela.publico} and ${tabela.canceladoEm} is null and ${tabela.titulo} is not null)`,
    ),
    check(
      "eventos_aula_com_horario",
      sql`${tabela.tipo} = 'fechado' or (${tabela.inicio} is not null and ${tabela.fim} is not null and ${tabela.vagas} is not null and ${tabela.fim} > ${tabela.inicio})`,
    ),
    check(
      "eventos_avulsa_com_titulo_e_preco",
      sql`${tabela.tipo} <> 'avulsa' or (${tabela.titulo} is not null and ${tabela.precoCentavos} is not null)`,
    ),
    check(
      "eventos_titulo_comprimento",
      sql`${tabela.titulo} is null or length(trim(${tabela.titulo})) between 1 and 120`,
    ),
    check("eventos_vagas_faixa", sql`${tabela.vagas} is null or ${tabela.vagas} between 1 and 999`),
    check(
      "eventos_preco_faixa",
      sql`${tabela.precoCentavos} is null or ${tabela.precoCentavos} between 0 and 1000000000`,
    ),
    check(
      "eventos_cancelado_por",
      sql`${tabela.canceladoEm} is null or ${tabela.canceladoPor} is not null`,
    ),
    // NULL não colide: avulsa e fechado (sem turma) nunca conflitam aqui.
    unique("eventos_turma_data_uk").on(tabela.turmaId, tabela.data),
    index("eventos_data_idx").on(tabela.data),
    // ——— 0038 (quick 261211-guo). Todo literal `contratado` comparado COMO TEXTO (regra da transação, acima).
    check(
      "eventos_ficha_e_copia_juntas",
      sql`(${tabela.fichaEventoId} is null) = (${tabela.copiaDaFicha} is null)`,
    ),
    check(
      "eventos_ficha_so_em_avulsa_ou_contratado",
      sql`${tabela.fichaEventoId} is null or ${tabela.tipo}::text in ('avulsa', 'contratado')`,
    ),
    check(
      "eventos_tema_comprimento",
      sql`${tabela.tema} is null or length(trim(${tabela.tema})) between 1 and 80`,
    ),
    check(
      "eventos_tema_so_em_avulsa_ou_contratado",
      sql`${tabela.tema} is null or ${tabela.tipo}::text in ('avulsa', 'contratado')`,
    ),
    check(
      "eventos_contratado_completo",
      sql`${tabela.tipo}::text <> 'contratado' or (${tabela.clienteId} is not null and ${tabela.local} is not null and ${tabela.documentoId} is not null and ${tabela.titulo} is not null and not ${tabela.publico} and ${tabela.turmaId} is null and ${tabela.precoCentavos} is null)`,
    ),
    check(
      "eventos_dados_do_contratado_so_nele",
      sql`${tabela.tipo}::text = 'contratado' or (${tabela.clienteId} is null and ${tabela.local} is null and ${tabela.endereco} is null and ${tabela.documentoId} is null)`,
    ),
    check(
      "eventos_endereco_so_no_cliente",
      sql`${tabela.endereco} is null or ${tabela.local} = 'cliente'`,
    ),
    check(
      "eventos_endereco_comprimento",
      sql`${tabela.endereco} is null or length(trim(${tabela.endereco})) between 1 and 200`,
    ),
    unique("eventos_documento_uk").on(tabela.documentoId),
    index("eventos_cliente_idx").on(tabela.clienteId),
    index("eventos_ficha_idx").on(tabela.fichaEventoId),
    // ——— 0039 (quick 261211-jgz): a baixa. `contratado` comparado COMO TEXTO (o banco do e2e aplica a 0038 e a
    // 0039 numa transação só, e o valor novo do enum não pode ser usado como literal nela).
    check(
      "eventos_baixa_completa",
      sql`(${tabela.baixaEm} is null) = (${tabela.baixaPor} is null) and (${tabela.baixaEm} is null) = (${tabela.pessoasVieram} is null)`,
    ),
    check(
      "eventos_baixa_so_pela_ficha_ou_contratado",
      sql`${tabela.baixaEm} is null or ${tabela.tipo}::text = 'contratado' or (${tabela.tipo}::text = 'avulsa' and ${tabela.fichaEventoId} is not null)`,
    ),
    check(
      "eventos_baixa_nao_cancelada",
      sql`${tabela.baixaEm} is null or ${tabela.canceladoEm} is null`,
    ),
    check(
      "eventos_pessoas_vieram_faixa",
      sql`${tabela.pessoasVieram} is null or ${tabela.pessoasVieram} between 0 and 999`,
    ),
  ],
);

// Quem vem numa data, com a presença. "Pago" é derivado do `documento_id` (a venda do Financeiro),
// nunca uma coluna. A dispensa (D-09) é o "não cobrar desta vez", com o motivo. O crédito de
// reposição é derivado das linhas (faltas com direito − reposições), nunca uma coluna "saldo".
export const inscricoes = pgTable(
  "inscricoes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    eventoId: uuid("evento_id")
      .notNull()
      .references(() => eventos.id),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id),
    tipo: tipoInscricao("tipo").notNull(),
    presenca: presencaDaInscricao("presenca"),
    direitoARepor: boolean("direito_a_repor").notNull().default(false),
    cobrar: boolean("cobrar").notNull().default(false),
    valorCentavos: integer("valor_centavos"),
    documentoId: uuid("documento_id").references(() => documentos.id),
    dispensadaEm: timestamp("dispensada_em", { withTimezone: true }),
    dispensadaPor: uuid("dispensada_por").references(() => usuarios.id),
    motivoDispensa: text("motivo_dispensa"),
    criadoPor: uuid("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "inscricoes_direito_so_com_falta",
      sql`not ${tabela.direitoARepor} or (${tabela.presenca} is not null and ${tabela.presenca} = 'faltou' and ${tabela.tipo} in ('aluno','experimental'))`,
    ),
    check("inscricoes_cobrar_com_valor", sql`${tabela.cobrar} = (${tabela.valorCentavos} is not null)`),
    check("inscricoes_reposicao_nao_cobra", sql`${tabela.tipo} <> 'reposicao' or not ${tabela.cobrar}`),
    // O aluno paga pela mensalidade, nunca pela data.
    check("inscricoes_aluno_nao_cobra", sql`${tabela.tipo} <> 'aluno' or not ${tabela.cobrar}`),
    check("inscricoes_oficina_cobra", sql`${tabela.tipo} <> 'oficina' or ${tabela.cobrar}`),
    check(
      "inscricoes_valor_faixa",
      sql`${tabela.valorCentavos} is null or ${tabela.valorCentavos} between 0 and 1000000000`,
    ),
    check("inscricoes_venda_so_cobrada", sql`${tabela.documentoId} is null or ${tabela.cobrar}`),
    check("inscricoes_dispensa_so_cobrada", sql`${tabela.dispensadaEm} is null or ${tabela.cobrar}`),
    check(
      "inscricoes_dispensada_por",
      sql`${tabela.dispensadaEm} is null or ${tabela.dispensadaPor} is not null`,
    ),
    check(
      "inscricoes_motivo_so_com_dispensa",
      sql`${tabela.motivoDispensa} is null or (${tabela.dispensadaEm} is not null and length(trim(${tabela.motivoDispensa})) between 1 and 200)`,
    ),
    unique("inscricoes_evento_cliente_uk").on(tabela.eventoId, tabela.clienteId),
    index("inscricoes_cliente_idx").on(tabela.clienteId),
    index("inscricoes_documento_idx").on(tabela.documentoId),
  ],
);

// A mensalidade de um aluno numa turma num mês (D-02): nasce ao abrir a tela, por
// `insert … on conflict do nothing` na chave única `mensalidades_turma_cliente_mes_uk` — idempotente
// sem "já existe?". `mes` é sempre o dia 1. Proporcional = `aulas_restantes`/`aulas_no_mes` juntos.
// Não se apaga (`revoke delete`): a dispensa (D-09) é o "não cobrar este mês".
export const mensalidades = pgTable(
  "mensalidades",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    turmaId: uuid("turma_id")
      .notNull()
      .references(() => turmas.id),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id),
    mes: date("mes", { mode: "string" }).notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    aulasRestantes: integer("aulas_restantes"),
    aulasNoMes: integer("aulas_no_mes"),
    vencimento: date("vencimento", { mode: "string" }).notNull(),
    documentoId: uuid("documento_id").references(() => documentos.id),
    dispensadaEm: timestamp("dispensada_em", { withTimezone: true }),
    dispensadaPor: uuid("dispensada_por").references(() => usuarios.id),
    motivoDispensa: text("motivo_dispensa"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("mensalidades_mes_primeiro_dia", sql`extract(day from ${tabela.mes}) = 1`),
    // Proporcional zero não nasce (AGE-07).
    check("mensalidades_valor_faixa", sql`${tabela.valorCentavos} between 1 and 1000000000`),
    check(
      "mensalidades_proporcional_junto",
      sql`(${tabela.aulasRestantes} is null) = (${tabela.aulasNoMes} is null)`,
    ),
    check(
      "mensalidades_proporcional_faixa",
      sql`${tabela.aulasRestantes} is null or (${tabela.aulasRestantes} > 0 and ${tabela.aulasRestantes} < ${tabela.aulasNoMes})`,
    ),
    check(
      "mensalidades_vencimento_no_mes",
      sql`date_trunc('month', ${tabela.vencimento})::date = ${tabela.mes}`,
    ),
    check(
      "mensalidades_dispensada_por",
      sql`${tabela.dispensadaEm} is null or ${tabela.dispensadaPor} is not null`,
    ),
    check(
      "mensalidades_motivo_so_com_dispensa",
      sql`${tabela.motivoDispensa} is null or (${tabela.dispensadaEm} is not null and length(trim(${tabela.motivoDispensa})) between 1 and 200)`,
    ),
    unique("mensalidades_turma_cliente_mes_uk").on(tabela.turmaId, tabela.clienteId, tabela.mes),
    index("mensalidades_documento_idx").on(tabela.documentoId),
    // Fase 06.5 (D-26, migração 0031): a única acima começa por `turma_id` e não serve a quem lê
    // as mensalidades de uma pessoa.
    index("mensalidades_cliente_idx").on(tabela.clienteId),
  ],
);

// O uso livre do espaço (AGE-13): reservado → no espaço → encerrado. No encerramento, as horas
// cheias, o preço da hora e o valor ficam CONGELADOS aqui (o preço do Catálogo pode mudar depois).
// A reserva não iniciada se apaga (por ação sob trava); o encerrado com venda ou baixa não — as FKs
// sem `on delete` de `documento_id` e de `movimentacoes_estoque.uso_livre_id` impedem.
export const usosLivres = pgTable(
  "usos_livres",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id),
    data: date("data", { mode: "string" }).notNull(),
    chegadaPrevista: time("chegada_prevista").notNull(),
    horasPrevistas: integer("horas_previstas").notNull(),
    pessoas: integer("pessoas").notNull(),
    estado: estadoUsoLivre("estado").notNull().default("reservado"),
    chegada: time("chegada"),
    saida: time("saida"),
    horasCheias: integer("horas_cheias"),
    precoHoraCentavos: integer("preco_hora_centavos"),
    valorCentavos: integer("valor_centavos"),
    documentoId: uuid("documento_id").references(() => documentos.id),
    criadoPor: uuid("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    // Dispensa do uso livre só com a venda cancelada — decisão do dono no chat, 02/10/2026
    // (VERIFICACAO-COWORK-05 §2 item 2; refina a D-09; migração 0027). Mesma mecânica de
    // `mensalidades`: quem, quando e o motivo opcional; nada se apaga, o “Desfazer” limpa as três.
    dispensadaEm: timestamp("dispensada_em", { withTimezone: true }),
    dispensadaPor: uuid("dispensada_por").references(() => usuarios.id),
    motivoDispensa: text("motivo_dispensa"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("usos_livres_horas_previstas_faixa", sql`${tabela.horasPrevistas} between 1 and 12`),
    check("usos_livres_pessoas_faixa", sql`${tabela.pessoas} between 1 and 50`),
    check(
      "usos_livres_chegada_por_estado",
      sql`(${tabela.estado} = 'reservado') = (${tabela.chegada} is null)`,
    ),
    check(
      "usos_livres_encerrado_completo",
      sql`(${tabela.estado} = 'encerrado' and ${tabela.saida} is not null and ${tabela.horasCheias} is not null and ${tabela.precoHoraCentavos} is not null and ${tabela.valorCentavos} is not null) or (${tabela.estado} <> 'encerrado' and ${tabela.saida} is null and ${tabela.horasCheias} is null and ${tabela.precoHoraCentavos} is null and ${tabela.valorCentavos} is null)`,
    ),
    check(
      "usos_livres_saida_depois_da_chegada",
      sql`${tabela.saida} is null or ${tabela.saida} > ${tabela.chegada}`,
    ),
    check(
      "usos_livres_horas_cheias_faixa",
      sql`${tabela.horasCheias} is null or ${tabela.horasCheias} between 1 and 24`,
    ),
    check(
      "usos_livres_valor_faixa",
      sql`${tabela.valorCentavos} is null or ${tabela.valorCentavos} between 0 and 1000000000`,
    ),
    check(
      "usos_livres_venda_so_encerrado",
      sql`${tabela.documentoId} is null or ${tabela.estado} = 'encerrado'`,
    ),
    // Dispensa do uso livre só com a venda cancelada — decisão do dono, 02/10/2026; a venda cancelada é
    // conferida pela ação sob trava, o check garante que há venda (e que o uso está encerrado).
    check(
      "usos_livres_dispensada_por",
      sql`${tabela.dispensadaEm} is null or ${tabela.dispensadaPor} is not null`,
    ),
    check(
      "usos_livres_motivo_so_com_dispensa",
      sql`${tabela.motivoDispensa} is null or (${tabela.dispensadaEm} is not null and length(trim(${tabela.motivoDispensa})) between 1 and 200)`,
    ),
    check(
      "usos_livres_dispensa_so_com_venda",
      sql`${tabela.dispensadaEm} is null or (${tabela.estado} = 'encerrado' and ${tabela.documentoId} is not null)`,
    ),
    index("usos_livres_data_idx").on(tabela.data),
    index("usos_livres_documento_idx").on(tabela.documentoId),
    // Fase 06.5 (D-26, migração 0031): os usos livres de uma pessoa.
    index("usos_livres_cliente_idx").on(tabela.clienteId),
  ],
);

// O material usado num uso livre: incluso (não cobra) ou cobrado. O preço unitário e o valor são
// CONGELADOS no encerramento (D-14), só no cobrado. A baixa do Estoque (D-06) nasce no encerramento
// e fica ligada por `movimentacao_id` — uma baixa por linha.
export const usosLivresMaterial = pgTable(
  "usos_livres_material",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    usoLivreId: uuid("uso_livre_id")
      .notNull()
      .references(() => usosLivres.id),
    itemId: uuid("item_id")
      .notNull()
      .references(() => itensCatalogo.id),
    quantidadeMilesimos: bigint("quantidade_milesimos", { mode: "number" }).notNull(),
    cobrar: boolean("cobrar").notNull(),
    precoUnitarioCentavos: integer("preco_unitario_centavos"),
    valorCentavos: integer("valor_centavos"),
    movimentacaoId: uuid("movimentacao_id").references(() => movimentacoesEstoque.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "usos_livres_material_quantidade_positiva",
      sql`${tabela.quantidadeMilesimos} > 0`,
    ),
    check(
      "usos_livres_material_incluso_sem_preco",
      sql`${tabela.cobrar} or (${tabela.precoUnitarioCentavos} is null and ${tabela.valorCentavos} is null)`,
    ),
    check(
      "usos_livres_material_preco_junto",
      sql`(${tabela.precoUnitarioCentavos} is null) = (${tabela.valorCentavos} is null)`,
    ),
    check(
      "usos_livres_material_cobrado_baixado_tem_preco",
      sql`not ${tabela.cobrar} or ${tabela.movimentacaoId} is null or ${tabela.precoUnitarioCentavos} is not null`,
    ),
    unique("usos_livres_material_movimentacao_uk").on(tabela.movimentacaoId),
    index("usos_livres_material_uso_idx").on(tabela.usoLivreId),
  ],
);

// ---------------------------------------------------------------------------------------------
// Quick 261211-fa2 (0037, fichas de evento — entrega 1 de 4; decisões do Theo no chat de 11/12/2026,
// `.planning/ideias/eventos-fichas-e-portfolio.md`). A FICHA é o modelo de preço de um tipo de evento
// (D-01: mora na Agenda, aba "Fichas"): o preço (D-04), o material por pessoa escolhido do Estoque (D-05,
// valorado AO VIVO pelo custo médio atual — nada congelado aqui; a entrega 2 congela a cópia no evento),
// os outros custos (D-06) e o meio de pagamento estimado (D-08). A conta mora em `lib/agenda/ficha-evento.ts`.
// D-02: estas três tabelas não escrevem em Estoque nem no Financeiro — só apontam para `itens_catalogo`.
// `id` estável e "arquivar em vez de apagar" deixam a entrega 2 pendurar o evento na ficha sem migração nova.

// D-03: "evento contratado" (a Agenda já tem "dia fechado" no tipo do evento).
export const tipoFichaEvento = pgEnum("tipo_ficha_evento", [
  "aula_avulsa",
  "oficina",
  "aniversario",
  "evento_contratado",
]);
// D-04: preço por pessoa (com mínimo opcional) OU pacote até N pessoas + valor por pessoa a mais.
export const modeloPrecoFicha = pgEnum("modelo_preco_ficha", ["por_pessoa", "pacote"]);
// D-06: o outro custo vale uma vez por evento ou uma vez por pessoa.
export const baseCustoFicha = pgEnum("base_custo_ficha", ["evento", "pessoa"]);

export const fichasEvento = pgTable(
  "fichas_evento",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    tipo: tipoFichaEvento("tipo").notNull(),
    vagas: integer("vagas").notNull(),
    observacao: text("observacao"),
    modeloPreco: modeloPrecoFicha("modelo_preco").notNull(),
    precoPessoaCentavos: integer("preco_pessoa_centavos"),
    minimoPessoas: integer("minimo_pessoas"),
    pacoteCentavos: integer("pacote_centavos"),
    pacoteAtePessoas: integer("pacote_ate_pessoas"),
    extraPessoaCentavos: integer("extra_pessoa_centavos"),
    // D-08: Pix e dinheiro não pagam taxa; cartão usa a taxa de `configuracao_financeira`.
    meioEstimado: formaPagamento("meio_estimado").notNull().default("pix"),
    // Nula = ativa. Arquivar tira da lista principal sem apagar (a entrega 2 vai apontar para a ficha).
    arquivadaEm: timestamp("arquivada_em", { withTimezone: true }),
    criadoPor: uuid("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("fichas_evento_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    check("fichas_evento_vagas_faixa", sql`${tabela.vagas} between 1 and 999`),
    check(
      "fichas_evento_observacao_comprimento",
      sql`${tabela.observacao} is null or length(trim(${tabela.observacao})) between 1 and 500`,
    ),
    check(
      "fichas_evento_dinheiro_faixa",
      sql`(${tabela.precoPessoaCentavos} is null or ${tabela.precoPessoaCentavos} between 0 and 1000000000)
        and (${tabela.pacoteCentavos} is null or ${tabela.pacoteCentavos} between 0 and 1000000000)
        and (${tabela.extraPessoaCentavos} is null or ${tabela.extraPessoaCentavos} between 0 and 1000000000)`,
    ),
    check(
      "fichas_evento_pessoas_faixa",
      sql`(${tabela.minimoPessoas} is null or ${tabela.minimoPessoas} between 1 and 999)
        and (${tabela.pacoteAtePessoas} is null or ${tabela.pacoteAtePessoas} between 1 and 999)`,
    ),
    check(
      "fichas_evento_modelo_coerente",
      sql`(${tabela.modeloPreco} = 'por_pessoa'
          and ${tabela.precoPessoaCentavos} is not null and ${tabela.precoPessoaCentavos} >= 1
          and ${tabela.pacoteCentavos} is null and ${tabela.pacoteAtePessoas} is null and ${tabela.extraPessoaCentavos} is null)
        or (${tabela.modeloPreco} = 'pacote'
          and ${tabela.pacoteCentavos} is not null and ${tabela.pacoteCentavos} >= 1
          and ${tabela.pacoteAtePessoas} is not null and ${tabela.pacoteAtePessoas} >= 1
          and ${tabela.extraPessoaCentavos} is not null and ${tabela.extraPessoaCentavos} >= 0
          and ${tabela.precoPessoaCentavos} is null and ${tabela.minimoPessoas} is null)`,
    ),
    index("fichas_evento_arquivada_idx").on(tabela.arquivadaEm),
  ],
);

// Uma linha de material POR PESSOA (D-05). `quantidade_milesimos` na unidade do item; durável (pincel,
// avental) divide o custo pelos `usos`. As linhas são parte da ficha: `on delete cascade`. O item não
// tem `on delete` — itens do catálogo não se apagam (desativam).
export const fichaEventoMateriais = pgTable(
  "ficha_evento_materiais",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    fichaEventoId: uuid("ficha_evento_id")
      .notNull()
      .references(() => fichasEvento.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => itensCatalogo.id),
    quantidadeMilesimos: integer("quantidade_milesimos").notNull(),
    duravel: boolean("duravel").notNull().default(false),
    usos: integer("usos"),
    posicao: integer("posicao").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("ficha_evento_materiais_item_uk").on(tabela.fichaEventoId, tabela.itemId),
    check(
      "ficha_evento_materiais_quantidade_faixa",
      sql`${tabela.quantidadeMilesimos} between 1 and 999999000`,
    ),
    check(
      "ficha_evento_materiais_duravel_com_usos",
      sql`${tabela.duravel} = (${tabela.usos} is not null)`,
    ),
    check(
      "ficha_evento_materiais_usos_faixa",
      sql`${tabela.usos} is null or ${tabela.usos} between 2 and 100000`,
    ),
    check("ficha_evento_materiais_posicao_nao_negativa", sql`${tabela.posicao} >= 0`),
    index("ficha_evento_materiais_ficha_idx").on(tabela.fichaEventoId, tabela.posicao),
    index("ficha_evento_materiais_item_idx").on(tabela.itemId),
  ],
);

// Um outro custo da ficha (D-06): deslocamento, professora convidada, monitora… por evento ou por pessoa.
export const fichaEventoCustos = pgTable(
  "ficha_evento_custos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    fichaEventoId: uuid("ficha_evento_id")
      .notNull()
      .references(() => fichasEvento.id, { onDelete: "cascade" }),
    descricao: text("descricao").notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    base: baseCustoFicha("base").notNull(),
    posicao: integer("posicao").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "ficha_evento_custos_descricao_comprimento",
      sql`length(trim(${tabela.descricao})) between 1 and 120`,
    ),
    check("ficha_evento_custos_valor_faixa", sql`${tabela.valorCentavos} between 1 and 1000000000`),
    check("ficha_evento_custos_posicao_nao_negativa", sql`${tabela.posicao} >= 0`),
    index("ficha_evento_custos_ficha_idx").on(tabela.fichaEventoId, tabela.posicao),
  ],
);

// ---------------------------------------------------------------------------------------------
// Fase 06.2 — Fornecedores (migração 0028_fornecedores). Cadastros → Fornecedores: quem vende para
// o ateliê, como falar com ele, em que condições, e os arquivos dele. Consulta — nada aqui vira
// número. O único vínculo com o resto do sistema é `documentos.fornecedor_id` (D-04, acima).

// O tipo do anexo (BRIEFING §3). "Tabela de preços" é o único que tem "vale desde".
export const tipoAnexoFornecedor = pgEnum("tipo_anexo_fornecedor", [
  "tabela",
  "catalogo",
  "nota",
  "outro",
]);

// O fornecedor. Só o nome é obrigatório; a área é o enum do Financeiro (`areaFinanceira`), que só
// serve para o filtro da lista. Fornecedor NÃO se apaga (`revoke delete` na 0028, FRN-03):
// anexos e despesas apontam para ele; desativar (`ativo = false`) é o único jeito de tirar da
// lista e dos seletores. `criado_por`/`atualizado_por` são obrigatórios e sem `on delete` —
// usuário também não se apaga, desativa.
//
// Os tetos dos textos são os MESMOS de `esquemaFornecedor` (`lib/fornecedores/esquemas.ts`): o
// Zod dá a frase embaixo do campo; o check é a barreira se o Zod for contornado. Mudar um teto é
// mudar os dois, no mesmo commit.
export const fornecedores = pgTable(
  "fornecedores",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    vende: text("vende"),
    area: areaFinanceira("area").notNull(),
    cidadeEntrega: text("cidade_entrega"),
    whatsapp: text("whatsapp"),
    pessoaContato: text("pessoa_contato"),
    site: text("site"),
    // Quick 261209-fxm (09/12/2026; migração 0032_logins): era `email`, renomeada com o dado junto.
    // Texto livre — o lembrete do que se digita para entrar no site do fornecedor; senha nunca.
    login: text("login"),
    pagamentoPrazo: text("pagamento_prazo"),
    observacoes: text("observacoes"),
    ativo: boolean("ativo").notNull().default(true),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: uuid("atualizado_por")
      .notNull()
      .references(() => usuarios.id),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("fornecedores_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    check(
      "fornecedores_vende_comprimento",
      sql`${tabela.vende} is null or length(trim(${tabela.vende})) between 1 and 160`,
    ),
    check(
      "fornecedores_cidade_entrega_comprimento",
      sql`${tabela.cidadeEntrega} is null or length(trim(${tabela.cidadeEntrega})) between 1 and 160`,
    ),
    check(
      "fornecedores_whatsapp_comprimento",
      sql`${tabela.whatsapp} is null or length(trim(${tabela.whatsapp})) between 1 and 40`,
    ),
    check(
      "fornecedores_pessoa_contato_comprimento",
      sql`${tabela.pessoaContato} is null or length(trim(${tabela.pessoaContato})) between 1 and 160`,
    ),
    check(
      "fornecedores_site_comprimento",
      sql`${tabela.site} is null or length(trim(${tabela.site})) between 1 and 300`,
    ),
    check(
      "fornecedores_login_comprimento",
      sql`${tabela.login} is null or length(trim(${tabela.login})) between 1 and 160`,
    ),
    check(
      "fornecedores_pagamento_prazo_comprimento",
      sql`${tabela.pagamentoPrazo} is null or length(trim(${tabela.pagamentoPrazo})) between 1 and 160`,
    ),
    check(
      "fornecedores_observacoes_comprimento",
      sql`${tabela.observacoes} is null or length(${tabela.observacoes}) between 1 and 4000`,
    ),
    // D-06: nome único ENTRE ATIVOS, sem distinção de caixa NEM de acento — `nome_normalizado()`
    // (a função imutável da 0026: minúsculas, sem acento, apara e colapsa espaços), no molde de
    // `clientes_nome_normalizado_idx` (expressão) + `turma_alunos_ativo_uk` (parcial). "Argila Goias"
    // e "Argila Goiás" não convivem ativos. Troca do dono no chat, 03/10/2026 — antes era
    // `lower(trim(nome))`, a letra do BRIEFING §2, com acento contando. Reativar um desativado cujo
    // nome um ativo já usa dá 23505 (Pitfall 11).
    uniqueIndex("fornecedores_nome_ativo_uk")
      .on(sql`nome_normalizado(${tabela.nome})`)
      .where(sql`${tabela.ativo}`),
  ],
);

// Um arquivo do fornecedor (tabela de preços, catálogo, nota). Só se insere e se tira — sem
// `atualizado_em`; tirar o anexo é o ÚNICO "apagar" do módulo (FRN-10), por isso esta tabela FICA
// com o `delete` do `amassa_app`. `arquivo_caminho` guarda SÓ o nome gerado pelo servidor
// (`<uuid>.<ext>`), nunca caminho absoluto — o diretório vem do ambiente
// (`CAMINHO_ANEXOS_FORNECEDORES`), como `orcamento_fotos.arquivo`; o check de formato fecha a porta
// de travessia de caminho (`../`) antes de qualquer código de leitura existir.
export const fornecedorAnexos = pgTable(
  "fornecedor_anexos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    fornecedorId: uuid("fornecedor_id")
      .notNull()
      .references(() => fornecedores.id),
    nome: text("nome").notNull(),
    tipo: tipoAnexoFornecedor("tipo").notNull(),
    // Dia civil (só para tabela de preços): nulo = vale pela data de envio.
    valeDesde: date("vale_desde", { mode: "string" }),
    nota: text("nota"),
    arquivoCaminho: text("arquivo_caminho").notNull(),
    arquivoTipo: text("arquivo_tipo").notNull(),
    arquivoBytes: integer("arquivo_bytes").notNull(),
    extensao: text("extensao").notNull(),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check(
      "fornecedor_anexos_nome_comprimento",
      sql`length(trim(${tabela.nome})) between 1 and 120`,
    ),
    check(
      "fornecedor_anexos_nota_comprimento",
      sql`${tabela.nota} is null or length(trim(${tabela.nota})) between 1 and 160`,
    ),
    check(
      "fornecedor_anexos_vale_desde_so_tabela",
      sql`${tabela.valeDesde} is null or ${tabela.tipo} = 'tabela'`,
    ),
    check(
      "fornecedor_anexos_extensao_valida",
      sql`${tabela.extensao} in ('pdf','jpg','xlsx','xls','csv')`,
    ),
    check(
      "fornecedor_anexos_arquivo_formato",
      sql`${tabela.arquivoCaminho} ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(pdf|jpg|xlsx|xls|csv)$'`,
    ),
    // O sufixo do arquivo é a extensão gravada — as duas colunas nunca contam histórias diferentes.
    check(
      "fornecedor_anexos_arquivo_coerente",
      sql`right(${tabela.arquivoCaminho}, length(${tabela.extensao}) + 1) = '.' || ${tabela.extensao}`,
    ),
    // 20 MiB (20 971 520 bytes, o maior limite do BRIEFING §3) cabe com folga.
    check(
      "fornecedor_anexos_bytes_no_intervalo",
      sql`${tabela.arquivoBytes} between 1 and 21000000`,
    ),
    unique("fornecedor_anexos_arquivo_uk").on(tabela.arquivoCaminho),
    index("fornecedor_anexos_fornecedor_idx").on(tabela.fornecedorId),
  ],
);

// Quick 261209-fxm (09/12/2026; migração 0032_logins) — os logins de sites que NÃO são fornecedores,
// mostrados nos cartões da seção "Informações e logins" do Início, ao lado dos fornecedores ativos que
// têm Site ou Login no cadastro. SEM SENHA, de propósito (decisão do Theo): o Login é só o lembrete do
// que se digita ("cnpj", "email", o usuário) — a senha é uma que a casa sabe de cor. Nome obrigatório;
// Site e Login opcionais, mas pelo menos um dos dois (`logins_avulsos_site_ou_login`).
//
// Se apaga de verdade, com confirmação na tela (como os lembretes): a 0032 dá o `delete` ao
// `amassa_app` e `conferirLoginsAvulsos` (`test:migracoes`) afirma que apagar funciona.
// `criado_por`/`atualizado_por` sem `on delete` — usuário não se apaga, desativa.
//
// Os tetos são os MESMOS de `lib/logins/esquemas.ts`: o Zod dá a frase; o check é a barreira se o
// Zod for contornado. Mudar um é mudar os dois, no mesmo commit.
export const loginsAvulsos = pgTable(
  "logins_avulsos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    nome: text("nome").notNull(),
    site: text("site"),
    login: text("login"),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: uuid("atualizado_por")
      .notNull()
      .references(() => usuarios.id),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("logins_avulsos_nome_comprimento", sql`length(trim(${tabela.nome})) between 1 and 120`),
    check(
      "logins_avulsos_site_comprimento",
      sql`${tabela.site} is null or length(trim(${tabela.site})) between 1 and 300`,
    ),
    check(
      "logins_avulsos_login_comprimento",
      sql`${tabela.login} is null or length(trim(${tabela.login})) between 1 and 160`,
    ),
    check("logins_avulsos_site_ou_login", sql`${tabela.site} is not null or ${tabela.login} is not null`),
  ],
);

// Fase 06.3 — Lembretes (BRIEFING §2). A lista "Para fazer" ao lado da folha da casa, no Início.
// Da casa: todo usuário vê e mexe em todos; `quem` é só uma ETIQUETA (nulo = "geral"), nunca um
// filtro de permissão. Feito não apaga: grava `feito_em`/`feito_por` (os dois juntos — check
// `lembretes_feito_coerente`); desfazer limpa os dois. `criado_por`/`quem`/`feito_por` sem `on
// delete` — usuário não se apaga, desativa.
//
// 🔴 EXCEÇÃO DELIBERADA (LMB-08, decisão do dono em 02/10/2026): esta tabela MANTÉM o `delete` do
// `amassa_app` — lembrete não é registro de dinheiro, estoque nem cadastro, e "Excluir" apaga a
// linha de verdade. A 0029 NÃO tem `revoke delete`; `conferirLembretes` (`test:migracoes`) afirma
// que apagar funciona. Não "corrija" acrescentando uma retirada do privilégio.
//
// O teto do texto é o MESMO de `esquemaCriarLembrete` (`lib/lembretes/esquemas.ts`): o Zod dá a
// frase; o check é a barreira se o Zod for contornado. Mudar um é mudar os dois, no mesmo commit.
export const lembretes = pgTable(
  "lembretes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    texto: text("texto").notNull(),
    // Dia civil; nulo = sem data.
    paraQuando: date("para_quando", { mode: "string" }),
    // Nulo = "geral".
    quem: uuid("quem").references(() => usuarios.id),
    feitoEm: timestamp("feito_em", { withTimezone: true }),
    feitoPor: uuid("feito_por").references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("lembretes_texto_comprimento", sql`length(trim(${tabela.texto})) between 1 and 200`),
    check(
      "lembretes_feito_coerente",
      sql`(${tabela.feitoEm} is null) = (${tabela.feitoPor} is null)`,
    ),
    // BRIEFING §4: a lista lê "abertos" (`feito_em is null`) na ordem de `para_quando`.
    index("lembretes_feito_em_para_quando_idx").on(tabela.feitoEm, tabela.paraQuando),
  ],
);

// Fase 06.4 — Queimas: contagem (BRIEFING §2 e §6; migração 0030_queimas-contagem). O "o que
// queimou" opcional de cada queima: seis contadores inteiros ≥ 0 (Internas P · M · G, Externas
// P · M · G) e "o forno saiu cheio" (marcado por padrão). UMA linha por queima — a PK é a própria
// queima —, e a AUSÊNCIA da linha é o estado "sem contagem", válido e permanente ("Pular" não perde
// nada). A Queima NÃO guarda de quem é a peça: nenhuma coluna de cliente, ordem, encomenda ou aula
// (a Produção e a Agenda já sabem; aqui o que importa é o tamanho). E nada de "pago" fora do Caixa:
// nenhuma coluna de pagamento nem de venda nesta tabela — a situação das externas é DERIVADA das
// vendas ligadas em `queima_vendas`, abaixo.
//
// Os tetos (0..10000 por contador) e o "alguma peça" são os MESMOS de `esquemaContagem`
// (`lib/queimas/esquemas.ts`): o Zod dá a frase; o check é a barreira se o Zod for contornado.
// Mudar um é mudar os dois, no mesmo commit. Apagar a queima leva a contagem (cascade).
export const queimaContagens = pgTable(
  "queima_contagens",
  {
    queimaId: uuid("queima_id")
      .primaryKey()
      .references(() => queimas.id, { onDelete: "cascade" }),
    internasP: integer("internas_p").notNull().default(0),
    internasM: integer("internas_m").notNull().default(0),
    internasG: integer("internas_g").notNull().default(0),
    externasP: integer("externas_p").notNull().default(0),
    externasM: integer("externas_m").notNull().default(0),
    externasG: integer("externas_g").notNull().default(0),
    saiuCheio: boolean("saiu_cheio").notNull().default(true),
    contadoPor: uuid("contado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("queima_contagens_internas_p_faixa", sql`${tabela.internasP} between 0 and 10000`),
    check("queima_contagens_internas_m_faixa", sql`${tabela.internasM} between 0 and 10000`),
    check("queima_contagens_internas_g_faixa", sql`${tabela.internasG} between 0 and 10000`),
    check("queima_contagens_externas_p_faixa", sql`${tabela.externasP} between 0 and 10000`),
    check("queima_contagens_externas_m_faixa", sql`${tabela.externasM} between 0 and 10000`),
    check("queima_contagens_externas_g_faixa", sql`${tabela.externasG} between 0 and 10000`),
    // "Sem contagem" é a ausência da linha — uma linha com tudo zero não faz sentido.
    check(
      "queima_contagens_alguma_peca",
      sql`${tabela.internasP} + ${tabela.internasM} + ${tabela.internasG} + ${tabela.externasP} + ${tabela.externasM} + ${tabela.externasG} > 0`,
    ),
  ],
);

// Fase 06.4 — as vendas das externas de uma queima (D-07, decisão do dono em 04/10/2026: várias
// vendas por queima, uma por pessoa). Uma queima tem VÁRIAS vendas, cada uma com a SUA quantidade
// por tamanho (as peças de uma pessoa juntas, nunca uma venda por peça como regra); a PK no
// `documento_id` faz cada venda pertencer a UMA queima só. Sem `on delete` para `documentos`
// (molde `mensalidades.documento_id`): venda não se apaga, cancela. `queima_id` aponta a CONTAGEM,
// com cascade — não há vínculo sem contagem, e apagar a queima leva contagem e vínculos, enquanto
// as vendas continuam no Caixa.
//
// O que está lançado é DERIVADO, nada de situação guardada: só as vendas não canceladas somam —
// venda cancelada no Caixa devolve a quantidade dela a "a cobrar" (o princípio da D-08 da Agenda).
// O piso "Σ das vendas ativas ≤ externas da contagem, por tamanho" NÃO é check (é entre tabelas):
// mora em `lib/queimas/gravacao.ts`, sob a trava da linha da QUEIMA. Sem `atualizado_em`: o
// vínculo só nasce (insert), nunca é editado; some só pelo cascade.
export const queimaVendas = pgTable(
  "queima_vendas",
  {
    documentoId: uuid("documento_id")
      .primaryKey()
      .references(() => documentos.id),
    queimaId: uuid("queima_id")
      .notNull()
      .references(() => queimaContagens.queimaId, { onDelete: "cascade" }),
    quantidadeP: integer("quantidade_p").notNull().default(0),
    quantidadeM: integer("quantidade_m").notNull().default(0),
    quantidadeG: integer("quantidade_g").notNull().default(0),
    lancadoPor: uuid("lancado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("queima_vendas_p_faixa", sql`${tabela.quantidadeP} between 0 and 10000`),
    check("queima_vendas_m_faixa", sql`${tabela.quantidadeM} between 0 and 10000`),
    check("queima_vendas_g_faixa", sql`${tabela.quantidadeG} between 0 and 10000`),
    check(
      "queima_vendas_alguma_peca",
      sql`${tabela.quantidadeP} + ${tabela.quantidadeM} + ${tabela.quantidadeG} > 0`,
    ),
    index("queima_vendas_queima_idx").on(tabela.queimaId),
  ],
);

// Quick 261211-jgz (migração 0039) — as contas a pagar que a baixa de um evento lançou no Financeiro (molde
// `queima_vendas`). Uma linha por conta lançada pela baixa ("outros custos" da ficha e custos avulsos); a PK no
// `documento_id` faz cada conta pertencer a UM evento só. A correção no Caixa ("Corrigir") herda o vínculo: a
// conta corrigida ganha a sua linha com o mesmo evento, na transação da correção (DP-08). Só cresce: a 0039
// revoga `update` e `delete` de `amassa_app`. Sem `on delete`: nem conta nem evento se apagam.
export const despesasDoEvento = pgTable(
  "despesas_do_evento",
  {
    documentoId: uuid("documento_id")
      .primaryKey()
      .references(() => documentos.id),
    eventoId: uuid("evento_id")
      .notNull()
      .references(() => eventos.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [index("despesas_do_evento_evento_idx").on(tabela.eventoId)],
);

// Fase 06.5 — Polimento (D-18 / UI-D9, migração 0031): o vínculo entre um lançamento e a correção
// dele (“Corrigir” = cancelar o original e lançar o corrigido). Uma linha por correção: um original
// é corrigido UMA vez, um corrigido corrige UM original (as duas únicas), e nunca a si mesmo (o
// check). O vínculo mora NUMA TABELA À PARTE, e não numa coluna de `documentos`, de propósito: o
// Drizzle põe toda coluna do esquema em todo `insert`, e uma coluna nova em `documentos` faria TODA
// venda, despesa, “Recebi agora” e geração de contas falhar entre o `implantar` e o `db:migrate` do
// dono. À parte, a janela fica confinada ao “Corrigir”. Só cresce: a 0031 revoga `update` e `delete`
// de `amassa_app` (provado por `conferirPolimento`, no `test:migracoes`). Sem `atualizado_em`.
export const correcoesDeDocumento = pgTable(
  "correcoes_de_documento",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    originalId: uuid("original_id")
      .notNull()
      .references(() => documentos.id),
    corrigidoId: uuid("corrigido_id")
      .notNull()
      .references(() => documentos.id),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("correcoes_de_documento_original_uk").on(tabela.originalId),
    unique("correcoes_de_documento_corrigido_uk").on(tabela.corrigidoId),
    check(
      "correcoes_de_documento_original_diferente_do_corrigido",
      sql`${tabela.originalId} <> ${tabela.corrigidoId}`,
    ),
  ],
);

// Quick 261213-2vu (migração 0040) — o PORTFÓLIO em quatro galerias (desenho do Theo, 13/12/2026, que
// substituiu o portfólio por etapas da ideia de 11/12). Um álbum é de um `tipo`:
//   * `oficina` — título obrigatório, data e evento da Agenda opcionais (um evento tem no máximo um álbum);
//   * `aula` — um álbum por turma (única em `turma_id`);
//   * `pinturas` e `pecas` — um álbum fixo cada (índice único parcial), criado SOB DEMANDA pela aplicação
//     (`abrirGaleriaFixa`), nunca pela migração: a limpeza geral esvazia as tabelas e a semente sumiria.
// `no_site` nasce FALSE no banco: nada vai ao site por acidente; o álbum só aparece com `no_site` E pelo
// menos uma foto (`lib/portfolio/regras.ts`). `capa_foto_id` com `set null`: sem marca, a mais recente.
// Declarado no fim do arquivo porque aponta para `eventos` e `turmas`.
export const tipoAlbumPortfolio = pgEnum("tipo_album_portfolio", ["oficina", "aula", "pinturas", "pecas"]);

export const portfolioAlbuns = pgTable(
  "portfolio_albuns",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    tipo: tipoAlbumPortfolio("tipo").notNull(),
    titulo: text("titulo").notNull(),
    data: date("data", { mode: "string" }),
    // `set null`: apagar o evento (dia fechado removido, por exemplo) não leva o álbum junto.
    eventoId: uuid("evento_id").references(() => eventos.id, { onDelete: "set null" }),
    turmaId: uuid("turma_id").references(() => turmas.id),
    noSite: boolean("no_site").notNull().default(false),
    // `set null`: remover a foto que era capa devolve a capa ao padrão (a mais recente).
    capaFotoId: uuid("capa_foto_id").references((): AnyPgColumn => portfolioFotos.id, {
      onDelete: "set null",
    }),
    criadoPor: uuid("criado_por").references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("portfolio_albuns_titulo_comprimento", sql`length(trim(${tabela.titulo})) between 1 and 120`),
    check(
      "portfolio_albuns_turma_so_na_aula",
      sql`(${tabela.tipo} = 'aula') = (${tabela.turmaId} is not null)`,
    ),
    check(
      "portfolio_albuns_evento_so_na_oficina",
      sql`${tabela.eventoId} is null or ${tabela.tipo} = 'oficina'`,
    ),
    check(
      "portfolio_albuns_data_so_na_oficina",
      sql`${tabela.data} is null or ${tabela.tipo} = 'oficina'`,
    ),
    unique("portfolio_albuns_turma_uk").on(tabela.turmaId),
    unique("portfolio_albuns_evento_uk").on(tabela.eventoId),
    uniqueIndex("portfolio_albuns_galeria_fixa_uk")
      .on(tabela.tipo)
      .where(sql`${tabela.tipo} in ('pinturas', 'pecas')`),
    index("portfolio_albuns_tipo_no_site_idx").on(tabela.tipo, tabela.noSite),
  ],
);

// Uma foto de um álbum do portfólio. O arquivo mora na subpasta `portfolio/` da pasta de fotos
// (`lib/portfolio/caminho-fotos.ts`) — dentro do bind mount e do backup que já existem. Sem `on delete` no
// álbum: remover o álbum de oficina apaga as fotos explicitamente, na mesma transação (`removerAlbumDeOficina`).
// `data_da_foto` é a data CIVIL em que a foto foi tirada (padrão: hoje no ateliê; editável no envio).
export const portfolioFotos = pgTable(
  "portfolio_fotos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    albumId: uuid("album_id")
      .notNull()
      .references((): AnyPgColumn => portfolioAlbuns.id),
    arquivo: text("arquivo").notNull(),
    bytes: integer("bytes").notNull(),
    larguraPx: integer("largura_px"),
    alturaPx: integer("altura_px"),
    legenda: text("legenda"),
    dataDaFoto: date("data_da_foto", { mode: "string" }).notNull(),
    anexadoPor: uuid("anexado_por")
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    unique("portfolio_fotos_arquivo_uk").on(tabela.arquivo),
    check(
      "portfolio_fotos_arquivo_formato",
      // Barra dupla, como em `combinacao_fotos`: no template do `sql` uma barra só some.
      sql`${tabela.arquivo} ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.jpg$'`,
    ),
    check(
      "portfolio_fotos_legenda_comprimento",
      sql`${tabela.legenda} is null or length(trim(${tabela.legenda})) between 1 and 300`,
    ),
    check("portfolio_fotos_data_minima", sql`${tabela.dataDaFoto} >= '2020-01-01'`),
    check("portfolio_fotos_bytes_no_intervalo", sql`${tabela.bytes} between 0 and 1000000000`),
    check(
      "portfolio_fotos_largura_positiva",
      sql`${tabela.larguraPx} is null or ${tabela.larguraPx} > 0`,
    ),
    check(
      "portfolio_fotos_altura_positiva",
      sql`${tabela.alturaPx} is null or ${tabela.alturaPx} > 0`,
    ),
    index("portfolio_fotos_album_idx").on(tabela.albumId, tabela.dataDaFoto, tabela.criadoEm),
  ],
);

// Quick 261215-0og (migração 0041) — as INDICAÇÕES do site (`/indicacoes`): os links que a casa recomenda
// (afiliados e fornecedores), cadastrados em `/gestao/indicacoes`. O `tipo` é TEXTO na própria indicação (D-01:
// a lista do formulário é derivada — `lib/indicacoes/regras.ts`); `mostrar_no_site` nasce LIGADO (§5 do
// briefing: o que se cadastra é para ir ao ar); a ordem é global (`ordem`, a lista da gestão é uma só, D-11).
// A foto, quando há, mora em `fotos-orcamentos/indicacoes/` (`lib/indicacoes/caminho-fotos.ts`), nome uuid.jpg.
// As duas tabelas FICAM na limpeza geral (configuração da casa, como `logins_avulsos`).
export const indicacoes = pgTable(
  "indicacoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    titulo: text("titulo").notNull(),
    nota: text("nota"),
    url: text("url").notNull(),
    tipo: text("tipo").notNull(),
    cupom: text("cupom"),
    fotoCaminho: text("foto_caminho"),
    afiliado: boolean("afiliado").notNull().default(false),
    fixada: boolean("fixada").notNull().default(false),
    mostrarNoSite: boolean("mostrar_no_site").notNull().default(true),
    ordem: integer("ordem").notNull().default(0),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("indicacoes_titulo_comprimento", sql`char_length(btrim(${tabela.titulo})) between 1 and 70`),
    check(
      "indicacoes_nota_comprimento",
      sql`${tabela.nota} is null or char_length(btrim(${tabela.nota})) between 1 and 300`,
    ),
    check(
      "indicacoes_url_https",
      sql`${tabela.url} like 'https://%' and char_length(${tabela.url}) <= 2048`,
    ),
    check("indicacoes_tipo_comprimento", sql`char_length(btrim(${tabela.tipo})) between 1 and 30`),
    check("indicacoes_cupom_formato", sql`${tabela.cupom} is null or ${tabela.cupom} ~ '^[A-Z0-9_-]{1,24}$'`),
    check(
      "indicacoes_foto_formato",
      // A MESMA expressão de `portfolio_fotos_arquivo_formato` (barra dupla: no template do `sql` uma some).
      sql`${tabela.fotoCaminho} is null or ${tabela.fotoCaminho} ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.jpg$'`,
    ),
    unique("indicacoes_foto_caminho_uk").on(tabela.fotoCaminho),
    index("indicacoes_site_ordem_idx").on(tabela.mostrarNoSite, tabela.ordem),
  ],
);

// Os cliques de cada indicação, somados por DIA (D-05): nada de quem clicou — sem cookie, IP ou navegador.
// `dia` pela função `hoje_brasilia()` (0002), nunca pelo relógio do app. `on delete cascade`: remover a
// indicação leva o histórico (o §5 diz isso na confirmação). Teto de 10.000 por dia (`CLIQUES_POR_DIA_NO_MAXIMO`).
export const indicacaoCliques = pgTable(
  "indicacao_cliques",
  {
    indicacaoId: uuid("indicacao_id")
      .notNull()
      .references(() => indicacoes.id, { onDelete: "cascade" }),
    dia: date("dia", { mode: "string" }).notNull().default(sql`hoje_brasilia()`),
    total: integer("total").notNull().default(1),
  },
  (tabela) => [
    primaryKey({ name: "indicacao_cliques_pk", columns: [tabela.indicacaoId, tabela.dia] }),
    check("indicacao_cliques_total_faixa", sql`${tabela.total} between 1 and 10000`),
  ],
);

// Quick 261223-2bh (migração 0044) — as POSTAGENS (`/gestao/postagens`): o calendário do Instagram da casa, só
// para planejar (nada é publicado daqui). `foto`, `carrossel` e `reels` contam como feed; `story` e `repost`, como
// stories (`lib/postagens/regras.ts`).
export const formatoPostagem = pgEnum("formato_postagem", ["foto", "carrossel", "reels", "story", "repost"]);
export const situacaoPostagem = pgEnum("situacao_postagem", ["planejado", "pronto", "postado"]);

// Os assuntos (Cerâmica, Café…), cada um com a cor da faixa dos posts. Semeados pela 0044; ainda sem tela de
// cadastro (o código os acha pela `chave`). Ficam na limpeza geral, como `categorias`.
export const assuntosPostagem = pgTable(
  "assuntos_postagem",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chave: text("chave").notNull(),
    nome: text("nome").notNull(),
    cor: text("cor").notNull(),
    ordem: integer("ordem").notNull().default(0),
  },
  (tabela) => [
    unique("assuntos_postagem_chave_uk").on(tabela.chave),
    check("assuntos_postagem_nome_comprimento", sql`char_length(btrim(${tabela.nome})) between 1 and 40`),
    check("assuntos_postagem_cor_formato", sql`${tabela.cor} ~ '^#[0-9A-Fa-f]{6}$'`),
  ],
);

// Um post planejado. `data` nula = está em Ideias; a `hora` só existe com dia. `evento_id` é o evento da Agenda que
// o post divulga (a Agenda nunca é escrita daqui); se o evento for apagado, o post fica, sem a ligação. Os tetos são
// os MESMOS de `lib/postagens/esquemas.ts`: o Zod dá a frase, o check é a barreira. Mudar um é mudar os dois.
// Mantém o `delete` do `amassa_app`, como `lembretes`: apagar um post apaga a linha.
export const postagens = pgTable(
  "postagens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    titulo: text("titulo").notNull(),
    formato: formatoPostagem("formato").notNull(),
    data: date("data", { mode: "string" }),
    hora: time("hora"),
    assuntoId: uuid("assunto_id")
      .notNull()
      .references(() => assuntosPostagem.id),
    legenda: text("legenda").notNull().default(""),
    responsavelId: uuid("responsavel_id")
      .notNull()
      .references(() => usuarios.id),
    situacao: situacaoPostagem("situacao").notNull().default("planejado"),
    link: text("link"),
    eventoId: uuid("evento_id").references(() => eventos.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabela) => [
    check("postagens_titulo_comprimento", sql`char_length(btrim(${tabela.titulo})) between 1 and 120`),
    check("postagens_hora_so_com_data", sql`${tabela.hora} is null or ${tabela.data} is not null`),
    check("postagens_legenda_teto", sql`char_length(${tabela.legenda}) <= 5000`),
    check(
      "postagens_link_http",
      sql`${tabela.link} is null or (${tabela.link} ~ '^https?://' and char_length(${tabela.link}) <= 2048)`,
    ),
    index("postagens_data_idx").on(tabela.data),
    index("postagens_evento_idx").on(tabela.eventoId),
  ],
);
