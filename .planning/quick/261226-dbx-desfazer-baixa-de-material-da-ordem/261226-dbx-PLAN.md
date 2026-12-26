---
quick_id: 261226-dbx
status: in-progress
date: 2026-12-26
---

# Desfazer a baixa de material de uma ordem

**Pedido (Theo, chat, 26/12/2026):** lançou 110 kg em vez de 110 g no T00 de uma ordem e não achou como corrigir. OK para
construir e publicar com a migração: "pode. e ja pode subir".

1. **Banco (0045):** `movimentacoes_estoque_origem_tipo_estorno` passa a aceitar `manual` com `estorno_de_id` quando é ENTRADA.
   Só alarga; nada apaga. O estorno NÃO leva `encomenda_id` (os checks o prendem à saída): a ligação é a original.
2. **Regra:** `pedidoDeEstornoDaBaixa` espelha a original (`pedidosDoEstorno`), com a nota congelada. Baixa desfeita sai de
   "Material usado", da conferência da "Baixa total" e do "{N}" do cancelar. "Gastou em 90 dias" e "Para onde foi" já excluem
   estornada e estorno (`contaComoConsumo`).
3. **Ação `desfazerBaixaDaOrdem`:** `exigirUsuario()`, Zod, trava da ordem (aguardando ou ativa), a baixa é DESTA ordem e ainda
   não foi desfeita, `gravarMovimentacoes`.
4. **Tela:** botão "Desfazer uma baixa" (só com baixa e ordem em aberto) → folha com a lista → confirmação. A lista não volta
   para o bloco (Theo, 11/12/2026: o total basta).
5. **Aviso:** baixa maior que o saldo pede confirmação, com a dica de gramas quando o material é contado em kg.
6. **Provas:** unitários, `testar-migracoes`, e2e em `producao-material.spec.ts`; `verificar`; push e conferência de fora.
