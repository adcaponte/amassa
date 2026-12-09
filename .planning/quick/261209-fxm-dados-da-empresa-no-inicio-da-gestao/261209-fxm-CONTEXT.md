# Quick Task 261209-fxm: Seção "Informações e logins" no Início - Context

**Gathered:** 2026-12-09
**Status:** Ready for planning

<domain>
## Task Boundary

Pedido do Theo no chat, 09/12/2026 (em duas mensagens; a segunda substitui a primeira):

1. Primeira versão (JÁ COMMITADA no `main` local, `d14e081`, NÃO publicada): `MARCA.empresa` em
   `conteudo/marca.ts` + `components/amassa/inicio/dados-da-empresa.tsx` no canto de cima do Início
   (`app/gestao/(app)/page.tsx`) + um caso em `tests/e2e/inicio.spec.ts`.
2. Segunda versão (esta tarefa) — o Theo "pensou diferente":
   - **Sai** o bloco do canto de cima. **Entra** uma seção nova no Início, **abaixo de "Anotações e
     lembretes"**, chamada **"Informações e logins"**.
   - Nela, à esquerda (ou em cima, no celular): os dados da empresa (de `MARCA`: nome em frase, razão
     social, CNPJ, IE, e-mail, endereço, CEP e cidade), **um botão de copiar por linha** (copia só o
     valor daquela linha) e **um botão "copiar tudo"** (todas as linhas, uma por linha, como texto).
   - Ao lado (ou abaixo, no celular): **cartões de login** — um por site. Duas origens:
     a) **Fornecedores** do cadastro (Cadastros › Fornecedores) que têm **Site** ou **Login**
        preenchido: o cartão mostra nome do fornecedor, Site (link que abre em nova aba) e Login, puxados
        direto do cadastro (sem cópia dos dados). Editar continua sendo no cadastro do fornecedor.
     b) **Logins avulsos** (sites que não são fornecedores): botão **"Add login"** (rótulo em português:
        "Adicionar login") abre um formulário com **só três campos: Nome, Site, Login**. Dá para editar e
        remover (remoção pede confirmação e diz o que se perde — regra da casa).
     Cada cartão tem botão de copiar no Site e no Login.
   - **Nada de senha** na plataforma: o Login é só um lembrete do que se digita ("cnpj", "email" ou o
     próprio usuário). A senha é uma que a casa sabe de cor. Não criar campo de senha em lugar nenhum.

3. **Mudança no cadastro do fornecedor** (formulário "Editar fornecedor" e onde mais o fornecedor
   aparece): o campo **"E-mail" passa a ser "Login"** e **troca de lugar com "Site"** — a ordem fica
   **Site, depois Login** (Site onde hoje está o E-mail, Login onde hoje está o Site; "só pra ficar
   organizadinho"). Login é texto livre (ex.: `cnpj`, `email`, um usuário) — sai a validação de formato
   de e-mail; mantém o limite de comprimento. Placeholder novo coerente (ex.: "cnpj, email ou usuário").
   Os valores que já existem no campo e-mail em produção **continuam** (viram o login).

</domain>

<decisions>
## Implementation Decisions

### Banco (há migração — a primeira desde a 0031)
- Tabela nova para os logins avulsos (nome sugerido `logins_avulsos`, colunas em português: `id`,
  `nome`, `site`, `login`, `criado_em`/`atualizado_em`, autoria `criado_por` se o padrão das tabelas da
  casa tiver; checks de comprimento como os de `fornecedores`). Site e Login opcionais? — Nome
  obrigatório; Site e Login opcionais mas pelo menos um dos dois (mesma lógica dos cartões de fornecedor).
- `fornecedores.email`: **renomear a coluna para `login`** (ALTER TABLE ... RENAME COLUMN, dados
  preservados) e trocar o check `fornecedores_email_comprimento` por `fornecedores_login_comprimento`.
  ANTES, o planner confere com grep se `fornecedores.email` é usado em outro lugar (cotações, PDF,
  e-mail de pedido, importação, testes, `scripts/`, a limpeza `db/limpeza/limpeza-geral.sql` e
  `scripts/provar-limpeza-geral.mjs`); se algum uso depender de ser e-mail de verdade, PARAR e relatar
  em vez de renomear.
- Migração nova em `drizzle/` (próximo número depois da `0031_polimento.sql`), gerada como as outras.
  Atualizar `TABELAS_ESPERADAS` de `scripts/testar-migracoes.mjs` e a classificação de tabelas da
  limpeza geral (`db/limpeza/limpeza-geral.sql` tem guarda que exige classificar toda tabela — a tabela
  nova é de dado operacional: decidir se é apagada pela limpeza; recomendação: é configuração da casa,
  fica) — e o que mais a guarda exigir.
- `/api/health/backup` faz select de colunas de migração; avaliar se a rota de saúde deve passar a
  provar a migração nova (padrão da casa: sim, um select da coluna nova, para o 503 denunciar migração
  não aplicada). Seguir o padrão das migrações anteriores.
- **Migração é aplicada à mão pelo Theo, depois de backup** (regra da casa): escrever o roteiro em
  `docs/operacao/` (próximo número, 26) no formato dos anteriores (ex.: Roteiro 24/25: o que deve ver,
  caminho de volta). Ordem segura: o app novo lê a coluna `login`, então a migração precisa estar
  aplicada ANTES do deploy — ver como os roteiros de migração anteriores (ex.: 0031) ordenaram
  migração × push e seguir o mesmo.

### Server Actions
- Toda ação nova começa por `exigirUsuario()`; entrada validada com Zod no servidor (`verificar-acoes`
  confere). Remoção com confirmação na UI. Mensagens de erro humanas.
- Site: aceitar com ou sem `https://`; normalizar para link clicável no cartão (seguir o que o cadastro
  de fornecedor já faz com o site, se fizer).

### UI
- Seção "Informações e logins" com os três estados da casa (vazio, carregando com esqueleto em
  `Suspense` próprio como os outros blocos do Início, erro com tentar de novo) — ver
  `components/amassa/inicio/bloco-*.tsx` e `bloco-esqueleto.tsx`. Ocupa as duas colunas da grade a
  partir de 768px, como Anotações.
- Botões de copiar: só ícone com `aria-label` ("Copiar CNPJ", "Copiar login da X"...), alvo ≥ 44 px,
  retorno visível de "copiado" (toast/sonner se a casa já usa, senão troca do ícone por instantes).
  `navigator.clipboard.writeText`; se falhar, mensagem humana.
- Os dados da empresa continuam vindo de `MARCA` (guarda `marca-fonte-unica`: nome nunca escrito à mão
  fora de `conteudo/marca.ts`). Remover o bloco do canto de cima e o `DadosDaEmpresa` antigo (ou
  reaproveitá-lo dentro da seção nova).
- Campo de formulário ≥ 16px; navegação por teclado; 320 px sem rolagem lateral.

### Testes e verificação
- Unit: esquema Zod dos logins avulsos e do fornecedor (login texto livre); guarda de migração.
- E2E: substituir o caso do canto de cima em `tests/e2e/inicio.spec.ts` por casos da seção nova (dados
  da empresa com botões de copiar; um fornecedor com site/login aparece como cartão; adicionar, editar
  e remover login avulso com confirmação); ajustar as specs de fornecedores que esperam "E-mail".
  **Uma** invocação de e2e com `--grep` nas specs tocadas (Início, fornecedores, e o que mais mexer).
  `npm run verificar` exit 0 (inclui `test:migracoes`). Registrar no SUMMARY os comandos rodados.
- Docker está aberto nesta máquina (09/12). Node via fnm:
  `eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null`.
  `.env.local` não pode ser lido. Se `tsc` der TS2307 em `.next/types`, apagar `.next/types`.

### Fora
- **Sem push** (o Theo disse "não publica nada"). Sem tocar no servidor. Sem senha em lugar nenhum.

### Claude's Discretion
- Layout interno da seção, nomes de componentes/arquivos, se o "copiar tudo" inclui a linha do nome.
</decisions>

<canonical_refs>
- `.claude/CLAUDE.md`
- `app/gestao/(app)/page.tsx`, `components/amassa/inicio/`, `conteudo/marca.ts`
- `db/schema.ts` (`fornecedores`, ~linha 2172), `drizzle/`, `scripts/testar-migracoes.mjs`,
  `db/limpeza/limpeza-geral.sql`, `docs/operacao/` (roteiros de migração anteriores)
</canonical_refs>
