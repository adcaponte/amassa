-- Vem depois da 0041.
-- Quick 261221-mri (21/12/2026) — a foto OPCIONAL de um material, para a aba "Esmaltes" do Estoque
-- (`/gestao/estoque?aba=esmaltes`; `Claude outputs/esmaltes/BRIEFING.md` §4). O que faz, uma frase por item:
--   * acrescenta a `itens_catalogo` a coluna anulável `foto_arquivo` (o NOME do arquivo, gerado pelo servidor:
--     uuid + ".jpg"); nulo = material sem foto, como todos os de hoje;
--   * a única `itens_catalogo_foto_arquivo_uk` (um arquivo é de um material só; vários nulos convivem) e o check
--     `itens_catalogo_foto_arquivo_formato` (nada de caminho, travessia ou outra extensão).
-- Por que COLUNA e não uma tabela `item_fotos`: é uma foto só, sem legenda, data nem autor. A coluna evita um
-- join em toda leitura de saldo e não muda `TABELAS_ESPERADAS` nem as 58 tabelas da limpeza geral.
-- Nada é apagado: só ADD COLUMN e ADD CONSTRAINT — `scripts/migracoes-pendentes.mjs` a classifica "automatica"
-- (provado no teste unitário e no `test:migracoes`), e o pipeline a aplica sozinho depois do backup (Roteiro 27).
-- Os BYTES moram em `<pasta das fotos>/esmaltes/` — dentro do bind mount `/opt/amassa/dados/fotos-orcamentos`,
-- que o `backup.sh` e o `restaurar.sh` já copiam inteiro (recursivo): nenhuma mudança de servidor. Na limpeza
-- geral, os materiais saem pelo SQL e os arquivos pelo passo B17 do Roteiro 24 — os dois juntos.
--
-- A janela entre o `implantar` e a migração não existe no pipeline (migra antes de subir o app). O app antigo
-- ignora a coluna. Se o app novo subir sobre o banco sem a 0042: o Estoque mostra o erro de carregar e
-- `/api/health/esmaltes` responde 503. Gerada por `npm run db:generate -- --name foto-do-material`, sem edição
-- além deste cabeçalho. Desfazer: outra migração (tira a coluna — seria destrutiva).

ALTER TABLE "itens_catalogo" ADD COLUMN "foto_arquivo" text;--> statement-breakpoint
ALTER TABLE "itens_catalogo" ADD CONSTRAINT "itens_catalogo_foto_arquivo_uk" UNIQUE("foto_arquivo");--> statement-breakpoint
ALTER TABLE "itens_catalogo" ADD CONSTRAINT "itens_catalogo_foto_arquivo_formato" CHECK ("itens_catalogo"."foto_arquivo" is null or "itens_catalogo"."foto_arquivo" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$');