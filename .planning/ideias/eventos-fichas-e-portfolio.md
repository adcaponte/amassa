# Ideia: fichas de evento, evento lançado pela ficha e portfólio

Estado (11/12/2026, noite, depois da 261211-jgz): **entrega 1 NO AR; entrega 2 publicada hoje (push `7b4b9c9..10d4d6b`, run `48837321922` pendente quando medido); entrega 3 (baixa do evento) feita no `main` local, NÃO publicada (quick 261211-jgz).** Entrega 3: migração `0039_baixa-de-eventos` (automática pelo detector) aplicada só no banco LOCAL; `npm run verificar` exit 0 (166 arquivos, 3717 testes); e2e `--grep "baixa do evento"` 87 passed (depois de corrigir o auxiliar em `7ade482`); `curl …/api/health/baixa-eventos` = 404. Falta o "pode" do Theo para o push; depois, a entrega 4.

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
- **Etapas do portfólio:** sempre "Adicionar etapa" → nome da etapa (livre), imagens (uma ou mais — ex.:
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
- **Entrega 4 — Portfólio.** Portfólio com etapas (nome, imagens, descrição), ligado a um evento ou
  solto (processo de um desenho). Montar → prévia no modelo do protótipo → Publicar / Tirar do site.
  Página pública em `/previa/portfolio` até o site completo voltar à raiz (~10/12). Segunda exceção da
  cerca `tests/unit/site-isolamento.test.ts`, que só lê o publicado.
