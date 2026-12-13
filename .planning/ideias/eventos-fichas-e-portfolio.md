# Ideia: fichas de evento, evento lançado pela ficha e portfólio

Estado (13/12/2026, depois da 261213-2vu): **entregas 1, 2 e 3 NO AR** (a 0039 está em produção: `/api/health/baixa-eventos` = 200 em 13/12); **portfólio em quatro galerias (Oficinas, Aulas, Pinturas, Peças) feito no `main` local, NÃO publicado (quick 261213-2vu)** — o desenho por etapas da entrega 4 foi substituído (seção "Desenho novo do portfólio", abaixo). Migração `0040_portfolio` automática pelo detector, aplicada só no banco LOCAL; `npm run verificar` exit 0 (168 arquivos, 3787 testes); e2e `--grep "portfolio|em nenhuma largura um alvo"` 90 passed, 0 failed. Como sei: `git log origin/main..main` = `3573146`, `5c84b2e`, `12556ed`, `867fff7`, `9f45220` antes do de docs; `curl https://amuleto.art.br/api/health/portfolio` = 404 e `/api/health/baixa-eventos` = 200 (13/12/2026); `gh run list`: último run `49068647112` success (13/12 04:50 UTC, push de `7dbafe3`). Falta o "pode" do Theo para o push.

*Até a quick 261213-2vu esta linha dizia:* Estado (11/12/2026, noite, depois da 261211-jgz): **entrega 1 NO AR; entrega 2 publicada hoje (push `7b4b9c9..10d4d6b`, run `48837321922` pendente quando medido); entrega 3 (baixa do evento) feita no `main` local, NÃO publicada (quick 261211-jgz).** Entrega 3: migração `0039_baixa-de-eventos` (automática pelo detector) aplicada só no banco LOCAL; `npm run verificar` exit 0 (166 arquivos, 3717 testes); e2e `--grep "baixa do evento"` 87 passed (depois de corrigir o auxiliar em `7ade482`); `curl …/api/health/baixa-eventos` = 404. Falta o "pode" do Theo para o push; depois, a entrega 4.

*Até a quick 261211-jgz esta linha dizia:* Estado (11/12/2026, noite): **entrega 1 (fichas) NO AR; entrega 2 (lançar pela ficha + evento contratado) feita no `main` local, NÃO publicada (quick 261211-guo).** Entrega 1: run `48809870037` success e `curl https://amuleto.art.br/api/health/fichas-evento` = 200 (11/12, noite). Entrega 2: migração `0038_eventos-pela-ficha` (automática pelo detector), ainda não aplicada nem no banco local (`db:migrate` + `semear-demo -- --limpar` à espera do OK do Theo); `npm run verificar` exit 0 (165 arquivos, 3687 testes); e2e 111 passed, 0 failed; `curl …/api/health/eventos-ficha` = 404. Falta o "pode" do Theo para o push; depois, a entrega 3.

*Até a quick 261211-guo esta linha dizia:* Estado (11/12/2026, tarde): **entrega 1 (fichas) feita no `main` local, NÃO publicada (quick 261211-fa2).** Aba "Fichas" na Agenda, migração `0037_fichas-de-evento` (automática pelo detector) aplicada só no banco LOCAL; demo local com 4 fichas; e2e `fichas-evento.spec.ts` verde (6 ok) e `npm run verificar` exit 0 (164 arquivos, 3646 testes). Como sei que não está no ar: `curl https://amuleto.art.br/api/health/fichas-evento` = 404 em 11/12. Falta o "pode" do Theo para o push; depois, a entrega 2.

*Até a quick 261211-fa2 esta linha dizia:* Estado (11/12/2026): **proposta aceita no essencial, nada construído.** Começa pela entrega 1 (fichas),
só no `main` local — nada vai ao ar sem o "pode" do Theo. Proposta visual: artefato privado do Theo
"Fichas de evento e Portfólio" (claude.ai). Protótipos do Theo: "Eventos e custos AMULETO" (fichas,
eventos, mês) e "Portfólio Amuleto" (a tira com o fio e as folhas A5).

## Decisões do Theo (chat, 11/12/2026)

- **As fichas moram na Agenda** (nova aba "Fichas").
- **Aniversário pode ser no ateliê ou no local do cliente.** O Amuleto não organiza a festa (decoração
  etc. é do cliente). Comida e bebida saem pela venda da cafeteria, como consumo de clientes, fora da
  ficha. **Todo evento aparece na Agenda**: ela é também a agenda de compromissos.
- *Até 13/12/2026 (substituído pelo desenho novo, seção "Desenho novo do portfólio"):* **Etapas do portfólio:** sempre "Adicionar etapa" → nome da etapa (livre), imagens (uma ou mais — ex.:
  "Desenvolvimento do desenho" com 3–4 desenhos até o final) e descrição opcional.
- **Portfólio não é só de evento:** pode ser o processo de um desenho (ex.: desenho emoldurado e vendido).
- **Evento → no máximo 1 portfólio**, mesmo com vários desenhos (entram nas imagens). Desenho de
  aniversário é personalizado por cliente; quase nunca repete.
- **Foto com pessoas pode** (ex.: etapa "A aula": a mesa preparada, pessoas desenhando). Criança só com
  autorização dos responsáveis, e evitar.
- **Ordem: começar pelas fichas.**

## Desenho proposto (do chat de 11/12/2026)

- **Entrega 1 — Fichas (só lê Estoque e Financeiro, não grava neles).** Aba "Fichas" na Agenda. Ficha:
  nome, tipo (aula avulsa, oficina, aniversário, evento contratado), vagas, preço por pessoa (com mínimo)
  ou pacote até N pessoas + valor por pessoa a mais; material por pessoa escolhido do Estoque, valorado
  pelo custo médio atual (`lib/estoque/custo.ts`), durável dividido pelos usos; outros custos por evento
  ou por pessoa. Resultado ao vivo: sobra, por pessoa, margem, a partir de quantas pessoas se paga,
  tabela por nº de pessoas. Taxa estimada pela taxa do cartão de `configuracao_financeira` (Pix = 0).
  Regra de cálculo em módulo puro e testado.
- **Entrega 2 — Lançar pela ficha.** O evento guarda a ficha usada, a cópia do dia e o tema. Aula e
  oficina seguem com inscrições como hoje. Aniversário e evento contratado: cliente, convidados, total
  integral ou parcelado até a véspera (venda parcelada do Financeiro), nunca no calendário do site, com
  "no ateliê / no local do cliente". Nome "evento contratado" (a Agenda já tem "dia fechado").
- **Entrega 3 — Aconteceu.** Baixa de material no Estoque (por pessoa × presentes, editável), custos
  viram contas a pagar no Caixa, custo avulso, previsto × realizado. O resultado do mês por tipo de evento
  vai para a aba Números da Agenda; o Mês do Financeiro já recebe as receitas e despesas reais.
- *Até 13/12/2026 (substituído pelo desenho novo — quatro galerias, quick 261213-2vu):* **Entrega 4 — Portfólio.** Portfólio com etapas (nome, imagens, descrição), ligado a um evento ou
  solto (processo de um desenho). Montar → prévia no modelo do protótipo → Publicar / Tirar do site.
  Página pública em `/previa/portfolio` até o site completo voltar à raiz (~10/12). Segunda exceção da
  cerca `tests/unit/site-isolamento.test.ts`, que só lê o publicado.

## Desenho novo do portfólio (Theo, 13/12/2026)

Combinado no chat em 13/12/2026; feito na quick 261213-2vu (`.planning/quick/261213-2vu-portf-lio-em-quatro-galerias-oficinas-au/`).

- **D-01** Sai o desenho por etapas; ficam **quatro galerias**: Oficinas, Aulas, Pinturas, Peças.
- **D-02** Gestão em item próprio do menu lateral, "Portfólio", depois de Agenda (`/gestao/portfolio`); no celular, pelo Início — nunca na barra de baixo.
- **D-03** Álbum com tipo oficina | aula | pinturas | pecas. Oficina: vários, com evento `avulsa` opcional (um álbum por evento), removível. Aula: um por turma. Pinturas e Peças: um cada, criado na primeira vez.
- **D-04** "Mostrar no site" nasce desligado; nenhum texto de aviso junto do interruptor (decisão do Theo).
- **D-05** Capa = a foto marcada, senão a mais recente.
- **D-06** Várias fotos de uma vez (câmera ou galeria), legenda opcional (até 300), data da foto (padrão hoje), remover com confirmação.
- **D-07** Ordem pela data da foto, da mais nova; Aulas com cabeçalho por mês.
- **D-08** Site em `/previa/portfolio` (noindex): os quatro cartões, listas de Oficinas e Aulas, álbum por uuid, Pinturas, Peças. Link "Portfólio" na barra de cima a partir de 1200 px e no rodapé do site completo; nenhum link na raiz em construção.
- **D-09** Byte público em `/api/portfolio/fotos/[id]`, só de álbum ligado (404 senão).
- **D-10** Leitura pública é a segunda exceção nomeada da cerca do site (`lib/portfolio/publico/consultas.ts`).
- **D-11** Álbum aparece só ligado E com foto; cartão de seção só com algum álbum visível.
- **D-12** Migração aditiva `0040_portfolio` + `/api/health/portfolio`.
- **D-13** Demonstração local com imagens sintéticas; e2e de um arquivo.
