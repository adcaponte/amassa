---
phase: quick
plan: 261223-2bh
subsystem: postagens (calendário do Instagram na gestão)
status: complete
completed: 2026-12-23
tags: [postagens, instagram, calendario, migracao-0044, agenda-somente-leitura]
requires:
  - Agenda (eventos e turmas; a regra do que é público)
  - listarPessoasDaCasa (Lembretes) e exigirUsuario
provides:
  - /gestao/postagens (Calendário em Mês e Lista, Ideias, folha do post)
  - migração 0044_postagens (assuntos_postagem semeada e postagens), automática pelo detector
  - /api/health/postagens
affects:
  - menu lateral e índice do Início (12 itens)
  - limpeza geral (60 tabelas; postagens sai, assuntos_postagem fica) e Roteiro 24
  - scripts/semear-demo.ts
tech-stack:
  added: []
  patterns:
    - "todos os posts e eventos públicos chegam na página; mês, ano, vista e filtro trocam sem ir ao servidor"
    - "o botão do dia fica por baixo da célula e os chips são irmãos dele: nenhum botão dentro de botão"
    - "mudar a situação envia a que estava na tela; se outro celular mudou antes, recusa e avisa"
key-files:
  created:
    - db/migrations/0044_postagens.sql
    - app/api/health/postagens/route.ts
    - app/gestao/(app)/postagens/{page,loading,error}.tsx
    - lib/postagens/{regras,datas-especiais,esquemas,textos,urls,consultas,acoes}.ts
    - components/amassa/postagens/ (gestao-das-postagens, meses-do-ano, filtros-de-assunto, grade-do-mes, lista-do-mes, bloco-do-dia, ideias, folha-da-postagem, icone-do-formato)
    - tests/unit/postagens-{regras,datas-especiais,esquemas}.test.ts
    - tests/e2e/postagens.spec.ts
    - tests/e2e/apoio/semear-postagens.ts
actuals:
  tokens: 63500   # caracteres/4 do diff, sem o snapshot JSON gerado (com ele, cerca de 139 mil)
  tasks: 3
  commits: 4
---

# Quick 261223-2bh: Postagens Summary

**Calendário do Instagram em `/gestao/postagens`: planejar por mês ou em lista, guardar ideias sem data, marcar o que já foi postado e criar em um toque a divulgação de um evento público da Agenda.**

**No ar em 23/12/2026** (run `51256450718`; `/api/health/postagens` 200). *Antes da publicação dizia: só no `main` local, 0044 não aplicada.*

## Commits

| Commit | O quê |
|---|---|
| `85d26d3` | banco (0044), regras puras, esquemas, saúde e limpeza geral |
| `6ffea5e` | a tela, as ações e o menu |
| `384de88` | e2e, varreduras e demonstração; ajuste do campo de data a 320 px |
| `8076760` | e2e da rota de saúde e do acesso sem sessão |

## Verificação

| Comando | Resultado |
|---|---|
| `npm run test:migracoes` (Tarefa 1) | saída 0; "Limpeza geral provada: 60 tabelas, 10 casos" |
| `npm run test:e2e -- --grep "postagens\|navegação principal visível\|nenhuma das oito rotas"` | **saída 1**: 122 passaram, 1 falhou (teste (l), no desktop) |
| `npm run test:e2e -- --grep "postagens"` (depois da correção) | saída 0; 117 passaram |
| `VITEST_MAX_WORKERS=4 npm run verificar` | saída 0; 178 arquivos e 4028 testes unitários; 161 ações, 0 violações; `test:migracoes` verde |
| tsc, lint, verificar-acoes e `npm test`, repetidos depois da última edição de código | todos verdes; 4028 testes |
| `npm run test:e2e -- --grep "a saúde das postagens"` | saída 0; 89 passaram |
| `npm run semear-demo`, sem e com `--limpar`, num Postgres efêmero próprio | saída 0 nas duas; 12 posts com data, 4 ideias, 1 divulgação |

A falha do primeiro e2e era do teste: ele media os botões de Ideias enquanto o HTML ainda estava escondido pelo
streaming. Passou a esperar a lista ficar visível.

Depois do `verificar` completo, a única mudança em código do app foi tirar uma constante sem uso e corrigir um
comentário. `test:migracoes` não foi repetido depois disso.

As telas também foram vistas em imagem, em 320, 390, 800 e 1366 px.

## Desvios do plano

1. **O e2e rodou três vezes, não uma:** a primeira, a repetição depois da correção e a do teste de saúde, que faltava.
2. **[Regra 1] A data aparecia cortada na folha a 320 px.** O recuo do campo diminuiu nas telas estreitas (`384de88`).
3. **O contraste das sete cores entrou em `tests/unit/contraste.test.ts`**, lendo a semente da migração. Junto vieram
   dois tokens novos, `--color-info` e `--color-info-fundo`, com o azul do protótipo.
4. **A demonstração foi provada num Postgres próprio** e descartado, porque o banco local não podia ser migrado.

## Decisões tomadas sem o dono

- **Lugar no menu:** Postagens fica entre Agenda e Portfólio. No celular, entra pelo Início; a barra de baixo não mudou.
- **Legenda acima de 2.200:** fica vermelha, mas salva. O servidor recusa acima de 5.000.
- **Desmarcar postado** volta para Pronto. "Desfazer" volta para a situação que o post tinha antes.
- **Dois celulares:** marcar um post cuja situação mudou no outro aparelho não atropela; avisa e atualiza. Corrigir a
  legenda também não desfaz um "Postado" marcado pelo outro.
- **Apagar** só vai ao servidor quando o aviso de 7 segundos termina. Fechar a página antes disso mantém o post, como
  nas Indicações.
- **Depois de salvar,** o calendário vai ao mês do post e tira o filtro, se ele fosse esconder o post.
- **"Ainda sem data" desmarcado** devolve o dia que já estava escolhido; só sugere um novo se não havia nenhum.
- **Evento que já passou e não tem post** aparece no calendário, sem convite para divulgar.
- **Data de turma** aparece com o nome da turma, só se a turma é pública e ativa, a mesma regra do site.
- **O link do post** só fica guardado e editável; não há botão para abri-lo, porque o protótipo não tem.
- **Anos alcançados:** de 2020 a 2099.
- **Limpeza geral:** os posts saem; os sete assuntos ficam.

## Textos escritos sem o dono

Os demais textos vêm do protótipo. Estes não estavam lá e ficam em `lib/postagens/textos.ts`, salvo os dois primeiros:

- Índice do Início: "O que vai para o Instagram, mês a mês" (`indice-dos-modulos.tsx`)
- Menu: "Postagens" (`lib/navegacao/itens.ts`)
- "O planejamento de um post do Instagram." (só para leitor de tela)
- "O título cabe em até 120 caracteres. Encurte um pouco."
- "Confira o dia: use uma data entre 2020 e 2099."
- "Confira a hora ou deixe em branco."
- "A legenda passou de 5.000 caracteres. Corte um pouco para salvar."
- "Cole o link completo do post, começando com https://"
- "Esse link é longo demais. Copie de novo pelo Instagram, em Compartilhar."
- "Escolha um assunto da lista."
- "Escolha quem faz. Essa pessoa não está mais na lista da casa."
- "Não deu para ler o formulário. Atualize a página e tente de novo."
- "Esse post não existe mais. O calendário foi atualizado."
- "Alguém mudou a situação desse post em outro aparelho. O calendário foi atualizado; confira e toque de novo."
- "Não deu para salvar. Confira a conexão e tente de novo."
- "Não deu para apagar. O post voltou para o calendário; tente de novo."
- "Não deu para carregar as postagens" / "Confira a conexão e tente de novo. O que vocês planejaram continua guardado." / "Tentar de novo"
- "Salvando…" e "Desfeito."
- Rótulos lidos pelo leitor de tela: "Partes das Postagens", "Meses do ano", "Filtrar por assunto", "Ver o post mais
  antigo que passou do dia", "Novo post: terça, 5 de janeiro", "terça, 5 de janeiro: 2 posts, 1 evento da Agenda"

## Não verificado

- iPhone/Safari e aparelho de verdade. O e2e usa o Chromium, com o tamanho de um Pixel 7.
- A varredura completa do e2e, sem `--grep` (é do orquestrador).
- Produção: push, migração 0044 e `/api/health/postagens` no ar.
- A cópia da legenda quando o navegador nega a área de transferência: o caminho existe, sem teste.
- A data local da Festa do Divino: o código usa o domingo de Pentecostes; o Theo confere.

## Limites conhecidos

- O botão Voltar do celular e recarregar a página não perguntam "Sair sem salvar?". Cancelar, X, Esc e tocar fora perguntam.
- Entre 768 e cerca de 900 px, com o menu lateral aberto, os títulos na vista Mês ficam bem cortados. A Lista mostra inteiros.

## Self-Check: PASSED

Os quatro commits existem em `main` e a árvore ficou limpa, fora este SUMMARY.
