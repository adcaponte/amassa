-- Vem depois da 0040.
-- Quick 261215-0og (15/12/2026) — as INDICAÇÕES do site (`/indicacoes`): os links que a casa recomenda (afiliados
-- e fornecedores), cadastrados em `/gestao/indicacoes` (`Claude outputs/indicacoes/BRIEFING.md` §7). O que faz,
-- uma frase por item:
--   * cria `indicacoes`: título (1–70), "por que a gente indica" (1–140 ou nulo), link `https://` (até 2048),
--     tipo em TEXTO (1–30; a lista do formulário é derivada, D-01 — sem tabela de tipos), cupom em maiúsculas
--     (`^[A-Z0-9_-]{1,24}$` ou nulo), o arquivo da foto (uuid.jpg, único, ou nulo), afiliado e fixada (nascem
--     FALSE), "Mostrar no site" (`mostrar_no_site`, nasce TRUE — o que se cadastra é para ir ao ar, §5) e a
--     ordem global da lista;
--   * cria `indicacao_cliques`: a soma dos cliques por (indicação, dia) — chave composta, `dia` por
--     `hoje_brasilia()` (0002), total de 1 a 10.000 — e NADA de quem clicou (sem cookie, IP ou navegador, D-05);
--     `on delete cascade` na indicação: remover leva o histórico (a confirmação da tela diz isso);
--   * cria os gatilhos `tocar_atualizado_em_indicacoes` e repete, por legibilidade, o grant da `amassa_app`.
-- Nada é apagado: só CREATE TABLE, ADD CONSTRAINT (o `on delete cascade` é de CHAVE ESTRANGEIRA, não um
-- DROP … CASCADE), CREATE INDEX, o gatilho (recriação condicional) e o grant — `scripts/migracoes-pendentes.mjs`
-- a classifica "automatica" (provado no teste unitário e no `test:migracoes`), e o pipeline a aplica sozinho
-- depois do backup (Roteiro 27). Nenhuma linha é semeada: produção começa VAZIA (§10.7 — o Theo cadastra as
-- reais na gestão). Os ARQUIVOS das fotos moram em `<pasta das fotos>/indicacoes/` — dentro do bind mount
-- `/opt/amassa/dados/fotos-orcamentos`, que o `backup.sh` e o `restaurar.sh` já copiam inteiro (recursivo):
-- nenhuma mudança de servidor. As duas tabelas FICAM na limpeza geral (configuração da casa, como
-- `logins_avulsos`).
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). Se o app novo
-- subir sobre o banco sem a 0041: "Indicações" na gestão mostra o erro de carregar, `/indicacoes` mantém a
-- última versão boa (ISR) ou mostra o erro, o contador de cliques responde 503 (o link da loja abre do mesmo
-- jeito) e `/api/health/indicacoes` responde 503. Gerada por `npm run db:generate -- --name indicacoes`; à mão,
-- só este cabeçalho, o gatilho e o grant. Desfazer: outra migração (tira as tabelas — seria destrutiva).

CREATE TABLE "indicacao_cliques" (
	"indicacao_id" uuid NOT NULL,
	"dia" date DEFAULT hoje_brasilia() NOT NULL,
	"total" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "indicacao_cliques_pk" PRIMARY KEY("indicacao_id","dia"),
	CONSTRAINT "indicacao_cliques_total_faixa" CHECK ("indicacao_cliques"."total" between 1 and 10000)
);
--> statement-breakpoint
CREATE TABLE "indicacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"nota" text,
	"url" text NOT NULL,
	"tipo" text NOT NULL,
	"cupom" text,
	"foto_caminho" text,
	"afiliado" boolean DEFAULT false NOT NULL,
	"fixada" boolean DEFAULT false NOT NULL,
	"mostrar_no_site" boolean DEFAULT true NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "indicacoes_foto_caminho_uk" UNIQUE("foto_caminho"),
	CONSTRAINT "indicacoes_titulo_comprimento" CHECK (char_length(btrim("indicacoes"."titulo")) between 1 and 70),
	CONSTRAINT "indicacoes_nota_comprimento" CHECK ("indicacoes"."nota" is null or char_length(btrim("indicacoes"."nota")) between 1 and 140),
	CONSTRAINT "indicacoes_url_https" CHECK ("indicacoes"."url" like 'https://%' and char_length("indicacoes"."url") <= 2048),
	CONSTRAINT "indicacoes_tipo_comprimento" CHECK (char_length(btrim("indicacoes"."tipo")) between 1 and 30),
	CONSTRAINT "indicacoes_cupom_formato" CHECK ("indicacoes"."cupom" is null or "indicacoes"."cupom" ~ '^[A-Z0-9_-]{1,24}$'),
	CONSTRAINT "indicacoes_foto_formato" CHECK ("indicacoes"."foto_caminho" is null or "indicacoes"."foto_caminho" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$')
);
--> statement-breakpoint
ALTER TABLE "indicacao_cliques" ADD CONSTRAINT "indicacao_cliques_indicacao_id_indicacoes_id_fk" FOREIGN KEY ("indicacao_id") REFERENCES "public"."indicacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "indicacoes_site_ordem_idx" ON "indicacoes" USING btree ("mostrar_no_site","ordem");
--> statement-breakpoint

-- (à mão) O gatilho `tocar_atualizado_em` da tabela nova, no molde da 0040. A função `tocar_atualizado_em()`
-- já existe desde a 0002. `indicacao_cliques` não tem `atualizado_em` (só soma).
drop trigger if exists tocar_atualizado_em_indicacoes on indicacoes;
--> statement-breakpoint
create trigger tocar_atualizado_em_indicacoes
  before update on indicacoes
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint

-- (à mão) Remover uma indicação apaga a linha (com confirmação na tela) e o cascade leva os cliques; o contador
-- público soma por `insert … on conflict do update`. A 0003 já concede select/insert/update/delete a
-- `amassa_app` em toda tabela nova; repetido aqui para a decisão ficar legível.
grant select, insert, update, delete on indicacoes, indicacao_cliques to amassa_app;
