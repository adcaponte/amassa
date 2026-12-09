<!-- GSD:project-start source:PROJECT.md -->

## Project

**AMULETO — Plataforma de Gestão do Ateliê** (codinome técnico: **amassa**)

**Nome do negócio desde 30/10/2026: AMULETO ARTE CAFÉ** (*até 23/11/2026 esta linha escrevia o nome com
"E" entre ARTE e CAFÉ; o Theo fixou sem o "e" no chat em 23/11/2026, que é como a logo escreve — quick
261123-w5l; em frase corrida, `MARCA.nomeEmFrase`*) (curto: AMULETO; domínio novo
`amuleto.art.br`; Instagram `@amuletoartecafe`; e-mail `amuletoartecafe@gmail.com`). Todo texto visível lê de
`conteudo/marca.ts` — nunca escreva o nome solto. **"amassa" é o codinome técnico do sistema:** papéis do
banco, `/opt/amassa`, imagens, repositório, `components/amassa/`, chaves e rotas continuam com "amassa" e
**não se renomeiam** (briefing `Claude outputs/amuleto/BRIEFING.md` §1). O domínio em uso é
`amuleto.art.br` desde 30/10/2026 (Roteiro 25; run `41140115505` conferiu `/api/health` nele); `amassacerrado.com.br`
redireciona para ele (302 na primeira semana, 301 depois — Parte I). *Até 30/10/2026, ~23h UTC, esta frase dizia
que o domínio em uso continuava `amassacerrado.com.br` até a virada.* *Até 30/10/2026 este
título dizia "AMASSA — Plataforma de Gestão do Ateliê", e o parágrafo abaixo descreve o negócio pelo nome antigo.*

Plataforma web interna, privada e responsiva, para os gestores da **AMASSA CERRADO** (hoje AMULETO) — espaço de
cerâmica artesanal de alta temperatura em **Pirenópolis**, com loja física e café, inauguração em
dezembro de 2026 — administrarem a operação do dia a dia em um único lugar, substituindo planilhas
e controles espalhados. Módulos: Encomendas, Contador de Queima, Abertura do Espaço (temporário),
Comparador de Compras, Estoque, Agenda de Aulas e um módulo Financeiro com precificação (que
substitui a antiga Calculadora de Orçamento).

**Não confundir os dois negócios.** A **AMASSA** de **Goiânia** (amassaceramica.com.br, com loja
Shopify) é de outras sócias e está **fora do escopo** — sem redirecionamento, sem dado compartilhado.
O domínio deste projeto era **amassacerrado.com.br** até 30/10/2026 (hoje `amuleto.art.br`, acima). A raiz é o **site público institucional** da
AMASSA CERRADO e a plataforma responde em **`/gestao`**, sem link a partir do site — mudança feita
na Fase 04.6 e no ar desde 28/09/2026 (conferido de fora em 29/09: `/` devolve 200 com o site,
`/gestao` devolve 307 para `/gestao/login`). *Até 28/09 esta frase dizia "mudança ainda não feita".*
*Até 23/11/2026 a primeira frase deste parágrafo dizia "O domínio deste projeto é amassacerrado.com.br".*

**Site em construção (23/11/2026, quick 261123-w5l):** no `main` local a raiz passou a ser uma tela em
construção (logo, aviso, WhatsApp, Instagram, Privacidade) e o site completo foi guardado em `/previa`
(noindex, fora do sitemap, `Disallow` no robots, sem link). **No ar desde 24/11/2026** (push `81a0bff..9e1dce0`, run `45316959058` verde; `curl` da raiz traz "está em construção" e não traz o site completo; `/previa` com `noindex`). *Até 24/11/2026 dizia:* NÃO publicado — até o push do Theo,
produção continua com o site completo na raiz (evidência em 23/11/2026, depois de `git fetch`:
`origin/main` = `81a0bff`, o último run do pipeline é o `41140115505` de 30/10, e `git log origin/main..main`
lista os commits da quick mais o `c44ef77`, só de documentos, de 30/10). Temporário: por volta de 10/12/2026 o Theo publica o site completo
de novo na raiz; como voltar está no comentário do topo de `app/page.tsx` e no README.

As regras de negócio dos documentos originais (`amassa-plataforma/00-BRIEFING.md`) vieram do
material da AMASSA de Goiânia. Pirenópolis pode operar diferente: confirme com o dono antes de
planejar um módulo que dependa delas.

**Core Value:** **Substituir os controles espalhados do ateliê por um sistema que funciona de pé, no ateliê, com a
mão suja, num celular** — se registrar uma queima em dois toques, marcar presença de uma turma ou
dar baixa em material não for confortável no celular, o sistema não é usado e nada mais importa.

### Constraints

- **Custo**: custo recorrente adicional **próximo de zero**. Tudo roda no VPS Contabo já contratado.
  A única despesa nova é o Auto Backup da Contabo (~€2/mês). Nenhuma outra assinatura, nenhum
  "gratuito até certo volume" que um dia vira cobrança. Isso eliminou o Supabase — o plano gratuito
  não faz backup nenhum, e o que faz custa US$ 25/mês.

- **Idioma**: **português do Brasil** em toda a interface, mensagens de erro e nomes de tabela e
  coluna. Código (variáveis, funções, tipos) em inglês, seguindo a convenção da linguagem.

- **Tech stack**: Next.js 16 (App Router, TypeScript estrito), React 19, Tailwind CSS v4,
  shadcn/ui, Recharts, PostgreSQL em Docker, Drizzle ORM, Auth.js v5 (Credentials + argon2id),
  Server Actions + Zod, TanStack Query só onde há interação otimista, date-fns, react-hook-form,
  lucide-react, Vitest, Playwright. Caddy como proxy reverso com HTTPS automático.

- **Segurança**: repositório **público**. Nenhum segredo em nenhum commit, nunca. Nenhum dado real
  de aluna ou cliente em nenhum arquivo. Secret scanning e push protection habilitados.

- **Autorização**: **toda Server Action começa por `exigirUsuario()`** na primeira linha. É a única
  porta do sistema — não há RLS por trás para salvar um esquecimento. Verificável em revisão.

- **Validação**: toda entrada do usuário validada com **Zod no servidor**. Validação no cliente é
  conveniência, não segurança.

- **Regras de negócio**: ficam em **módulos puros e testados** (`lib/encomendas/cronograma.ts`,
  `lib/agenda/semana.ts`, `lib/queimas/contador.ts`, `lib/estoque/saldo.ts`), nunca dentro de
  componente React. Não importam React nem o cliente do banco.

- **Fuso**: `America/Sao_Paulo` fixo. `TZ` **só no serviço app**, nunca no Postgres. Datas civis são
  `date`, momentos no tempo são `timestamptz`.

- **Acessibilidade**: alvos de toque de no mínimo 44 px, contraste AA, navegação por teclado nos
  formulários, `aria-label` em botões só com ícone. Campo de formulário nunca menor que 16px (senão
  o iOS dá zoom sozinho ao focar).

- **Estados**: estados vazios, de carregamento e de erro em **toda** tela. Tela em branco enquanto
  carrega é defeito, não detalhe.

- **Mensagens**: erro em linguagem humana, dizendo o que fazer. "Erro 500" não é mensagem.
- **Exclusão**: nada de exclusão silenciosa. Toda remoção pede confirmação e diz o que será perdido.
- **Migrações**: aplicadas **pelo pipeline**, no job `implantar` do `entrega.yml`, **antes de implantar o
  app** e **depois de um backup do banco** feito na hora (`backup.sh --agora`, 30 dias em
  `/opt/amassa/backups/antes-de-migrar` e o Drive do diário); depois, as rotas de saúde conferem a
  estrutura. Migração pendente que **apaga** dado (DROP TABLE/COLUMN, TRUNCATE, DELETE, troca de tipo…)
  **para o pipeline** antes do backup, da migração e do app, e só segue com o **"sim" do Theo no chat**,
  pelo `workflow_dispatch` com `aplicar_destrutiva=sim` e o nome exato do arquivo. Quem decide o que apaga
  é `scripts/migracoes-pendentes.mjs` (testado; na dúvida, destrutiva). Desligar: variável
  `MIGRAR_NO_PIPELINE=false`. Roteiro 27 (`docs/operacao/27-migracao-no-pipeline.md`). (Regra do Theo,
  09/12/2026, no chat: "Boa. pode ser" — quick 261209-hwm.) *Até 09/12/2026 dizia: aplicadas à mão,
  depois de um backup, por alguém que está olhando. Nunca pelo pipeline automático.*

- **Perda de dados aceita**: até **24 horas** entre o último dump e uma falha. Avaliado e aceito
  conscientemente. Correção barata se um dia incomodar: dump de hora em hora, custo zero.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:STACK.md -->

## Technology Stack

Technology stack not yet documented. Will populate after codebase mapping or first phase.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

- **Documento de estado desatualizado é defeito, e corrigi-lo é parte da entrega.** Regra do dono,
  27/09/2026, depois de um `.planning/` velho afirmar que a Fase 04.5 aguardava migrações que ele
  já tinha aplicado — e de eu repetir isso a ele como se fosse o presente. Ao terminar qualquer
  coisa, atualize também o que descreve o estado: `.planning/STATE.md`, `ROADMAP.md`,
  `PROXIMA-SESSAO.md` e, fora do git, `ESTADO-ATUAL.md`, `Claude outputs/RETOMAR-AQUI.md` e
  `Claude outputs/FILA-DO-CODE.md` (esta pede ✅ com data ao fim de cada item).

  Duas regras tornam a correção segura. **Corrija afirmação de estado atual; preserve narrativa
  histórica** — "o plano 01 entregou X, ainda não aplicado" continua certo como registro do plano
  01; "a fase aguarda o dono" é presente e corrige-se; linha histórica que possa ser lida como
  presente ganha a data ao lado, nunca a borracha. E **toda afirmação nova carrega a evidência**,
  não só o fato: não escreva "as migrações foram aplicadas", escreva como se sabe disso.

  Antes de afirmar qualquer coisa sobre produção, **meça**: `git log origin/main..main` (o que não
  foi publicado), `gh run list` (o pipeline rodou), e uma rota de saúde real — `/api/health/backup`
  prova migração aplicada porque faz `select` de uma coluna que a migração cria e devolve 503 se
  ela não existir.

- **`npm run verificar` antes de dar um plano por concluído.** Roda `lint`, `tsc --noEmit`,
  `verificar-acoes`, os testes unitários e **`test:migracoes`**. Esse último é o que escapou na
  Fase 3: ele não faz parte de `npm test` nem de `npm run test:e2e`, só do CI, e a lista
  `TABELAS_ESPERADAS` de `scripts/testar-migracoes.mjs` ficou desatualizada por oito planos até
  o pipeline barrar o deploy. **Toda fase que mexe em `db/schema.ts` atualiza essa constante.**

- **Teste não pode afirmar condição global do banco sem isolamento.** Um teste que exige "nenhuma
  encomenda existe" disputa esse estado com qualquer outro teste que crie dado, e sob
  `fullyParallel` ele passa isolado e falha na suíte. Isso não é instabilidade — é premissa
  falsa. Use a cadeia de `dependencies` do `playwright.config.ts` (`vazio-* → desktop/celular`),
  nunca `--grep` como muleta.

- **Artefatos do servidor que não vêm do pipeline envelhecem em silêncio.** `compose.yml` e a
  imagem `:ferramentas` são ressincronizados pelo job `implantar`. O `.env` **não** — ele é do
  dono, tem segredos, e é editado à mão no servidor.

- **`npm run test:e2e` custa ~53 segundos antes do primeiro teste rodar** — 15s de Postgres
  efêmero e **38s de `next build`**, medidos. Esse imposto é fixo: vale igual para a suíte
  inteira e para um `--grep` que pega um teste só. Regra:

  - **No máximo uma invocação por tarefa**, sempre com `--grep` no que aquela tarefa mexeu.
  - **Nunca `npm run build` como passo separado** — a execução do e2e já constrói.
  - **A varredura completa sem `--grep` roda uma vez por fase**, no último plano.
  - Se um `--grep` falhar e você precisar da suíte inteira para diagnosticar, **rode** — a regra
    é sobre o padrão, não uma proibição. Registre no SUMMARY quais comandos rodou de fato.

  `lint`, `tsc --noEmit`, `verificar-acoes` e `npm test` são rápidos: rode à vontade.

  Motivo: na Fase 3 o plano 03-07 invocou o e2e **13 vezes**, o 03-06 sete e o 03-04 seis —
  cerca de 30 minutos só de build e Postgres repetidos, numa fase que levou 7 horas.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
