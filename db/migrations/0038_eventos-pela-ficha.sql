-- Vem depois da 0037.
-- Quick 261211-guo (11/12/2026) — eventos lançados pela ficha, entrega 2 de 4 (decisões do Theo no chat em
-- 11/12/2026, `.planning/ideias/eventos-fichas-e-portfolio.md`, D-01..D-11). O que faz, uma frase por item:
--   * acrescenta `contratado` ao `tipo_evento` — o evento contratado (aniversário, empresa), sempre na Agenda e
--     nunca no site;
--   * cria o tipo `local_evento` (no ateliê, no local do cliente);
--   * acrescenta a `eventos` as colunas anuláveis `ficha_evento_id` (a ficha usada, sem `on delete`),
--     `copia_da_ficha` (jsonb — a ficha como calculada no dia do lançamento), `tema`, `cliente_id`, `local`,
--     `endereco` e `documento_id` (a venda do contratado no Financeiro, única), com dois índices;
--   * acrescenta os checks: ficha e cópia juntas; ficha e tema só em avulsa/contratado; o contratado sempre com
--     cliente, local, venda e título, nunca público, sem turma e sem preço (o valor mora na venda); cliente,
--     local, endereço e venda só no contratado; endereço só no local do cliente; comprimentos.
-- Nada é apagado: só CREATE TYPE, ADD VALUE, ADD COLUMN, ADD CONSTRAINT e CREATE INDEX —
-- `scripts/migracoes-pendentes.mjs` a classifica "automatica" (provado no teste unitário e no
-- `test:migracoes`), e o pipeline a aplica sozinho depois do backup (Roteiro 27). Nenhuma mudança de servidor.
--
-- REGRA DA TRANSAÇÃO: `ALTER TYPE … ADD VALUE` roda dentro da transação do migrador do Drizzle (Postgres 12+
-- aceita), mas o valor novo só pode ser USADO depois do commit. Por isso todo check que cita `contratado`
-- compara COMO TEXTO (`"tipo"::text = 'contratado'`, molde da 0026) e nenhum comando desta migração (nem de uma
-- seguinte no mesmo lote, como o banco do e2e criado do zero) grava linha com esse valor. O `local_evento` é
-- tipo NOVO, criado aqui — esse pode ser usado na mesma transação (`"local" = 'cliente'`).
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). Se o app novo
-- subir sobre o banco sem a 0038: a semana e a folha Lançar da Agenda leem as colunas novas e mostram o erro de
-- carregar; `/api/health/eventos-ficha` responde 503. Gerada por `npm run db:generate -- --name
-- eventos-pela-ficha`, sem edição além deste cabeçalho. Desfazer: outra migração (tira as colunas — essa seria
-- destrutiva; o valor do enum não se tira sem recriar o tipo).

CREATE TYPE "public"."local_evento" AS ENUM('atelie', 'cliente');--> statement-breakpoint
ALTER TYPE "public"."tipo_evento" ADD VALUE 'contratado';--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "ficha_evento_id" uuid;--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "copia_da_ficha" jsonb;--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "tema" text;--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "cliente_id" uuid;--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "local" "local_evento";--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "endereco" text;--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "documento_id" uuid;--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_ficha_evento_id_fichas_evento_id_fk" FOREIGN KEY ("ficha_evento_id") REFERENCES "public"."fichas_evento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_documento_id_documentos_id_fk" FOREIGN KEY ("documento_id") REFERENCES "public"."documentos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "eventos_cliente_idx" ON "eventos" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "eventos_ficha_idx" ON "eventos" USING btree ("ficha_evento_id");--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_documento_uk" UNIQUE("documento_id");--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_ficha_e_copia_juntas" CHECK (("eventos"."ficha_evento_id" is null) = ("eventos"."copia_da_ficha" is null));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_ficha_so_em_avulsa_ou_contratado" CHECK ("eventos"."ficha_evento_id" is null or "eventos"."tipo"::text in ('avulsa', 'contratado'));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_tema_comprimento" CHECK ("eventos"."tema" is null or length(trim("eventos"."tema")) between 1 and 80);--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_tema_so_em_avulsa_ou_contratado" CHECK ("eventos"."tema" is null or "eventos"."tipo"::text in ('avulsa', 'contratado'));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_contratado_completo" CHECK ("eventos"."tipo"::text <> 'contratado' or ("eventos"."cliente_id" is not null and "eventos"."local" is not null and "eventos"."documento_id" is not null and "eventos"."titulo" is not null and not "eventos"."publico" and "eventos"."turma_id" is null and "eventos"."preco_centavos" is null));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_dados_do_contratado_so_nele" CHECK ("eventos"."tipo"::text = 'contratado' or ("eventos"."cliente_id" is null and "eventos"."local" is null and "eventos"."endereco" is null and "eventos"."documento_id" is null));--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_endereco_so_no_cliente" CHECK ("eventos"."endereco" is null or "eventos"."local" = 'cliente');--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_endereco_comprimento" CHECK ("eventos"."endereco" is null or length(trim("eventos"."endereco")) between 1 and 200);