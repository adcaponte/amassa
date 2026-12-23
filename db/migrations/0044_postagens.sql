-- Vem depois da 0043.
-- Quick 261223-2bh (23/12/2026) — as POSTAGENS (`/gestao/postagens`): o calendário do Instagram da casa, só para
-- planejar (nada é publicado daqui; briefing em `Claude outputs/postagens/BRIEFING.md` §4). O que faz:
--   * cria os enums `formato_postagem` e `situacao_postagem`. São CREATE TYPE, e não ADD VALUE: podem ser usados na
--     mesma transação em que nascem (o Drizzle aplica todas as pendentes numa só);
--   * cria `assuntos_postagem` (chave única, nome, cor `#RRGGBB`, ordem) e semeia os sete assuntos, com
--     `on conflict (chave) do nothing`;
--   * cria `postagens`: título (1–120), formato, dia (nulo = Ideias), hora (só com dia), assunto, legenda (até 5000 —
--     o limite de 2.200 do Instagram é só um aviso na tela, porque o texto é rascunho), quem faz, situação, link
--     `http(s)://` e o evento da Agenda que o post divulga (`on delete set null`: apagar o evento não apaga o post);
--   * cria os índices, o gatilho `tocar_atualizado_em_postagens` e repete, por legibilidade, o grant da `amassa_app`.
-- Nada é apagado: `scripts/migracoes-pendentes.mjs` a classifica "automatica" (teste unitário e `test:migracoes`), e o
-- pipeline a aplica sozinho depois do backup (Roteiro 27). Produção começa SEM posts, só com os sete assuntos.
-- Na limpeza geral, `assuntos_postagem` fica e `postagens` sai (a mesma classe de `lembretes`).
--
-- Se o app novo subir sobre o banco sem a 0044: Postagens mostra o erro de carregar e `/api/health/postagens`
-- responde 503; nada mais lê estas tabelas. Gerada por `npm run db:generate -- --name postagens`; à mão, só este
-- cabeçalho, a semente, o gatilho e o grant. Desfazer: outra migração (tira as tabelas — seria destrutiva).

CREATE TYPE "public"."formato_postagem" AS ENUM('foto', 'carrossel', 'reels', 'story', 'repost');--> statement-breakpoint
CREATE TYPE "public"."situacao_postagem" AS ENUM('planejado', 'pronto', 'postado');--> statement-breakpoint
CREATE TABLE "assuntos_postagem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chave" text NOT NULL,
	"nome" text NOT NULL,
	"cor" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "assuntos_postagem_chave_uk" UNIQUE("chave"),
	CONSTRAINT "assuntos_postagem_nome_comprimento" CHECK (char_length(btrim("assuntos_postagem"."nome")) between 1 and 40),
	CONSTRAINT "assuntos_postagem_cor_formato" CHECK ("assuntos_postagem"."cor" ~ '^#[0-9A-Fa-f]{6}$')
);
--> statement-breakpoint
CREATE TABLE "postagens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"formato" "formato_postagem" NOT NULL,
	"data" date,
	"hora" time,
	"assunto_id" uuid NOT NULL,
	"legenda" text DEFAULT '' NOT NULL,
	"responsavel_id" uuid NOT NULL,
	"situacao" "situacao_postagem" DEFAULT 'planejado' NOT NULL,
	"link" text,
	"evento_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "postagens_titulo_comprimento" CHECK (char_length(btrim("postagens"."titulo")) between 1 and 120),
	CONSTRAINT "postagens_hora_so_com_data" CHECK ("postagens"."hora" is null or "postagens"."data" is not null),
	CONSTRAINT "postagens_legenda_teto" CHECK (char_length("postagens"."legenda") <= 5000),
	CONSTRAINT "postagens_link_http" CHECK ("postagens"."link" is null or ("postagens"."link" ~ '^https?://' and char_length("postagens"."link") <= 2048))
);
--> statement-breakpoint
ALTER TABLE "postagens" ADD CONSTRAINT "postagens_assunto_id_assuntos_postagem_id_fk" FOREIGN KEY ("assunto_id") REFERENCES "public"."assuntos_postagem"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postagens" ADD CONSTRAINT "postagens_responsavel_id_usuarios_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postagens" ADD CONSTRAINT "postagens_evento_id_eventos_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."eventos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "postagens_data_idx" ON "postagens" USING btree ("data");--> statement-breakpoint
CREATE INDEX "postagens_evento_idx" ON "postagens" USING btree ("evento_id");
--> statement-breakpoint

-- (à mão) Os sete assuntos do protótipo, com as cores dele. A chave é o que o código usa (`aquarela` e `aulas` na
-- divulgação de um evento); o nome e a cor podem mudar depois sem mexer no código.
insert into assuntos_postagem (chave, nome, cor, ordem) values
  ('ceramica',   'Cerâmica',          '#894025', 1),
  ('cafe',       'Café',              '#6B4A2E', 2),
  ('aulas',      'Aulas e oficinas',  '#5B7553', 3),
  ('aquarela',   'Aquarela',          '#3F6E8C', 4),
  ('bastidores', 'Bastidores',        '#B07A2A', 5),
  ('loja',       'Loja e encomendas', '#7A4E6B', 6),
  ('outros',     'Outros',            '#66707A', 7)
on conflict (chave) do nothing;
--> statement-breakpoint

-- (à mão) O gatilho `tocar_atualizado_em` da tabela nova, no molde da 0041. A função já existe desde a 0002.
drop trigger if exists tocar_atualizado_em_postagens on postagens;
--> statement-breakpoint
create trigger tocar_atualizado_em_postagens
  before update on postagens
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint

-- (à mão) Apagar um post apaga a linha (com confirmação e "Desfazer" na tela). A 0003 já concede as quatro a
-- `amassa_app` em toda tabela nova; repetido aqui para a decisão ficar legível.
grant select, insert, update, delete on assuntos_postagem, postagens to amassa_app;
