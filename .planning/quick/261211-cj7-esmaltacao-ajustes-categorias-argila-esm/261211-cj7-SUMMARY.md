---
quick: 261211-cj7
status: complete
subsystem: estoque, producao, banco
tags: [esmaltacao, categorias, migracao, demo-local, material-usado]
requires: [0033_esmaltacao, 0034_plano-das-pecas, 0035_combinacoes, quick 261211-0fm, quick 261211-0zn, quick 261211-1tx]
provides:
  - categorias de compra "Argila", "Esmalte" e "Insumo" (custo · peças) achadas por chave_do_sistema (argila, esmalte, insumo_pecas)
  - migração 0036_categorias-de-material (automática pelo detector)
  - 0033 sem o tipo tipo_material (editada antes de publicar)
  - planejador com argila só de Argila e esmalte só de Esmalte
  - Material usado com situação na linha do nome e botões menores
affects: [Estoque (folhas e lista), baixa da ordem, /api/health/esmaltacao, demo local, e2e que citavam "Argila, esmalte e insumos"]
key-files:
  created:
    - db/migrations/0036_categorias-de-material.sql
    - db/migrations/meta/0036_snapshot.json
    - lib/estoque/categoria-de-material.ts (era tipo-material.ts)
    - components/amassa/estoque/campo-codigo-do-material.tsx (era campos-tipo-e-codigo.tsx)
    - tests/unit/estoque-categoria-de-material.test.ts (era estoque-tipo-material.test.ts)
  modified:
    - db/schema.ts
    - db/migrations/0033_esmaltacao.sql
    - db/migrations/meta/{0033,0034,0035}_snapshot.json, _journal.json
    - app/api/health/esmaltacao/route.ts
    - lib/estoque/{acoes,consultas,esquemas,saldo,textos}.ts
    - lib/producao/{consultas,textos}.ts
    - components/amassa/estoque/{aba-saldos,barra-ferramentas-saldos,cartao-saldo,tabela-saldos,folha-novo-material,folha-editar-material,provedor-estoque,seletor-material}.tsx
    - components/amassa/producao/{editor-do-plano,folha-baixa,bloco-material}.tsx
    - scripts/{testar-migracoes.mjs,provar-limpeza-geral.mjs,importar-parcelas-abertura.ts,semear-demo.ts}
    - tests/unit/{arvore-de-rotas,conferir-migracoes-da-imagem}.test.ts
    - tests/e2e (24 specs/auxiliares)
decisions:
  - "Tipo do material substituído por categorias de compra Argila/Esmalte/Insumo (Theo, chat, 11/12/2026); reagente é Esmalte"
  - "Categorias de material achadas por chave_do_sistema (argila, esmalte, insumo_pecas), nunca pelo nome"
  - "A 0036 renomeia a linha 'Argila, esmalte e insumos' para 'Insumo' (histórico fica nela) e cria Argila e Esmalte"
  - "0033 editada no lugar (não publicada) em vez de migração corretiva; a divisão em migração nova 0036"
  - "Pílulas de tipo saem da lista do Estoque sem substituto: a pílula Peças e a busca (casa o nome da categoria) bastam"
metrics:
  duration: ~35 min
  completed: 2026-12-11
  tasks: 5
  commits: 5
---

# Quick 261211-cj7: categorias Argila · Esmalte · Insumo no lugar do "Tipo"; Material usado mais enxuto

O "Tipo" do material (entrega 1) saiu antes de publicar e virou categoria de compra: "Argila, esmalte e
insumos" se dividiu em **Argila · Peças**, **Esmalte · Peças** e **Insumo · Peças**, achadas pela
`chave_do_sistema`; o planejador lista só Argila na argila e só Esmalte no esmalte; o Material usado ficou
numa linha por item, com botões menores.

## O que mudou

### Banco
- **0033 editada no lugar** (nunca publicada — `origin/main` em `743bb39`, produção na 0032): saíram
  `CREATE TYPE tipo_material` e `ADD COLUMN tipo_material`; ficaram `comeca_no_biscoito`, `codigo`, o
  `unique` e o `check` de formato. Snapshots 0033/0034/0035 sem o enum e a coluna (cadeia `id/prevId`
  igual). O cabeçalho registra a edição, com data.
- **0036_categorias-de-material** (nova), gerada por `npm run db:generate` depois de mudar o check em
  `db/schema.ts` — o gerador produziu só o DROP/ADD do check, o que prova que os snapshots editados estão
  coerentes. Completada à mão:
  - check `categorias_chave_do_sistema_valida` passa a aceitar `diferenca`, `argila`, `esmalte`, `insumo_pecas`;
  - (a) `UPDATE` da categoria "Argila, esmalte e insumos" (custo · peças, sem chave) para nome "Insumo" +
    chave `insumo_pecas` — é a MESMA linha, então itens e lançamentos de produção continuam nela; se não
    existir, adota uma "Insumo" custo · peças, senão cria;
  - (b)/(c) Argila e Esmalte: adota categoria custo · peças de mesmo nome sem chave, senão cria; se o nome
    estiver tomado por outra coisa, "Argila (peças)"/"Esmalte (peças)". Idempotente.
  - Com chave, o gatilho `travar_grupo_e_area_da_categoria` (0015) trava grupo/área das três; o nome continua editável.
- **Classificação:** `classificarSql` → `{"destrutiva":false,"motivos":[]}` para a 0033 editada e para a 0036
  (só DROP/ADD CONSTRAINT, UPDATE que preenche — nunca `= null` — e INSERT). No `test:migracoes`,
  `provarDetectorDePendentesEmBancoProprio` ganhou o passo "parado na 0035 → só a 0036, automática" e os
  passos 0031–0034 agora listam a 0036 entre as automáticas.

### App
- `lib/estoque/categoria-de-material.ts` (módulo puro, substitui `tipo-material.ts`): `CategoriaDeMaterial`,
  `categoriaDeMaterialDaChave`, `categoriasPreferidasDoMaterial` (referências estáveis),
  `separarPorCategoriaPreferida`, e o que era do código (`normalizarCodigo`, `codigoValido`, `nomeComCodigo`).
- Estoque: `SaldoDoItem.categoriaDeMaterial` (da chave da categoria de compra); o campo "Tipo" saiu das duas
  folhas (`CampoCodigoDoMaterial` só com o Código, opcional); as pílulas de tipo saíram da lista (a pílula
  Peças e a busca — que casa "esmalte" no nome da categoria — fazem o papel); a dica da categoria no "Novo
  material" lembra que argila e esmalte vão em Argila e Esmalte para aparecer no plano. Zod sem `tipoMaterial`
  (um cliente antigo que ainda mande o campo é ignorado — teste).
- Produção: `listarOpcoesDoPlano` faz `join` com `categorias` e filtra `chave_do_sistema in ('argila','esmalte')`;
  o editor tem um seletor de argila só com Argila e um de esmalte só com Esmalte (sem optgroups, sem "Outros
  materiais"); o T00 do "Pintada" é procurado entre os esmaltes; lista vazia mostra a dica "Nenhuma argila no
  Estoque ainda — cadastre em Estoque → Novo material, na categoria Argila." (idem esmalte). Item gravado que
  saiu da lista continua aparecendo no seletor dele (como antes). A baixa da ordem põe primeiro a categoria do material.
- Material usado: nome + " — " + situação à esquerda, conta à direita (`whitespace-nowrap`, `shrink-0`); em
  320–375px só o texto da esquerda quebra. "Baixa parcial/total" com `text-apoio` e `px-3`, `min-h-[44px]` mantido.
- `/api/health/esmaltacao` confere também as três chaves (503 sem a 0036).

### Demo local
- `semear-demo.ts`: categorias de material pela chave (`@argila`, `@esmalte`, `@insumo_pecas`); MA/LO/BE em
  Argila; os 14 esmaltes e reagentes em Esmalte; óxido de ferro, cone e papel de seda em Insumo.
- Banco LOCAL zerado (127.0.0.1:5433/amassa, contêiner `docker-postgres-1`): `drop schema drizzle cascade;
  drop schema public cascade; create schema public authorization pg_database_owner; grant usage … to public`
  numa transação, como `amassa_owner` dentro do contêiner (sem ler `.env.local`; nenhum outro contêiner
  tocado). O papel `amassa_app` é do cluster e sobreviveu com a senha. `npm run db:migrate` (37 migrações) e
  `npm run semear-demo -- --limpar` ok. O `next dev` da :3000 não foi parado e continuou servindo.

## Verificação

- `npm run verificar` → exit 0: lint, `tsc --noEmit`, `verificar-acoes` (134 ações, 0 violações), 161
  arquivos / 3590 testes, `test:migracoes` (`conferirEsmaltacao`: sem `tipo_material`, código, caminho,
  Argila/Esmalte/Insumo com chave, check e trava de grupo/área; detector 0035 → 0036 automática; "Limpeza
  geral provada: 50 tabelas, 10 casos"). Duas rodadas falharam antes e foram corrigidas: o tipo `Cenario`
  do `producao-plano.spec.ts` sem `insumo`, e `conferir-migracoes-da-imagem.test.ts` esperando a 0035 como última.
- No banco local: 4 categorias com chave (Argila, Esmalte, Insumo, Juros…), 27 categorias.
- curl logado como a demo no `next dev` (:3000): ordem "Biscoito comprado — 73 peças para esmaltar" = 200;
  os dados do planejador trazem 17 opções, 3 `"categoria":"argila"` (BE, LO, MA) e 14 `"categoria":"esmalte"`,
  nenhuma outra; `/gestao/estoque` 200 sem as pílulas de tipo (3 itens Argila, 14 Esmalte, 3 Insumo);
  `/gestao/combinacoes` 200; `/api/health/esmaltacao` = `200 {"status":"ok"}`.
- Sonda Playwright avulsa (scratchpad) a 360px e 1280px: seletor de argila = "Sem argila escolhida | BE · Branco
  everest | LO · Londres | MA · Marfim"; esmalte com 15 opções (14 + "Sem esmalte"); screenshots do Material
  usado conferidos a olho (conta à direita, botões menores).
- **e2e NÃO rodado** (a :3000 é o `next dev` da demonstração).

## E2E para rodar com a :3000 livre

Desta quick (o rename da categoria mexe em muitos specs):

```
npm run test:e2e -- --grep "estoque-|producao-|combinacoes|cadastros-catalogo|financeiro-caixa|financeiro-despesa|financeiro-venda|fornecedores-compras|fornecedores-despesa|polimento-busca|polimento-celular-tabelas|polimento-corrigir|polimento-estoque|agenda-material|agenda-receber|agenda-venda-preenchida"
```

Somado ao e2e ainda não rodado das três entregas (`…|casca|inicio`, SUMMARY da 261211-1tx), é quase metade da
suíte: antes do push, **a varredura completa sem `--grep`** sai mais barata e é a regra de fim de fase. `docker ps`
antes (contêiner `amassa_app_e2e` velho na :3000).

## Deviations from Plan

- **[Rule 1 - Bug] e2e casariam "Insumo" em "Insumos da cafeteria".** `polimento-estoque` (filtro `hasText`)
  passou a usar a categoria "Argila"; `producao-concluir` usa `^Insumo · `; o `escolherCategoria` de
  `estoque-material` casa `"<nome> · "`.
- **[Rule 3] `test:migracoes` reaplica a semente 0016** e esperava 25 categorias: agora a 0016 recria "Argila,
  esmalte e insumos" (o nome ficou livre com a 0036) — o teste espera 28, confirma que é só ela e a apaga.
- **[Rule 3] `scripts/importar-parcelas-abertura.ts`**: o padrão da categoria do material passou a "Insumo"
  (a prova da virada roda o script num banco com a cadeia inteira). O script é de uma operação já feita.
- Óxido de ferro foi para **Insumo**, não Esmalte (o pedido falava em "os 14 esmaltes/reagentes" em Esmalte).

## O que o Theo precisa saber

- **Em produção** a 0036 renomeia "Argila, esmalte e insumos" para "Insumo" e cria "Argila" e "Esmalte" vazias.
  Os itens de argila e de esmalte que já estão lá ficam em Insumo (não há como saber qual é qual): depois do
  push, passar cada um para Argila ou Esmalte em **Cadastros → Catálogo** — senão o planejador mostra a dica
  de lista vazia. Lançamentos antigos continuam na mesma categoria, agora chamada "Insumo".
- O filtro por tipo da lista do Estoque não voltou como filtro de categoria: a pílula "Peças" + a busca
  ("argila", "esmalte") cobrem. Se fizer falta, é pequeno.
- Arquivos fora do git (`ESTADO-ATUAL.md`, `RETOMAR-AQUI.md`, `FILA-DO-CODE.md`) não foram tocados por esta quick.

## Known Stubs

Nenhum.

## Self-Check: PASSED

- Arquivos: `db/migrations/0036_categorias-de-material.sql`, `db/migrations/meta/0036_snapshot.json`,
  `lib/estoque/categoria-de-material.ts`, `components/amassa/estoque/campo-codigo-do-material.tsx`,
  `tests/unit/estoque-categoria-de-material.test.ts` existem.
- Commits: `1f4ffe1`, `e3b8038`, `221c856`, `f8662ee` no `main` local (+ o de docs).
