-- Vem depois da 0032.
-- Quick 261211-0fm (11/12/2026) — esmaltação, entrega 1 (desenho combinado com o Theo no chat em
-- 10–11/12/2026, `.planning/ideias/esmaltacao-e-catalogo.md`). O que faz, uma frase por item:
--   * acrescenta `comeca_no_biscoito` ao `caminho_ordem` — a peça comprada já em biscoito, que só passa
--     pela esmaltação, pela queima de esmalte e pela entrega;
--   * acrescenta a `itens_catalogo` a coluna anulável `codigo` (o código curto da casa, opcional: MA,
--     LO, BE, B07, R40...), com o `unique` e o `check` de formato (1 a 6 maiúsculas ou dígitos — o
--     servidor grava aparado e em maiúsculas).
-- EDITADA ANTES DE PUBLICAR (quick 261211-cj7, 11/12/2026): a primeira versão criava também o tipo
-- `tipo_material` (argila, esmalte, reagente, insumo) e a coluna `itens_catalogo.tipo_material`. O Theo
-- (chat, 11/12/2026) trocou o "Tipo" por CATEGORIAS de compra — "Argila", "Esmalte" e "Insumo" (0036) — e
-- os dois saíram daqui. A 0033 nunca chegou à produção (`origin/main` = 743bb39, produção na 0032), então
-- nenhum banco de verdade tem o tipo; os snapshots 0033–0035 foram acertados junto.
-- Nada é apagado: só ADD VALUE, ADD COLUMN e ADD CONSTRAINT — `scripts/migracoes-pendentes.mjs`
-- a classifica "automatica" (provado no `test:migracoes`, `provarDetectorDePendentesEmBancoProprio`), e o
-- pipeline a aplica sozinho depois do backup (Roteiro 27).
--
-- `ALTER TYPE … ADD VALUE` roda dentro da transação do migrador do Drizzle (Postgres 12+ aceita); o valor
-- novo só pode ser USADO depois do commit — por isso nenhum comando desta migração (nem de uma seguinte no
-- mesmo lote) grava `comeca_no_biscoito`.
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). Se o app
-- novo subir sobre o banco sem a 0033: o Estoque e a Produção leem `codigo` e mostram o
-- erro de carregar; `/api/health/esmaltacao` responde 503. Gerada por `npm run db:generate -- --name
-- esmaltacao`, sem edição além deste cabeçalho (e da retirada do tipo, acima). Desfazer: outra migração
-- (tira a coluna — essa seria destrutiva; o valor do enum não se tira sem recriar o tipo).

ALTER TYPE "public"."caminho_ordem" ADD VALUE 'comeca_no_biscoito';--> statement-breakpoint
ALTER TABLE "itens_catalogo" ADD COLUMN "codigo" text;--> statement-breakpoint
ALTER TABLE "itens_catalogo" ADD CONSTRAINT "itens_catalogo_codigo_uk" UNIQUE("codigo");--> statement-breakpoint
ALTER TABLE "itens_catalogo" ADD CONSTRAINT "itens_catalogo_codigo_formato" CHECK ("itens_catalogo"."codigo" is null or "itens_catalogo"."codigo" ~ '^[A-Z0-9]{1,6}$');