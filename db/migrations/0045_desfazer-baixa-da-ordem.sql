-- Vem depois da 0044.
-- 26/12/2026 — "Desfazer uma baixa" de material de uma ordem de produção (quick 261226-dbx; pedido do Theo no chat).
-- Só troca o check `movimentacoes_estoque_origem_tipo_estorno` por um mais largo: a origem `manual` passa a aceitar
-- estorno quando ENTRA (a volta de uma saída manual). Toda linha que vale hoje continua valendo e nada é apagado —
-- `scripts/migracoes-pendentes.mjs` a classifica "automatica" (Roteiro 27).
-- Gerada por `npm run db:generate`; só este cabeçalho é à mão.

ALTER TABLE "movimentacoes_estoque" DROP CONSTRAINT "movimentacoes_estoque_origem_tipo_estorno";--> statement-breakpoint
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_origem_tipo_estorno" CHECK (("movimentacoes_estoque"."origem" = 'venda' and (("movimentacoes_estoque"."tipo" = 'saida' and "movimentacoes_estoque"."estorno_de_id" is null) or ("movimentacoes_estoque"."tipo" = 'entrada' and "movimentacoes_estoque"."estorno_de_id" is not null))) or ("movimentacoes_estoque"."origem" = 'compra' and (("movimentacoes_estoque"."tipo" = 'entrada' and "movimentacoes_estoque"."estorno_de_id" is null) or ("movimentacoes_estoque"."tipo" = 'saida' and "movimentacoes_estoque"."estorno_de_id" is not null))) or ("movimentacoes_estoque"."origem" = 'producao' and "movimentacoes_estoque"."tipo" = 'entrada' and "movimentacoes_estoque"."estorno_de_id" is null) or ("movimentacoes_estoque"."origem" = 'manual' and ("movimentacoes_estoque"."estorno_de_id" is null or "movimentacoes_estoque"."tipo" = 'entrada')));