-- Vem depois da 0036.
-- Quick 261211-fa2 (11/12/2026) — fichas de evento, entrega 1 de 4 (decisões do Theo no chat em 11/12/2026,
-- `.planning/ideias/eventos-fichas-e-portfolio.md`, D-01..D-08). O que faz, uma frase por item:
--   * cria os tipos `tipo_ficha_evento` (aula avulsa, oficina, aniversário, evento contratado),
--     `modelo_preco_ficha` (por pessoa, pacote) e `base_custo_ficha` (por evento, por pessoa);
--   * cria `fichas_evento`, o modelo de preço de um tipo de evento (vagas, preço por pessoa com mínimo
--     opcional OU pacote até N + por pessoa a mais — um check de coerência por modelo —, meio de pagamento
--     estimado reaproveitando `forma_pagamento`, `arquivada_em` nula = ativa);
--   * cria `ficha_evento_materiais` (material POR PESSOA, item do Estoque, durável dividido pelos usos; o
--     custo NÃO é gravado — vem ao vivo do custo médio do Estoque) e `ficha_evento_custos` (outros custos
--     por evento ou por pessoa), as duas com `on delete cascade` para a ficha;
--   * cria o gatilho `tocar_atualizado_em_fichas_evento` e repete, por legibilidade, o grant da `amassa_app`.
-- D-02: nada aqui escreve em Estoque nem no Financeiro. Nada é apagado: só CREATE TYPE, CREATE TABLE, ADD
-- CONSTRAINT (o `ON DELETE cascade` é de chave estrangeira, não de DROP), CREATE INDEX, o gatilho (recriação
-- condicional) e o grant — `scripts/migracoes-pendentes.mjs` a classifica "automatica" (provado no teste
-- unitário e no `test:migracoes`, `provarDetectorDePendentesEmBancoProprio`), e o pipeline a aplica sozinho
-- depois do backup (Roteiro 27). Nenhuma mudança de servidor.
--
-- Se o app novo subir sobre o banco sem a 0037: a aba Fichas da Agenda mostra o erro de carregar e
-- `/api/health/fichas-evento` responde 503. Gerada por `npx drizzle-kit generate --name fichas-de-evento`; à
-- mão, só este cabeçalho, o gatilho e o grant. Desfazer: outra migração (tira as tabelas — seria destrutiva).

CREATE TYPE "public"."base_custo_ficha" AS ENUM('evento', 'pessoa');--> statement-breakpoint
CREATE TYPE "public"."modelo_preco_ficha" AS ENUM('por_pessoa', 'pacote');--> statement-breakpoint
CREATE TYPE "public"."tipo_ficha_evento" AS ENUM('aula_avulsa', 'oficina', 'aniversario', 'evento_contratado');--> statement-breakpoint
CREATE TABLE "ficha_evento_custos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ficha_evento_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"valor_centavos" integer NOT NULL,
	"base" "base_custo_ficha" NOT NULL,
	"posicao" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ficha_evento_custos_descricao_comprimento" CHECK (length(trim("ficha_evento_custos"."descricao")) between 1 and 120),
	CONSTRAINT "ficha_evento_custos_valor_faixa" CHECK ("ficha_evento_custos"."valor_centavos" between 1 and 1000000000),
	CONSTRAINT "ficha_evento_custos_posicao_nao_negativa" CHECK ("ficha_evento_custos"."posicao" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ficha_evento_materiais" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ficha_evento_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"quantidade_milesimos" integer NOT NULL,
	"duravel" boolean DEFAULT false NOT NULL,
	"usos" integer,
	"posicao" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ficha_evento_materiais_item_uk" UNIQUE("ficha_evento_id","item_id"),
	CONSTRAINT "ficha_evento_materiais_quantidade_faixa" CHECK ("ficha_evento_materiais"."quantidade_milesimos" between 1 and 999999000),
	CONSTRAINT "ficha_evento_materiais_duravel_com_usos" CHECK ("ficha_evento_materiais"."duravel" = ("ficha_evento_materiais"."usos" is not null)),
	CONSTRAINT "ficha_evento_materiais_usos_faixa" CHECK ("ficha_evento_materiais"."usos" is null or "ficha_evento_materiais"."usos" between 2 and 100000),
	CONSTRAINT "ficha_evento_materiais_posicao_nao_negativa" CHECK ("ficha_evento_materiais"."posicao" >= 0)
);
--> statement-breakpoint
CREATE TABLE "fichas_evento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"tipo" "tipo_ficha_evento" NOT NULL,
	"vagas" integer NOT NULL,
	"observacao" text,
	"modelo_preco" "modelo_preco_ficha" NOT NULL,
	"preco_pessoa_centavos" integer,
	"minimo_pessoas" integer,
	"pacote_centavos" integer,
	"pacote_ate_pessoas" integer,
	"extra_pessoa_centavos" integer,
	"meio_estimado" "forma_pagamento" DEFAULT 'pix' NOT NULL,
	"arquivada_em" timestamp with time zone,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fichas_evento_nome_comprimento" CHECK (length(trim("fichas_evento"."nome")) between 1 and 120),
	CONSTRAINT "fichas_evento_vagas_faixa" CHECK ("fichas_evento"."vagas" between 1 and 999),
	CONSTRAINT "fichas_evento_observacao_comprimento" CHECK ("fichas_evento"."observacao" is null or length(trim("fichas_evento"."observacao")) between 1 and 500),
	CONSTRAINT "fichas_evento_dinheiro_faixa" CHECK (("fichas_evento"."preco_pessoa_centavos" is null or "fichas_evento"."preco_pessoa_centavos" between 0 and 1000000000)
        and ("fichas_evento"."pacote_centavos" is null or "fichas_evento"."pacote_centavos" between 0 and 1000000000)
        and ("fichas_evento"."extra_pessoa_centavos" is null or "fichas_evento"."extra_pessoa_centavos" between 0 and 1000000000)),
	CONSTRAINT "fichas_evento_pessoas_faixa" CHECK (("fichas_evento"."minimo_pessoas" is null or "fichas_evento"."minimo_pessoas" between 1 and 999)
        and ("fichas_evento"."pacote_ate_pessoas" is null or "fichas_evento"."pacote_ate_pessoas" between 1 and 999)),
	CONSTRAINT "fichas_evento_modelo_coerente" CHECK (("fichas_evento"."modelo_preco" = 'por_pessoa'
          and "fichas_evento"."preco_pessoa_centavos" is not null and "fichas_evento"."preco_pessoa_centavos" >= 1
          and "fichas_evento"."pacote_centavos" is null and "fichas_evento"."pacote_ate_pessoas" is null and "fichas_evento"."extra_pessoa_centavos" is null)
        or ("fichas_evento"."modelo_preco" = 'pacote'
          and "fichas_evento"."pacote_centavos" is not null and "fichas_evento"."pacote_centavos" >= 1
          and "fichas_evento"."pacote_ate_pessoas" is not null and "fichas_evento"."pacote_ate_pessoas" >= 1
          and "fichas_evento"."extra_pessoa_centavos" is not null and "fichas_evento"."extra_pessoa_centavos" >= 0
          and "fichas_evento"."preco_pessoa_centavos" is null and "fichas_evento"."minimo_pessoas" is null))
);
--> statement-breakpoint
ALTER TABLE "ficha_evento_custos" ADD CONSTRAINT "ficha_evento_custos_ficha_evento_id_fichas_evento_id_fk" FOREIGN KEY ("ficha_evento_id") REFERENCES "public"."fichas_evento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ficha_evento_materiais" ADD CONSTRAINT "ficha_evento_materiais_ficha_evento_id_fichas_evento_id_fk" FOREIGN KEY ("ficha_evento_id") REFERENCES "public"."fichas_evento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ficha_evento_materiais" ADD CONSTRAINT "ficha_evento_materiais_item_id_itens_catalogo_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."itens_catalogo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fichas_evento" ADD CONSTRAINT "fichas_evento_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ficha_evento_custos_ficha_idx" ON "ficha_evento_custos" USING btree ("ficha_evento_id","posicao");--> statement-breakpoint
CREATE INDEX "ficha_evento_materiais_ficha_idx" ON "ficha_evento_materiais" USING btree ("ficha_evento_id","posicao");--> statement-breakpoint
CREATE INDEX "ficha_evento_materiais_item_idx" ON "ficha_evento_materiais" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "fichas_evento_arquivada_idx" ON "fichas_evento" USING btree ("arquivada_em");
--> statement-breakpoint

-- (à mão) O gatilho `tocar_atualizado_em` da ficha, no molde da 0035. A função `tocar_atualizado_em()` já
-- existe desde a 0002. As linhas filhas não têm `atualizado_em`: o Salvar as substitui.
drop trigger if exists tocar_atualizado_em_fichas_evento on fichas_evento;
--> statement-breakpoint
create trigger tocar_atualizado_em_fichas_evento
  before update on fichas_evento
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint

-- (à mão) Apagar uma ficha apaga de verdade (com confirmação na tela; a cascata leva as linhas), e o Salvar
-- substitui as linhas filhas. A 0003 já concede select/insert/update/delete a `amassa_app` em toda tabela
-- nova; repetido aqui para a decisão ficar legível.
grant select, insert, update, delete on fichas_evento, ficha_evento_materiais, ficha_evento_custos to amassa_app;
