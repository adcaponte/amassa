# Ideia: esmaltação registrada e catálogo argila + esmalte

Estado (11/12/2026, manhã): **as três entregas e os ajustes do teste do Theo (quick 261211-cj7) feitos no
`main` local, NÃO publicados.** Quatro migrações por aplicar em produção — `0033_esmaltacao` (editada antes de
publicar: sem o tipo), `0034_plano-das-pecas`, `0035_combinacoes` e `0036_categorias-de-material` —, todas
automáticas pelo detector (provado no `test:migracoes`); aplicadas só no banco local de demonstração, que foi
zerado e re-semeado (evidência: `/api/health/esmaltacao` = 200 no `next dev` local; `origin/main` em
`743bb39`, sem `git fetch`). *Até a 261211-cj7 esta linha dizia:* "Estado (11/12/2026): **as três entregas
feitas no `main` local, NÃO publicadas** — a entrega 3 é a quick
261211-1tx (fotos por linha do plano no card Peças, ficha da combinação argila + esmalte com capa e
observações, página "Combinações"; tabelas `combinacoes` e `combinacao_fotos`, migração
`0035_combinacoes`, automática pelo detector). As três migrações (0033, 0034, 0035) estão aplicadas só no banco
local de demonstração (evidência: `/api/health/combinacoes` = 200 no `next dev` local; `git log
origin/main..main` com 27 commits antes do commit de docs da 261211-1tx; `origin/main` em `743bb39`, sem
`git fetch`). O push aplica as três pelo pipeline (Roteiro 27). *Até a 261211-1tx esta linha dizia:*
"Estado (11/12/2026, madrugada): **entregas 1 e 2 feitas no `main` local, NÃO publicadas** —
quick 261211-0fm (tipo e código no item do Estoque, caminho "Começa no biscoito", migração
`0033_esmaltacao`) e quick 261211-0zn (plano das peças em `ordem_peca_linhas`, botão "Planejar" no
card Peças, "Material usado" por argila e esmalte, migração `0034_plano-das-pecas`). As duas migrações
foram aplicadas só no banco local de demonstração (evidência: `/api/health/plano` e
`/api/health/esmaltacao` ok no `next dev` local; `git log origin/main..main` com 19 commits). Falta a
entrega 3." *Até a 261211-0zn esta linha dizia: "entrega 1 feita no `main` local, NÃO publicada — …
Entregas 2 e 3 por fazer." Até 11/12/2026 dizia: "proposta em discussão, nada planejado nem
construído" (10/12/2026).* Proposta visual
publicada como artefato privado do Theo ("Esmaltação na Produção", claude.ai). Origem: chat de
10/12/2026 — o Theo comprou 73 peças prontas em biscoito para esmaltar e quer que a Produção
registre qual esmalte vai em qual peça, gasto previsto × real, e um catálogo que aprende.

## Decisões do Theo (chat, 10/12/2026)

- O resultado é guardado pela **combinação argila + esmalte**, não só pelo esmalte: "cada esmalte
  fica de um jeito em cada argila". Código da combinação = código da argila + código do esmalte
  (ex.: **MAB07** = argila Marfim + esmalte B07).
- **Esmalte com reagente por cima é observação na ficha** da combinação base, não combinação própria.
- Letra do código do esmalte: **R** reagente, **B** brilhante, **A** acetinado, **T** transparente.
- Esmaltes que já existem e serão usados:
  R25 Maldivas · R64 Búzios · R10 Bahamas · R28 Olho de tigre · R40 Laguna ·
  B07 Verde lago · B06 Verde menta · B30 Uva · B13 Pitanga · B32 Palha · B75 Maiólica ·
  A25 Linho · A08 Camurça · T00 Transparente

## Proposta (ainda não aceita)

1. Estoque: tipo do item (argila, esmalte, reagente/óxido, insumo) e código curto.
2. Caminho de ordem que **começa no biscoito** (esmaltação → queima de esmalte → entrega).
3. Plano de esmaltação: linha de peça dividida em grupos (esmalte, demãos, técnica, reagente).
4. Gasto real por grupo (pesar o pote antes/depois) → baixa no estoque e custo na precificação.
5. Resultado após a queima: fotos, nota, perdas por grupo.
6. Ficha por combinação argila + esmalte, calculada dos registros.

## Em aberto

- Argilas e códigos (Theo, 10/12/2026): **MA** Marfim · **LO** Londres · **BE** Branco everest.
- Como medir o gasto real; pintura (engobe/óxido) como item próprio; foto por grupo ou por peça.
- O artefato de planejamento das 73 peças que o Theo fez (pedido o link).

## Desenho combinado (Theo, chat, 11/12/2026) — substitui a "Proposta" acima onde divergir

- **Trabalhar primeiro no servidor local** (demo, `npm run dev`); publicar tudo junto depois, com o OK do Theo.
- **Peças da ordem:** botão **"Planejar"** no canto de cima do card Peças abre o modo de edição:
  por linha de peça, dividir/duplicar linha, escolher **argila** e **esmalte**, marcar **pintada**
  (padrão Transparente T00) e as **peças de segurança** (o "fazer a mais" sai da vista normal e vai
  para cá). **Salvar** volta à vista só de texto. Inspirado no artefato "Plano de esmaltação" do Theo
  (linhas com quantidade, a primeira fica com o resto, "Dividir em outra linha").
- **Argila é por linha do plano**, não por peça: metade das peças pode ser de uma argila e metade de outra.
- **Pintura:** só marcar "pintada" (vai Transparente por padrão); corante não se controla.
- **Material usado:** uma linha por argila e por esmalte escolhidos, cada uma com o total e
  "faltam X do previsto" e os botões de baixa já no item certo. **Não listar as baixas feitas.**
- **Baixa:** um campo só, **"quantidade medida"** (o Theo pesa e calcula os potes por fora).
- **Reagente:** baixa pelo "Dar baixa de outro material" que já existe; na ficha, observação.
- **Previsto de esmalte** para peça sem ficha (biscoito comprado): só o real, por enquanto.
- **Foto por peça/linha**, vai para a ficha da combinação; a ficha nasce na primeira foto (nada pré-criado).
- **Página "Combinações":** grade de todas as combinações com ficha; o card mostra a foto marcada
  como **capa** (padrão: a mais recente); clicar abre a ficha. Sem contagem de peças nem estimativa.

### Entregas
1. Tipo (argila, esmalte, reagente, insumo) e código no item do estoque; caminho de ordem que
   começa no biscoito (esmaltação → queima de esmalte → entrega). *(O tipo foi trocado por categorias em
   11/12/2026 — ver "Ajustes depois do teste do Theo", abaixo.)*
2. "Planejar" nas Peças + Material usado por argila/esmalte + "quantidade medida".
3. Fotos por linha, ficha da combinação com capa, página Combinações.

## Ajustes depois do teste do Theo (chat, 11/12/2026) — quick 261211-cj7

- **O "Tipo" do material saiu; no lugar, categorias de compra.** O Theo: "posso escolher até no aluguel
  esse tipo" — em vez de um campo à parte, a categoria "Argila, esmalte e insumos" (custo · peças) se
  dividiu em **"Argila · Peças"**, **"Esmalte · Peças"** e **"Insumo · Peças"**, no mesmo seletor de
  categoria. **Reagente é Esmalte.** O código continua no item: opcional, texto curto (MA, B07...).
- As três são achadas pela `chave_do_sistema` (`argila`, `esmalte`, `insumo_pecas`), nunca pelo nome. A
  migração `0036_categorias-de-material` renomeia a categoria antiga para "Insumo" (a mesma linha — o que
  já está nela em produção continua lá) e cria "Argila" e "Esmalte". O tipo `tipo_material` saiu da 0033
  antes de publicar.
- **Planejar:** o seletor de argila lista só itens da categoria Argila; o de esmalte, só Esmalte (o Theo
  via "peças etc." no de esmalte). Sem item na categoria, a dica de cadastrar em Estoque → Novo material.
- **Material usado mais enxuto:** a situação ("faltam 1,6 kg do previsto") na mesma linha do nome e da
  conta; "Baixa parcial"/"Baixa total" um pouco menores (altura de 44px mantida).
- **Depois do push:** passar os itens de argila e de esmalte que já existem em produção (hoje em "Argila,
  esmalte e insumos", que vira "Insumo") para Argila ou Esmalte, em Cadastros → Catálogo.
