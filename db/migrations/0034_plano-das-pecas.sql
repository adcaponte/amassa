-- Vem depois da 0033.
-- Quick 261211-0zn (11/12/2026) — esmaltação, entrega 2 (desenho combinado com o Theo no chat em
-- 11/12/2026, `.planning/ideias/esmaltacao-e-catalogo.md`). O que faz, uma frase por item:
--   * cria `ordem_peca_linhas`, o PLANO de uma peça da ordem: a peça dividida em linhas, cada uma com a
--     quantidade, a argila e o esmalte (itens do Estoque, anuláveis) e se vai pintada — com os checks de
--     faixa, as chaves estrangeiras e o índice por peça; nasce vazia (peça sem linha = sem plano);
--   * cria o gatilho `tocar_atualizado_em_ordem_peca_linhas` e repete, por legibilidade, o grant da
--     `amassa_app` (a 0003 já o dá a toda tabela nova) — linha do plano se apaga de verdade.
-- Nada é apagado: só CREATE TABLE, ADD CONSTRAINT, CREATE INDEX, o gatilho (recriação condicional) e o
-- grant — `scripts/migracoes-pendentes.mjs` a classifica "automatica" (provado no teste unitário e no
-- `test:migracoes`, `provarDetectorDePendentesEmBancoProprio`), e o pipeline a aplica sozinho depois do
-- backup (Roteiro 27).
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). Se o app
-- novo subir sobre o banco sem a 0034: a página da ordem e o "Planejar" mostram o erro de carregar;
-- `/api/health/plano` responde 503. Gerada por `npx drizzle-kit generate --name plano-das-pecas`; à mão,
-- só este cabeçalho, o gatilho e o grant. Desfazer: outra migração (tira a tabela — essa seria destrutiva).

CREATE TABLE "ordem_peca_linhas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ordem_peca_id" uuid NOT NULL,
	"posicao" integer NOT NULL,
	"quantidade" integer NOT NULL,
	"argila_item_id" uuid,
	"esmalte_item_id" uuid,
	"pintada" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ordem_peca_linhas_posicao_nao_negativa" CHECK ("ordem_peca_linhas"."posicao" >= 0),
	CONSTRAINT "ordem_peca_linhas_quantidade_faixa" CHECK ("ordem_peca_linhas"."quantidade" between 1 and 200000)
);
--> statement-breakpoint
ALTER TABLE "ordem_peca_linhas" ADD CONSTRAINT "ordem_peca_linhas_ordem_peca_id_ordem_pecas_id_fk" FOREIGN KEY ("ordem_peca_id") REFERENCES "public"."ordem_pecas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordem_peca_linhas" ADD CONSTRAINT "ordem_peca_linhas_argila_item_id_itens_catalogo_id_fk" FOREIGN KEY ("argila_item_id") REFERENCES "public"."itens_catalogo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordem_peca_linhas" ADD CONSTRAINT "ordem_peca_linhas_esmalte_item_id_itens_catalogo_id_fk" FOREIGN KEY ("esmalte_item_id") REFERENCES "public"."itens_catalogo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ordem_peca_linhas_peca_idx" ON "ordem_peca_linhas" USING btree ("ordem_peca_id","posicao");
--> statement-breakpoint

-- (à mão) O gatilho `tocar_atualizado_em` da tabela nova, no molde da 0032. A função
-- `tocar_atualizado_em()` já existe desde a 0002.
drop trigger if exists tocar_atualizado_em_ordem_peca_linhas on ordem_peca_linhas;
--> statement-breakpoint
create trigger tocar_atualizado_em_ordem_peca_linhas
  before update on ordem_peca_linhas
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint

-- (à mão) Remover uma linha do plano apaga a linha (com confirmação na tela). A 0003 já concede
-- select/insert/update/delete a `amassa_app` em toda tabela nova; repetido aqui para a decisão ficar legível.
grant select, insert, update, delete on ordem_peca_linhas to amassa_app;
