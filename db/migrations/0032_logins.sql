-- NÃO APLICAR sem o Roteiro 26 (docs/operacao/26-migracao-logins.md) — backup antes.
-- APLICADA À MÃO, pelo dono, depois de backup — nunca pelo pipeline (migração aplicada à mão, por
-- alguém que está olhando).
-- Vem depois da 0031.
-- Quick 261209-fxm (09/12/2026) — a seção "Informações e logins" do Início. O que faz, uma frase por
-- item:
--   * cria `logins_avulsos` (os logins de sites que não são fornecedores: nome, site, login — SEM
--     senha, de propósito), com os checks de comprimento, o "site ou login" e as chaves para
--     `usuarios`; nasce vazia;
--   * renomeia `fornecedores.email` para `fornecedores.login` — os valores ficam, agora como login
--     (o campo é texto livre: "cnpj", "email", o usuário);
--   * renomeia o check `fornecedores_email_comprimento` para `fornecedores_login_comprimento` (o
--     Postgres já reescreve a expressão do check para a coluna nova — nada é revalidado, nada é
--     perdido);
--   * cria o gatilho `tocar_atualizado_em_logins_avulsos` e dá a `amassa_app` o `delete` em
--     `logins_avulsos` (login avulso se apaga de verdade — fim do arquivo).
-- Nada é apagado.
--
-- A janela entre o `implantar` e este `db:migrate` (o código novo sobre o banco sem a 0032): a ficha
-- de um fornecedor mostra o erro de carregar (`obterFornecedor` lê `login`); cadastrar e editar
-- fornecedor respondem "Não deu para salvar. Nada foi gravado" (o insert e o update listam `login`);
-- no Início, a seção "Informações e logins" mostra os dados da empresa e, no lugar dos logins, o erro
-- com "Tentar de novo"; `/api/health/logins` responde 503. Nada é gravado errado: toda escrita que
-- toca `login` falha inteira. A lista de fornecedores, desativar/reativar, os anexos e o campo
-- Fornecedor da Despesa leem colunas explícitas sem o antigo e-mail e continuam funcionando.
--
-- Gerada em dois passos de `npm run db:generate` (`--name logins`, só acréscimos; `--name
-- logins-passo-b`, só remoções, juntado a este arquivo e apagado) porque o drizzle-kit pergunta num
-- terminal interativo se a coluna é renomeada, e completada à mão: o rename da coluna e do check (no
-- lugar do ADD COLUMN/ADD CONSTRAINT do primeiro passo), o gatilho e o grant. Desfazer: outra
-- migração (renomeia de volta e tira `logins_avulsos`) — também aplicada à mão, depois de backup.

CREATE TABLE "logins_avulsos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"site" text,
	"login" text,
	"criado_por" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" uuid NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "logins_avulsos_nome_comprimento" CHECK (length(trim("logins_avulsos"."nome")) between 1 and 120),
	CONSTRAINT "logins_avulsos_site_comprimento" CHECK ("logins_avulsos"."site" is null or length(trim("logins_avulsos"."site")) between 1 and 300),
	CONSTRAINT "logins_avulsos_login_comprimento" CHECK ("logins_avulsos"."login" is null or length(trim("logins_avulsos"."login")) between 1 and 160),
	CONSTRAINT "logins_avulsos_site_ou_login" CHECK ("logins_avulsos"."site" is not null or "logins_avulsos"."login" is not null)
);
--> statement-breakpoint
ALTER TABLE "logins_avulsos" ADD CONSTRAINT "logins_avulsos_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logins_avulsos" ADD CONSTRAINT "logins_avulsos_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint

-- (à mão) O antigo "E-mail" do fornecedor vira "Login", com o dado junto. RENAME, nunca drop + add:
-- os valores que existem em produção continuam, agora como login.
ALTER TABLE "fornecedores" RENAME COLUMN "email" TO "login";--> statement-breakpoint
ALTER TABLE "fornecedores" RENAME CONSTRAINT "fornecedores_email_comprimento" TO "fornecedores_login_comprimento";
--> statement-breakpoint

-- (à mão) O gatilho `tocar_atualizado_em` de `logins_avulsos`, no molde da 0029. A função
-- `tocar_atualizado_em()` já existe desde a 0002. Recriação condicional (`drop trigger if exists`
-- antes de `create trigger`): reaplicar este bloco num banco parcialmente migrado não explode.
drop trigger if exists tocar_atualizado_em_logins_avulsos on logins_avulsos;
--> statement-breakpoint
create trigger tocar_atualizado_em_logins_avulsos
  before update on logins_avulsos
  for each row execute function tocar_atualizado_em();
--> statement-breakpoint

-- (à mão) Login avulso se apaga de verdade (decisão do Theo, 09/12/2026), como os lembretes: é uma
-- anotação da casa, não registro de dinheiro, estoque nem cadastro. A 0003 já concede
-- select/insert/update/delete a `amassa_app` em toda tabela nova (default privileges); o grant abaixo
-- repete isso de propósito, para a decisão ficar legível aqui. Não acrescente uma retirada do
-- privilégio de apagar: o `test:migracoes` (`conferirLoginsAvulsos`) e o e2e provam que apagar funciona.
grant select, insert, update, delete on logins_avulsos to amassa_app;
