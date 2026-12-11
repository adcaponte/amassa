-- Vem depois da 0038.
-- Quick 261211-jgz (11/12/2026) — "Aconteceu: dar baixa", entrega 3 de 4 da ideia aceita pelo Theo no chat em
-- 11/12/2026 (`.planning/ideias/eventos-fichas-e-portfolio.md`). Depois que a data de um evento lançado pela
-- ficha (ou de um evento contratado) chega, a baixa diz quantas pessoas vieram, tira o material do Estoque e
-- lança os outros custos como contas a pagar no Financeiro — numa transação e uma vez só. O que faz, uma frase
-- por item:
--   * acrescenta a `eventos` as colunas anuláveis `baixa_em`, `baixa_por` (→ usuarios, sem `on delete`) e
--     `pessoas_vieram`, com quatro checks: as três juntas; baixa só em avulsa com ficha ou contratado; evento
--     baixado não está cancelado; pessoas entre 0 e 999;
--   * acrescenta a `movimentacoes_estoque` a coluna anulável `evento_id` (→ eventos), o check "só na saída de
--     destino `aula`" e um índice;
--   * cria `despesas_do_evento` (PK `documento_id` → documentos, `evento_id` → eventos, índice): uma linha por
--     conta a pagar lançada pela baixa; só cresce (`revoke update, delete` de `amassa_app`, à mão abaixo);
--   * troca o check `categorias_chave_do_sistema_valida` por uma lista MAIOR (+ `custos_evento`) — nada do que
--     hoje vale passa a ser recusado;
--   * a categoria "Custos de eventos" (custo · espaço, chave `custos_evento`), no molde da 0036 (adotar →
--     criar), idempotente: adota uma "Custos de eventos" custo · espaço sem chave; senão cria "Custos de
--     eventos"; se o nome já for de outra categoria (outro grupo/área), cria "Custos de eventos (espaço)".
--
-- REGRA DA TRANSAÇÃO (a da 0038): o banco do e2e e o `test:migracoes` aplicam a 0038 e a 0039 numa transação
-- só, e o valor `contratado` do enum, acrescentado na 0038, não pode ser usado como literal nela. Por isso o
-- check da baixa compara `"tipo"::text`. `aula` (destino) é valor antigo: literal seguro.
--
-- Nada é apagado: só ADD COLUMN, CREATE TABLE, CREATE INDEX, ADD/DROP do check que só cresce, ADD CONSTRAINT,
-- REVOKE e INSERT/UPDATE que preenche (a chave, nunca `= null`) — `scripts/migracoes-pendentes.mjs` a
-- classifica "automatica" (provado no teste unitário e no `test:migracoes`), e o pipeline a aplica sozinho
-- depois do backup (Roteiro 27). Nenhuma mudança de servidor.
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). Se o app novo
-- subir sobre o banco sem a 0039: a semana e a folha do evento leem colunas que não existem e mostram o erro de
-- carregar; `/api/health/baixa-eventos` responde 503. Gerada por `npm run db:generate -- --name
-- baixa-de-eventos` e completada à mão (cabeçalho, o `revoke` e o dado da categoria). Desfazer: outra
-- migração (tira colunas e tabela — essa seria destrutiva).

CREATE TABLE "despesas_do_evento" (
	"documento_id" uuid PRIMARY KEY NOT NULL,
	"evento_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "categorias" DROP CONSTRAINT "categorias_chave_do_sistema_valida";--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "baixa_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "baixa_por" uuid;--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "pessoas_vieram" integer;--> statement-breakpoint
ALTER TABLE "movimentacoes_estoque" ADD COLUMN "evento_id" uuid;--> statement-breakpoint
ALTER TABLE "despesas_do_evento" ADD CONSTRAINT "despesas_do_evento_documento_id_documentos_id_fk" FOREIGN KEY ("documento_id") REFERENCES "public"."documentos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "despesas_do_evento" ADD CONSTRAINT "despesas_do_evento_evento_id_eventos_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."eventos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "despesas_do_evento_evento_idx" ON "despesas_do_evento" USING btree ("evento_id");--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_baixa_por_usuarios_id_fk" FOREIGN KEY ("baixa_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_evento_id_eventos_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."eventos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movimentacoes_estoque_evento_idx" ON "movimentacoes_estoque" USING btree ("evento_id");--> statement-breakpoint
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_chave_do_sistema_valida" CHECK ("categorias"."chave_do_sistema" is null or "categorias"."chave_do_sistema" in ('diferenca','argila','esmalte','insumo_pecas','custos_evento'));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_baixa_completa" CHECK (("eventos"."baixa_em" is null) = ("eventos"."baixa_por" is null) and ("eventos"."baixa_em" is null) = ("eventos"."pessoas_vieram" is null));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_baixa_so_pela_ficha_ou_contratado" CHECK ("eventos"."baixa_em" is null or "eventos"."tipo"::text = 'contratado' or ("eventos"."tipo"::text = 'avulsa' and "eventos"."ficha_evento_id" is not null));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_baixa_nao_cancelada" CHECK ("eventos"."baixa_em" is null or "eventos"."cancelado_em" is null);--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_pessoas_vieram_faixa" CHECK ("eventos"."pessoas_vieram" is null or "eventos"."pessoas_vieram" between 0 and 999);--> statement-breakpoint
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_evento_so_no_destino_aula" CHECK ("movimentacoes_estoque"."evento_id" is null or "movimentacoes_estoque"."destino" = 'aula');--> statement-breakpoint

-- (à mão) O vínculo das contas com o evento só cresce: a correção no Caixa ganha a SUA linha, nunca edita a
-- da original. A 0003 concede select/insert/update/delete a `amassa_app` em toda tabela nova (default
-- privileges) — por isso a retirada precisa ser explícita. Ficam `select` e `insert`.
revoke update, delete on despesas_do_evento from amassa_app;
--> statement-breakpoint

-- (à mão) "Custos de eventos" — adotar, depois criar (molde da 0036).
update categorias c
   set chave_do_sistema = 'custos_evento'
 where c.id = (
         select candidata.id
           from categorias candidata
          where lower(trim(candidata.nome)) = lower(trim('Custos de eventos'))
            and candidata.grupo = 'custo'
            and candidata.area = 'espaco'
            and candidata.chave_do_sistema is null
          limit 1
       )
   and not exists (select 1 from categorias where chave_do_sistema = 'custos_evento');
--> statement-breakpoint
insert into categorias (nome, grupo, area, chave_do_sistema)
select case
         when exists (select 1 from categorias where lower(trim(nome)) = lower(trim('Custos de eventos')))
           then 'Custos de eventos (espaço)'
         else 'Custos de eventos'
       end,
       'custo', 'espaco', 'custos_evento'
 where not exists (select 1 from categorias where chave_do_sistema = 'custos_evento')
on conflict do nothing;
