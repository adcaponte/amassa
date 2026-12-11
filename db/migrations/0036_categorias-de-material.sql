-- Vem depois da 0035.
-- Quick 261211-cj7 (11/12/2026) — esmaltação: o "Tipo" do material vira CATEGORIA de compra. Pedido do
-- Theo no chat, testando as entregas 1–3 no local: "posso escolher até no aluguel esse tipo" — em vez de um
-- campo à parte, a categoria de compra "Argila, esmalte e insumos" (custo · peças, semente 0016) se divide
-- em três, no MESMO seletor de categoria: "Argila · Peças", "Esmalte · Peças" e "Insumo · Peças"
-- (reagente é esmalte). A Produção lista a argila e o esmalte de cada linha de peça por elas.
--
-- As três são achadas por `chave_do_sistema` (`argila`, `esmalte`, `insumo_pecas`), nunca pelo nome — o
-- dono pode renomear (como a `diferenca` da 0016). Por isso o `check categorias_chave_do_sistema_valida`
-- é trocado por uma lista MAIOR: nada do que hoje vale passa a ser recusado. Com a chave, o gatilho
-- `travar_grupo_e_area_da_categoria` (0015) não deixa mais mudar grupo/área das três.
--
-- O dado, no molde da 0030 (adotar → criar), idempotente:
--   (a) Insumo: a categoria "Argila, esmalte e insumos" (custo · peças, sem chave) é RENOMEADA para
--       "Insumo" e ganha a chave `insumo_pecas` — os itens e os lançamentos que já estão nela continuam
--       nela, na área Peças (em produção ela já tem uso). Nome antigo registrado aqui:
--       "Argila, esmalte e insumos". Se não houver essa categoria (o dono a renomeou), adota uma
--       "Insumo" custo · peças sem chave; senão cria "Insumo".
--   (b) Argila e (c) Esmalte: adota uma categoria de mesmo nome custo · peças sem chave; senão cria. Se o
--       nome já for de outra categoria (de outro grupo/área), cria "Argila (peças)"/"Esmalte (peças)".
-- Os itens de argila e de esmalte que hoje estão em "Argila, esmalte e insumos" não mudam sozinhos (não
-- há como saber qual é qual): o dono os passa para "Argila"/"Esmalte" em Cadastros → Catálogo.
--
-- Nada é apagado: só DROP/ADD CONSTRAINT (o check), UPDATE que preenche (nome e chave, nunca `= null`) e
-- INSERT — `scripts/migracoes-pendentes.mjs` a classifica "automatica" (provado no `test:migracoes`,
-- `provarDetectorDePendentesEmBancoProprio`), e o pipeline a aplica sozinho depois do backup (Roteiro 27).
-- Sem a 0036 o app novo não quebra: o planejador só mostra as listas vazias com a dica de cadastrar;
-- `/api/health/esmaltacao` responde 503 (confere as três chaves).
--
-- Gerada por `npm run db:generate -- --name categorias-de-material` (o DROP/ADD do check) e completada à
-- mão (cabeçalho e o dado). Desfazer: outra migração (volta o nome, tira as chaves e o check maior).

ALTER TABLE "categorias" DROP CONSTRAINT "categorias_chave_do_sistema_valida";--> statement-breakpoint
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_chave_do_sistema_valida" CHECK ("categorias"."chave_do_sistema" is null or "categorias"."chave_do_sistema" in ('diferenca','argila','esmalte','insumo_pecas'));--> statement-breakpoint

-- (a) Insumo — renomear a da semente 0016.
update categorias c
   set nome = 'Insumo',
       chave_do_sistema = 'insumo_pecas'
 where c.id = (
         select antiga.id
           from categorias antiga
          where lower(trim(antiga.nome)) = lower(trim('Argila, esmalte e insumos'))
            and antiga.grupo = 'custo'
            and antiga.area = 'pecas'
            and antiga.chave_do_sistema is null
          order by antiga.criado_em, antiga.id
          limit 1
       )
   and not exists (select 1 from categorias where chave_do_sistema = 'insumo_pecas')
   and not exists (select 1 from categorias where lower(trim(nome)) = lower(trim('Insumo')));
--> statement-breakpoint
update categorias c
   set chave_do_sistema = 'insumo_pecas'
 where c.id = (
         select candidata.id
           from categorias candidata
          where lower(trim(candidata.nome)) = lower(trim('Insumo'))
            and candidata.grupo = 'custo'
            and candidata.area = 'pecas'
            and candidata.chave_do_sistema is null
          limit 1
       )
   and not exists (select 1 from categorias where chave_do_sistema = 'insumo_pecas');
--> statement-breakpoint
insert into categorias (nome, grupo, area, chave_do_sistema)
select case
         when exists (select 1 from categorias where lower(trim(nome)) = lower(trim('Insumo')))
           then 'Insumo (peças)'
         else 'Insumo'
       end,
       'custo', 'pecas', 'insumo_pecas'
 where not exists (select 1 from categorias where chave_do_sistema = 'insumo_pecas')
on conflict do nothing;
--> statement-breakpoint

-- (b) Argila — adotar, depois criar.
update categorias c
   set chave_do_sistema = 'argila'
 where c.id = (
         select candidata.id
           from categorias candidata
          where lower(trim(candidata.nome)) = lower(trim('Argila'))
            and candidata.grupo = 'custo'
            and candidata.area = 'pecas'
            and candidata.chave_do_sistema is null
          limit 1
       )
   and not exists (select 1 from categorias where chave_do_sistema = 'argila');
--> statement-breakpoint
insert into categorias (nome, grupo, area, chave_do_sistema)
select case
         when exists (select 1 from categorias where lower(trim(nome)) = lower(trim('Argila')))
           then 'Argila (peças)'
         else 'Argila'
       end,
       'custo', 'pecas', 'argila'
 where not exists (select 1 from categorias where chave_do_sistema = 'argila')
on conflict do nothing;
--> statement-breakpoint

-- (c) Esmalte — adotar, depois criar.
update categorias c
   set chave_do_sistema = 'esmalte'
 where c.id = (
         select candidata.id
           from categorias candidata
          where lower(trim(candidata.nome)) = lower(trim('Esmalte'))
            and candidata.grupo = 'custo'
            and candidata.area = 'pecas'
            and candidata.chave_do_sistema is null
          limit 1
       )
   and not exists (select 1 from categorias where chave_do_sistema = 'esmalte');
--> statement-breakpoint
insert into categorias (nome, grupo, area, chave_do_sistema)
select case
         when exists (select 1 from categorias where lower(trim(nome)) = lower(trim('Esmalte')))
           then 'Esmalte (peças)'
         else 'Esmalte'
       end,
       'custo', 'pecas', 'esmalte'
 where not exists (select 1 from categorias where chave_do_sistema = 'esmalte')
on conflict do nothing;
