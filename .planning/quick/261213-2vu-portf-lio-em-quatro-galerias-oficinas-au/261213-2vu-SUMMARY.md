---
phase: quick-261213-2vu
plan: 01
subsystem: portfolio
tags: [portfolio, gestao, site, previa, migracao-0040, fotos]
requires: [agenda (eventos, turmas), fotos dos orçamentos (validarTipoRealDaFoto, tratarFotoDeOrcamento)]
provides: [/gestao/portfolio, /previa/portfolio, /api/portfolio/fotos/[id], /api/health/portfolio, lib/portfolio]
affects: [menu lateral, índice do Início, rodapé e barra de cima do site completo, cerca do site, limpeza geral, semear-demo]
tech-stack:
  added: []
  patterns: [segunda exceção nomeada da cerca do site, byte público com o portão na mesma consulta, ISR com revalidatePath do layout]
key-files:
  created:
    - db/migrations/0040_portfolio.sql
    - lib/portfolio/regras.ts
    - lib/portfolio/esquemas.ts
    - lib/portfolio/acoes.ts
    - lib/portfolio/consultas.ts
    - lib/portfolio/publico/consultas.ts
    - lib/portfolio/publico/rotas.ts
    - app/gestao/(app)/portfolio/page.tsx
    - app/gestao/(app)/portfolio/[id]/page.tsx
    - app/api/portfolio/fotos/[id]/route.ts
    - app/previa/portfolio/ (layout e sete páginas)
    - components/amassa/portfolio/
    - components/site/portfolio/
    - tests/e2e/portfolio.spec.ts
  modified:
    - db/schema.ts
    - scripts/testar-migracoes.mjs
    - db/limpeza/limpeza-geral.sql
    - scripts/provar-limpeza-geral.mjs
    - scripts/semear-demo.ts
    - lib/navegacao/itens.ts
    - components/site/rodape.tsx
    - components/site/barra-superior.tsx
    - tests/unit/site-isolamento.test.ts
    - tests/unit/arvore-de-rotas.test.ts
decisions:
  - "Rodape ganhou comLinkDoPortfolio (padrão false): o link Portfólio aparece só no site completo e no próprio portfólio, nunca na Privacidade, que a raiz em construção linka"
  - "Pinturas e Peças são criados sob demanda (abrirGaleriaFixa, on conflict do nothing no índice único parcial)"
metrics:
  duration: "~1 sessão (13/12/2026)"
  completed: 2026-12-13
status: complete
actuals:
  tasks: 3
  commits: 6
---

# Quick 261213-2vu: Portfólio em quatro galerias — resumo

Portfólio em quatro galerias (Oficinas, Aulas, Pinturas, Peças). A gestão fica em `/gestao/portfolio` e o site só na prévia, em `/previa/portfolio` (noindex). A foto pública só existe enquanto o álbum está com "Mostrar no site" ligado. Migração aditiva `0040_portfolio`. Tudo está no `main` local e **não foi publicado**.

## O que foi feito

- **Tarefa 1 (`3573146`):**
  - Schema e migração 0040, mais a rota `/api/health/portfolio`. Atualizei também `test:migracoes` (TABELAS_ESPERADAS, detector até a 0040, `conferirPortfolio`) e a limpeza geral, que agora tem 56 tabelas.
  - Regras puras, esquemas e ações. Todas as ações começam por `exigirUsuario()`.
  - Gestão: álbum de oficina, envio de fotos e o interruptor "Mostrar no site", sem texto de aviso.
  - Byte da foto em duas rotas: a autenticada da gestão e a pública. A pública serve a foto só quando `no_site = true`, conferido na mesma consulta.
  - Site: a página de uma oficina em `/previa/portfolio/oficinas/[id]`.
  - Cerca do site: entrou a segunda exceção nomeada.
- **Tarefa 2 (`5c84b2e`):**
  - Gestão: as seções Aulas (por turma, com `turmasParaAlbum`), Pinturas e Peças (sob demanda); editar álbum, legenda, capa, remover foto e remover álbum de oficina. São 10 ações no total.
  - Menu: "Portfólio" entra depois de Agenda, com 10 itens agora.
  - Site: as seis páginas restantes. Link "Portfólio" na barra de cima a partir de 1200 px e no rodapé.
  - Cerca: as seis páginas, a regra "components/site só importa de @/lib/portfolio/publico/" e a regra "a raiz não menciona portfolio".
- **Tarefa 3:**
  - Demonstração local (`12556ed`): 5 álbuns com imagens sintéticas (sharp + SVG).
  - Teste e2e (`867fff7`): casos (a), (b) e (c).
  - Correção do rótulo do caso (f) da prova da limpeza (`9f45220`).

## Comandos rodados de fato

- `npm run verificar`: exit 0, com 168 arquivos e 3787 testes. Inclui `test:migracoes`, que passou com "0039 → 0040 automática", "0040 → nenhuma" e "Limpeza geral provada: 56 tabelas". Rodei de novo pelo orquestrador depois de `9f45220`, também com exit 0.
- `npm run test:e2e -- --grep "portfolio|em nenhuma largura um alvo"`, rodado pelo orquestrador: **90 passed, 0 failed**, numa invocação só. O caso (a) passou, então a página do álbum responde 404 depois de desligar e não foi preciso usar `force-dynamic`.
- No banco **LOCAL**, rodados pelo orquestrador: `npm run db:migrate` ok e `npm run semear-demo -- --limpar` ok. O resumo da semeadura mostra 4 álbuns no site, 1 fora e 18 fotos.
- Não está publicado:
  - `git log origin/main..main` lista `3573146`, `5c84b2e`, `12556ed`, `867fff7` e `9f45220` antes do commit de docs.
  - `curl https://amuleto.art.br/api/health/portfolio` devolve 404 (13/12/2026).
  - `gh run list`: o último run é o `49068647112`, com success, do push de `7dbafe3`.

## Desvios do plano

1. **[Regra 2] Prop `comLinkDoPortfolio` no `Rodape`.** O link do portfólio não aparece na página de Privacidade, porque ela é linkada pela raiz em construção. Sem isso, a prévia ficaria a dois cliques da raiz. O plano dizia "no rodapé, em toda largura".
2. As tabelas foram no fim de `db/schema.ts`, e não depois de combinações, porque referenciam `eventos` e `turmas`.
3. Arquivos que o plano não listava:
   - `components/amassa/portfolio/escolha-do-evento.tsx`
   - `components/amassa/portfolio/cartao-de-album.tsx`
   - `components/site/portfolio/lista-de-albuns.tsx`
   - As regras `ordenarAlbunsDaSecao` e `albumComFotoMaisNova`, com teste.
4. **[Regra 2]** Coloquei `portfolio_albuns` na guarda "banco com dado" do `semear-demo`. Sem ela, semear de novo sem `--limpar` esbarraria no índice único de Pinturas e Peças.
5. Testes fora da lista de arquivos do plano:
   - O caso (k) de `tests/e2e/site-abertura.spec.ts` ganhou as larguras 1199 e 1200.
   - O título de um teste de `tests/e2e/casca.spec.ts` agora diz 10 itens.
6. **[Regra 1] Rótulo do caso (f) de `scripts/provar-limpeza-geral.mjs`.** O commit da Tarefa 1 passou a lista para 41 tabelas sem atualizar o texto, que continuou dizendo 39. Corrigido em `9f45220`.

## Para o Theo revisar

- **Os textos do site em `conteudo/site.ts`, chave `portfolio`**, e as linhas de apoio da gestão em `lib/portfolio/textos.ts`. Foram escritos por quem implementou e aguardam a revisão do Theo.
- Por decisão do Theo, não há nenhum lembrete sobre crianças nas fotos.

## Known Stubs

Nenhum.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: public-endpoint | app/api/portfolio/fotos/[id]/route.ts | Byte público de foto, previsto no plano (D-09). Serve só álbum ligado (join com `no_site = true`), com noindex e nosniff |

## Self-Check: PASSED

Os commits `3573146`, `5c84b2e`, `12556ed`, `867fff7` e `9f45220` estão no `git log`. Os arquivos-chave existem.
