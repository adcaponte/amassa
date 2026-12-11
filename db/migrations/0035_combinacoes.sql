-- Vem depois da 0034.
-- Quick 261211-1tx (11/12/2026) — esmaltação, entrega 3 de 3 (desenho combinado com o Theo no chat em
-- 11/12/2026, `.planning/ideias/esmaltacao-e-catalogo.md`). O que faz, uma frase por item:
--   * cria `combinacoes`, a FICHA de uma combinação argila + esmalte (itens do Estoque; par único), com a
--     foto de capa escolhida (anulável, `on delete set null`) e a observação geral; nasce vazia — a ficha
--     só é criada pela aplicação quando a primeira foto do par é salva;
--   * cria `combinacao_fotos`, as fotos de cada combinação tiradas de uma linha do plano de uma ordem
--     (`ordem_peca_linha_id` anulável, `on delete set null`: remover a linha no "Planejar" não apaga a
--     foto), com o arquivo (uuid.jpg), tamanho, medidas, observação e quem anexou;
--   * cria os gatilhos `tocar_atualizado_em_*` das duas e repete, por legibilidade, o grant da `amassa_app`
--     (a 0003 já o dá a toda tabela nova) — foto se remove de verdade (com confirmação na tela).
-- Nada é apagado: só CREATE TABLE, ADD CONSTRAINT, CREATE INDEX, os gatilhos (recriação condicional) e o
-- grant — `scripts/migracoes-pendentes.mjs` a classifica "automatica" (provado no teste unitário e no
-- `test:migracoes`, `provarDetectorDePendentesEmBancoProprio`), e o pipeline a aplica sozinho depois do
-- backup (Roteiro 27). Os ARQUIVOS das fotos moram em `<pasta das fotos>/combinacoes/` — dentro do bind
-- mount `/opt/amassa/dados/fotos-orcamentos`, que o `backup.sh` já copia inteiro (recursivo): nenhuma
-- mudança de servidor.
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). Se o app
-- novo subir sobre o banco sem a 0035: a página da ordem e "Combinações" mostram o erro de carregar;
-- `/api/health/combinacoes` responde 503. Gerada por `npx drizzle-kit generate --name combinacoes`; à mão,
-- só este cabeçalho, os gatilhos e o grant. Desfazer: outra migração (tira as tabelas — seria destrutiva).

CREATE TABLE "combinacao_fotos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"combinacao_id" uuid NOT NULL,
	"ordem_id" uuid NOT NULL,
	"ordem_peca_linha_id" uuid,
	"descricao_peca" text NOT NULL,
	"arquivo" text NOT NULL,
	"bytes" integer NOT NULL,
	"largura_px" integer,
	"altura_px" integer,
	"observacao" text,
	"anexado_por" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "combinacao_fotos_arquivo_uk" UNIQUE("arquivo"),
	CONSTRAINT "combinacao_fotos_arquivo_formato" CHECK ("combinacao_fotos"."arquivo" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'),
	CONSTRAINT "combinacao_fotos_descricao_comprimento" CHECK (length(trim("combinacao_fotos"."descricao_peca")) between 1 and 160),
	CONSTRAINT "combinacao_fotos_observacao_comprimento" CHECK ("combinacao_fotos"."observacao" is null or length(trim("combinacao_fotos"."observacao")) between 1 and 500),
	CONSTRAINT "combinacao_fotos_bytes_no_intervalo" CHECK ("combinacao_fotos"."bytes" between 0 and 1000000000),
	CONSTRAINT "combinacao_fotos_largura_positiva" CHECK ("combinacao_fotos"."largura_px" is null or "combinacao_fotos"."largura_px" > 0),
	CONSTRAINT "combinacao_fotos_altura_positiva" CHECK ("combinacao_fotos"."altura_px" is null or "combinacao_fotos"."altura_px" > 0)
);
--> statement-breakpoint
CREATE TABLE "combinacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"argila_item_id" uuid NOT NULL,
	"esmalte_item_id" uuid NOT NULL,
	"capa_foto_id" uuid,
	"observacoes" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "combinacoes_par_uk" UNIQUE("argila_item_id","esmalte_item_id"),
	CONSTRAINT "combinacoes_observacoes_comprimento" CHECK ("combinacoes"."observacoes" is null or length(trim("combinacoes"."observacoes")) between 1 and 2000)
);
--> statement-breakpoint
ALTER TABLE "combinacao_fotos" ADD CONSTRAINT "combinacao_fotos_combinacao_id_combinacoes_id_fk" FOREIGN KEY ("combinacao_id") REFERENCES "public"."combinacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combinacao_fotos" ADD CONSTRAINT "combinacao_fotos_ordem_id_ordens_producao_id_fk" FOREIGN KEY ("ordem_id") REFERENCES "public"."ordens_producao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combinacao_fotos" ADD CONSTRAINT "combinacao_fotos_ordem_peca_linha_id_ordem_peca_linhas_id_fk" FOREIGN KEY ("ordem_peca_linha_id") REFERENCES "public"."ordem_peca_linhas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combinacao_fotos" ADD CONSTRAINT "combinacao_fotos_anexado_por_usuarios_id_fk" FOREIGN KEY ("anexado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combinacoes" ADD CONSTRAINT "combinacoes_argila_item_id_itens_catalogo_id_fk" FOREIGN KEY ("argila_item_id") REFERENCES "public"."itens_catalogo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combinacoes" ADD CONSTRAINT "combinacoes_esmalte_item_id_itens_catalogo_id_fk" FOREIGN KEY ("esmalte_item_id") REFERENCES "public"."itens_catalogo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "combinacoes" ADD CONSTRAINT "combinacoes_capa_foto_id_combinacao_fotos_id_fk" FOREIGN KEY ("capa_foto_id") REFERENCES "public"."combinacao_fotos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "combinacao_fotos_combinacao_idx" ON "combinacao_fotos" USING btree ("combinacao_id","criado_em");--> statement-breakpoint
CREATE INDEX "combinacao_fotos_linha_idx" ON "combinacao_fotos" USING btree ("ordem_peca_linha_id");--> statement-breakpoint
CREATE INDEX "combinacao_fotos_ordem_idx" ON "combinacao_fotos" USING btree ("ordem_id");--> statement-breakpoint
CREATE INDEX "combinacoes_esmalte_idx" ON "combinacoes" USING btree ("esmalte_item_id");--> statement-breakpoint

-- (à mão) Os gatilhos `tocar_atualizado_em` das tabelas novas, no molde da 0034. A função
-- `tocar_atualizado_em()` já existe desde a 0002.
drop trigger if exists tocar_atualizado_em_combinacoes on combinacoes;
--> statement-breakpoint
create trigger tocar_atualizado_em_combinacoes
  before update on combinacoes
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint
drop trigger if exists tocar_atualizado_em_combinacao_fotos on combinacao_fotos;
--> statement-breakpoint
create trigger tocar_atualizado_em_combinacao_fotos
  before update on combinacao_fotos
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint

-- (à mão) Remover uma foto apaga a linha (com confirmação na tela). A 0003 já concede
-- select/insert/update/delete a `amassa_app` em toda tabela nova; repetido aqui para a decisão ficar legível.
grant select, insert, update, delete on combinacoes, combinacao_fotos to amassa_app;
