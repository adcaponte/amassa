-- Vem depois da 0039.
-- Quick 261213-2vu (13/12/2026) — o PORTFÓLIO em quatro galerias (Oficinas, Aulas, Pinturas, Peças), no
-- desenho do Theo de 13/12/2026 que substituiu o portfólio por etapas da ideia de 11/12
-- (`.planning/ideias/eventos-fichas-e-portfolio.md`). O que faz, uma frase por item:
--   * cria o enum `tipo_album_portfolio` (oficina, aula, pinturas, pecas);
--   * cria `portfolio_albuns`, o ÁLBUM: tipo, título, data e evento da Agenda (só na oficina; um evento tem no
--     máximo um álbum, `on delete set null`), turma (só na aula; uma turma tem no máximo um álbum), "Mostrar no
--     site" (`no_site`, nasce FALSE — nada vai ao site por acidente) e a capa escolhida (`on delete set null`);
--     Pinturas e Peças têm um álbum cada (índice único parcial), criado pela APLICAÇÃO na primeira vez que se
--     abre — nenhuma linha semeada aqui (a limpeza geral esvazia a tabela e a semente sumiria);
--   * cria `portfolio_fotos`, as fotos de cada álbum: o arquivo (uuid.jpg), tamanho, medidas, legenda, a data
--     em que a foto foi tirada (nunca antes de 2020) e quem enviou;
--   * cria os gatilhos `tocar_atualizado_em_*` das duas e repete, por legibilidade, o grant da `amassa_app`
--     (a 0003 já o dá a toda tabela nova) — foto e álbum de oficina se removem de verdade (com confirmação).
-- Nada é apagado: só CREATE TYPE, CREATE TABLE, ADD CONSTRAINT, CREATE INDEX, os gatilhos (recriação
-- condicional) e o grant — `scripts/migracoes-pendentes.mjs` a classifica "automatica" (provado no teste
-- unitário e no `test:migracoes`, `provarDetectorDePendentesEmBancoProprio`), e o pipeline a aplica sozinho
-- depois do backup (Roteiro 27). Os ARQUIVOS das fotos moram em `<pasta das fotos>/portfolio/` — dentro do
-- bind mount `/opt/amassa/dados/fotos-orcamentos`, que o `backup.sh` já copia inteiro (recursivo): nenhuma
-- mudança de servidor.
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). Se o app
-- novo subir sobre o banco sem a 0040: "Portfólio" na gestão mostra o erro de carregar, as páginas de
-- `/previa/portfolio` mostram o estado de erro e `/api/health/portfolio` responde 503. Gerada por
-- `npm run db:generate -- --name portfolio`; à mão, só este cabeçalho, os gatilhos e o grant. Desfazer: outra
-- migração (tira as tabelas — seria destrutiva).

CREATE TYPE "public"."tipo_album_portfolio" AS ENUM('oficina', 'aula', 'pinturas', 'pecas');--> statement-breakpoint
CREATE TABLE "portfolio_albuns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" "tipo_album_portfolio" NOT NULL,
	"titulo" text NOT NULL,
	"data" date,
	"evento_id" uuid,
	"turma_id" uuid,
	"no_site" boolean DEFAULT false NOT NULL,
	"capa_foto_id" uuid,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portfolio_albuns_turma_uk" UNIQUE("turma_id"),
	CONSTRAINT "portfolio_albuns_evento_uk" UNIQUE("evento_id"),
	CONSTRAINT "portfolio_albuns_titulo_comprimento" CHECK (length(trim("portfolio_albuns"."titulo")) between 1 and 120),
	CONSTRAINT "portfolio_albuns_turma_so_na_aula" CHECK (("portfolio_albuns"."tipo" = 'aula') = ("portfolio_albuns"."turma_id" is not null)),
	CONSTRAINT "portfolio_albuns_evento_so_na_oficina" CHECK ("portfolio_albuns"."evento_id" is null or "portfolio_albuns"."tipo" = 'oficina'),
	CONSTRAINT "portfolio_albuns_data_so_na_oficina" CHECK ("portfolio_albuns"."data" is null or "portfolio_albuns"."tipo" = 'oficina')
);
--> statement-breakpoint
CREATE TABLE "portfolio_fotos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"album_id" uuid NOT NULL,
	"arquivo" text NOT NULL,
	"bytes" integer NOT NULL,
	"largura_px" integer,
	"altura_px" integer,
	"legenda" text,
	"data_da_foto" date NOT NULL,
	"anexado_por" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portfolio_fotos_arquivo_uk" UNIQUE("arquivo"),
	CONSTRAINT "portfolio_fotos_arquivo_formato" CHECK ("portfolio_fotos"."arquivo" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'),
	CONSTRAINT "portfolio_fotos_legenda_comprimento" CHECK ("portfolio_fotos"."legenda" is null or length(trim("portfolio_fotos"."legenda")) between 1 and 300),
	CONSTRAINT "portfolio_fotos_data_minima" CHECK ("portfolio_fotos"."data_da_foto" >= '2020-01-01'),
	CONSTRAINT "portfolio_fotos_bytes_no_intervalo" CHECK ("portfolio_fotos"."bytes" between 0 and 1000000000),
	CONSTRAINT "portfolio_fotos_largura_positiva" CHECK ("portfolio_fotos"."largura_px" is null or "portfolio_fotos"."largura_px" > 0),
	CONSTRAINT "portfolio_fotos_altura_positiva" CHECK ("portfolio_fotos"."altura_px" is null or "portfolio_fotos"."altura_px" > 0)
);
--> statement-breakpoint
ALTER TABLE "portfolio_albuns" ADD CONSTRAINT "portfolio_albuns_evento_id_eventos_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."eventos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_albuns" ADD CONSTRAINT "portfolio_albuns_turma_id_turmas_id_fk" FOREIGN KEY ("turma_id") REFERENCES "public"."turmas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_albuns" ADD CONSTRAINT "portfolio_albuns_capa_foto_id_portfolio_fotos_id_fk" FOREIGN KEY ("capa_foto_id") REFERENCES "public"."portfolio_fotos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_albuns" ADD CONSTRAINT "portfolio_albuns_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_fotos" ADD CONSTRAINT "portfolio_fotos_album_id_portfolio_albuns_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."portfolio_albuns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_fotos" ADD CONSTRAINT "portfolio_fotos_anexado_por_usuarios_id_fk" FOREIGN KEY ("anexado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "portfolio_albuns_galeria_fixa_uk" ON "portfolio_albuns" USING btree ("tipo") WHERE "portfolio_albuns"."tipo" in ('pinturas', 'pecas');--> statement-breakpoint
CREATE INDEX "portfolio_albuns_tipo_no_site_idx" ON "portfolio_albuns" USING btree ("tipo","no_site");--> statement-breakpoint
CREATE INDEX "portfolio_fotos_album_idx" ON "portfolio_fotos" USING btree ("album_id","data_da_foto","criado_em");--> statement-breakpoint

-- (à mão) Os gatilhos `tocar_atualizado_em` das tabelas novas, no molde da 0035. A função
-- `tocar_atualizado_em()` já existe desde a 0002.
drop trigger if exists tocar_atualizado_em_portfolio_albuns on portfolio_albuns;
--> statement-breakpoint
create trigger tocar_atualizado_em_portfolio_albuns
  before update on portfolio_albuns
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint
drop trigger if exists tocar_atualizado_em_portfolio_fotos on portfolio_fotos;
--> statement-breakpoint
create trigger tocar_atualizado_em_portfolio_fotos
  before update on portfolio_fotos
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint

-- (à mão) Remover uma foto ou um álbum de oficina apaga a linha (com confirmação na tela). A 0003 já concede
-- select/insert/update/delete a `amassa_app` em toda tabela nova; repetido aqui para a decisão ficar legível.
grant select, insert, update, delete on portfolio_albuns, portfolio_fotos to amassa_app;
