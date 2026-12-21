-- Vem depois da 0042.
-- 21/12/2026 — o "Por que a gente indica" das indicações passa de 140 para 300 caracteres (pedido do Theo no chat).
-- Só troca o check `indicacoes_nota_comprimento` por um mais largo: nenhum texto que vale hoje passa a ser
-- recusado e nada é apagado — `scripts/migracoes-pendentes.mjs` a classifica "automatica" (Roteiro 27).
-- Gerada por `npm run db:generate`; só este cabeçalho é à mão.

ALTER TABLE "indicacoes" DROP CONSTRAINT "indicacoes_nota_comprimento";--> statement-breakpoint
ALTER TABLE "indicacoes" ADD CONSTRAINT "indicacoes_nota_comprimento" CHECK ("indicacoes"."nota" is null or char_length(btrim("indicacoes"."nota")) between 1 and 300);