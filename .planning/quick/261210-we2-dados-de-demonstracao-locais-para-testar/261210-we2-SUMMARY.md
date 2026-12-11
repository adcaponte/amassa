---
quick: 261210-we2
subsystem: ferramentas de desenvolvimento (dados de demonstração locais)
tags: [demo, seed, dev, producao, local-only]
status: complete
requires: [banco dev migrado (docker-postgres-1, 127.0.0.1:5433)]
provides: [npm run semear-demo, .claude/launch.json gestao-dev, conta demo@amuleto.local no banco local]
affects: [banco de desenvolvimento local apenas]
tech-stack:
  added: []
  patterns: [linha do tempo ordenada por data para numeração e custo médio, guarda de host antes de conectar]
key-files:
  created:
    - scripts/semear-demo.ts
    - scripts/demo/banco-local.ts
    - tests/unit/demo-banco-local.test.ts
    - .claude/launch.json
  modified:
    - package.json
decisions:
  - "--limpar reusa db/limpeza/limpeza-geral.sql (a mesma do Roteiro 24) na mesma transação; sem --limpar o script recusa banco com dado de uso"
  - "launch.json chama npm pela PowerShell com perfil: nesta máquina o node só existe pelo fnm carregado no perfil (npm cru não está no PATH)"
  - "Anexos de fornecedor não semeados: a linha exigiria o arquivo no disco e o download daria 404"
metrics:
  duration: ~25min
  completed: 2026-12-10
actuals:
  tokens: 21000
  tasks: 5
  commits: 3
---

# Quick 261210-we2: Dados de demonstração locais para testar — Summary

Semeador `npm run semear-demo` que enche o Postgres de desenvolvimento com um ateliê de cerâmica + café
de Pirenópolis "funcionando" — 30 ordens de produção em todos os status, tipos, caminhos e etapas, ~3
meses de caixa, estoque com custo médio, queimas, agenda, fornecedores e lembretes — tudo inventado,
relativo a hoje em Brasília, com guarda que recusa qualquer banco que não seja local.

**Só local.** Nada foi publicado, nada tocou o servidor nem o GitHub (sem push). `git log origin/main..main`
inclui os 3 commits desta quick.

## Como usar

```bash
# banco dev de pé e migrado (já estava em 10/12/2026):
docker compose --env-file .env.local -f docker/compose.yml -f docker/compose.dev.yml up -d postgres
npm run db:migrate

npm run semear-demo -- --limpar   # apaga os dados de uso (limpeza geral) e semeia de novo
npm run dev                        # ou a configuração "gestao-dev" do .claude/launch.json
# entrar em http://localhost:3000/gestao com demo@amuleto.local (a senha está em SENHA_DEMO no script e é impressa no fim)
```

- Sem `--limpar`, em banco que já tem dado de uso, recusa (sai 1) e diz para usar `--limpar`.
- Com `DATABASE_URL` que não seja `localhost`/`127.0.0.1`/`::1`, recusa antes de conectar (sai 1).
- Uma transação só: se qualquer coisa falha, nada muda.
- As datas andam com o calendário: rodar outro dia refaz tudo em volta do novo hoje.
- Contas do banco local que não sejam a demo ficam intactas; a demo é criada ou tem a senha redefinida
  com `gerarHash`. Usuários, categorias, parâmetros, Abertura e Comparador ficam (a limpeza os guarda).

## O que foi semeado (contado no banco depois da 2ª execução com `--limpar`, 10/12/2026)

| Módulo | Contagem |
|---|---|
| Produção — ordens | 30 (3 aguardando o sinal, 18 ativas, 7 concluídas, 2 canceladas; 15 encomenda / 15 casa; 4 no caminho "termina no biscoito") |
| Produção — entrega prometida vencida (abertas) | 3 |
| Produção — peças | 39 linhas, 879 unidades (13 tipos de peça, 9 esmaltes/cores, personalizações, "a mais", perdas) |
| Produção — etapas | 83 feitas de 172; todas as seis colunas do quadro ocupadas |
| Fichas de precificação | 13 de linha (uma por peça do catálogo) + 13 exclusivas (das encomendas vindas de orçamento) |
| Orçamentos | 16 (aprovado com venda e ordem, enviado, rascunho, recusado) |
| Fornos / queimas / contagens / vendas de queima externa | 3 / 94 / 16 / 11; 1 manutenção (o raku perto do limite de 40) |
| Catálogo (sem os itens do sistema) | 39 (13 peças, 9 do café, 3 de revenda, 14 materiais) |
| Estoque — movimentações | 414 (compras, baixas de aula/café/ateliê, material da ordem, entradas da Produção, vendas) |
| Estoque — abaixo do mínimo | 3 (esmalte celadon, cone pirométrico, leite) |
| Fornecedores | 7 (site + texto de login como "cnpj da casa"/"email da casa" — nenhuma senha) |
| Logins avulsos | 5 (sites `exemplo`, sem senha) |
| Agenda | 24 clientes, 3 turmas, 18 vínculos de aluna, 52 eventos (turmas, 3 oficinas, Natal fechado, 1 data cancelada), 278 inscrições, 197 presenças, 51 mensalidades (41 pagas), 4 usos livres |
| Caixa | 325 vendas, 68 despesas, 6 contas fixas, 9 parcelas a receber e 9 a pagar em aberto; ~R$ 17 mil vendidos nos últimos 30 dias |
| Lembretes | 8 abertos, 2 feitos; anotações da casa preenchidas |

Os números variam um pouco de dia para dia (o balcão sorteia peças com o saldo do momento).

## Comandos rodados

- `npm run db:migrate` (banco dev já estava migrado; nenhuma migração nova)
- `npm run semear-demo` (banco vazio de uso → semeou), `npm run semear-demo` de novo (recusou, sai 1),
  `DATABASE_URL=postgres://...@amuleto.art.br... npx tsx scripts/semear-demo.ts` (recusou, sai 1, sem conectar),
  `npm run semear-demo -- --limpar` duas vezes seguidas (mesmas contagens; ORC volta a 001)
- `npx tsc --noEmit` (0), `npm run lint` (0), `npm run verificar-acoes` (128 ações, 0 violações),
  `npm test` (155 arquivos, 3481 testes), `npm run test:migracoes` (todas as afirmações passaram)
- Sem e2e (nenhuma tela mudou). `npm run dev` NÃO foi iniciado aqui — o `.env.local` tem `AUTH_SECRET`,
  `DATABASE_URL` e `NEXT_PUBLIC_SITE_URL` (conferido pela presença das variáveis, sem ler o arquivo), e a
  porta 3000 estava livre (`docker ps` sem `amassa_app_e2e`; `netstat` sem nada na 3000).

## Deviations from Plan

1. **[Rule 3 - Bloqueio] launch.json pela PowerShell, não `npm` cru.** Nesta máquina o node só existe pelo
   fnm carregado no perfil da PowerShell (`where npm` não acha nada; `C:\Program Files\nodejs` não existe).
   `powershell.exe -NoLogo -Command "npm run dev"` carrega o perfil e acha o npm, sem caminho pessoal no
   arquivo versionado. Commit `eae9e55`.
2. **Revenda reposta pelo fornecedor no balcão.** Na primeira execução avental e kit de pincéis zeraram e
   saíram das vendas; o balcão passou a repor pelo `garantirSaldo` (mesma regra dos materiais).
3. **Gap aceito: anexos de fornecedor não semeados** — a linha exige o arquivo no disco (`/api` serviria 404).

## Known Stubs

Nenhum no código do sistema. A demonstração é dado, não tela.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: credencial-de-teste | scripts/semear-demo.ts | Senha de teste local em constante (pedido explícito do brief). Só vale no banco local: a guarda `ehBancoLocal` recusa qualquer host que não seja localhost/127.0.0.1/::1 antes de conectar (teste em `tests/unit/demo-banco-local.test.ts`). |

## Commits

- `a64eb90` feat(quick-261210-we2): guarda de banco local para o semeador de demonstração
- `1cf5b37` feat(quick-261210-we2): semeador de demonstração local (npm run semear-demo)
- `eae9e55` chore(quick-261210-we2): launch.json com gestao-dev (npm run dev pela PowerShell, porta 3000)

## Self-Check: PASSED

- FOUND: scripts/semear-demo.ts, scripts/demo/banco-local.ts, tests/unit/demo-banco-local.test.ts, .claude/launch.json
- FOUND: a64eb90, 1cf5b37, eae9e55
