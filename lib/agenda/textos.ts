// Frases pt-BR da Agenda — verbatim da UI-SPEC (05-UI-SPEC.md §Copywriting Contract). Zero import:
// nenhuma linha alcança React, Next, drizzle-orm, pg ou `@/db`. Os planos seguintes acrescentam aqui
// as frases dos seus caminhos; nenhuma frase da Agenda mora dentro de componente.

export const TITULO_AGENDA = "Agenda";

// Semana e cartão de evento.
export const FRASE_NADA_MARCADO = "nada marcado";
export const ROTULO_SEMANA_ANTERIOR = "Semana anterior";
export const ROTULO_PROXIMA_SEMANA = "Próxima semana";
export const ROTULO_DIA_TODO = "dia todo";
export const ROTULO_CANCELADA = "cancelada";

// A sub-linha do cartão: o TIPO sempre escrito (a cor da borda é decorativa — UI-D12) + o fim.
export function subLinhaDoCartao(tipo: "turma" | "avulsa" | "fechado" | "contratado", fim: string | null): string {
  if (tipo === "fechado" || fim === null) {
    return "Fechado · o dia todo";
  }
  if (tipo === "contratado") {
    return `${ROTULO_EVENTO_CONTRATADO} · até ${fim}`;
  }
  return tipo === "turma" ? `Turma fixa · até ${fim}` : `Oficina · até ${fim}`;
}

// "{n} / {vagas}" na terceira coluna do cartão.
export function ocupacaoDoCartao(inscritos: number, vagas: number): string {
  return `${inscritos} / ${vagas}`;
}

// Folha do evento.
export const ROTULO_FECHAR = "Fechar";
export const ROTULO_PRONTO = "Pronto";
export const ROTULO_TURMA_FIXA = "Turma fixa";
export const ROTULO_AULA_AVULSA = "Aula ou oficina avulsa";
// Quick 261211-guo (D-04): "Evento contratado", nunca "evento fechado" (a Agenda já tem "dia fechado").
export const ROTULO_EVENTO_CONTRATADO = "Evento contratado";

export function tituloQuemVem(inscritos: number, vagas: number): string {
  return `Quem vem · ${inscritos} de ${vagas}`;
}

export const FRASE_NINGUEM_INSCRITO = "Ninguém inscrito ainda.";

export const DICA_FIM_TURMA =
  "Turma fixa: o pagamento é a mensalidade do mês (aparece ao lado do nome). Quem vem repor não paga de novo. Aula experimental é cobrada ou não na hora de colocar a pessoa.";
export const DICA_FIM_OFICINA =
  "Oficina avulsa: cada inscrição é paga à parte — o que falta aparece em “Receber”.";

// Presença — o segmentado "Veio · Faltou".
export const ROTULO_VEIO = "Veio";
export const ROTULO_FALTOU = "Faltou";

export function rotuloPresencaDe(nome: string): string {
  return `Presença de ${nome}`;
}

// Tags da linha de inscrito.
export const TAG_REPOSICAO = "reposição";
export const TAG_EXPERIMENTAL = "experimental";

// Erros (Copywriting → Erros).
export const TITULO_ERRO = "Algo não funcionou.";
export const ROTULO_TENTAR_DE_NOVO = "Tentar de novo";
export const FRASE_ERRO_CARREGAR_AGENDA =
  "Não deu para carregar a agenda. Verifique a internet e tente de novo.";
export const FRASE_ERRO_CARREGAR_AULA =
  "Não deu para carregar esta aula. Verifique a internet e tente de novo.";
export const FRASE_LANCAMENTO_NAO_EXISTE =
  "Esse lançamento não existe mais — talvez tenha sido removido em outro celular.";
export const FRASE_DATA_CANCELADA = "Esta data foi cancelada — a tela foi atualizada.";
// D-17: um dos três itens do sistema sumiu do Catálogo (só acontece apagando à mão no banco — o
// gatilho `travar_item_do_sistema` recusa pela aplicação).
export const FRASE_ITENS_DA_AGENDA_SUMIRAM =
  "Os itens da Agenda sumiram do Catálogo. Fale com o Theo — a migração 0026 cria os três.";

export function fraseFalhaAoMarcarPresenca(nome: string): string {
  return `Não deu para marcar a presença de ${nome}. Toque de novo.`;
}

// A frase genérica do servidor quando a presença não grava — a tela troca pela frase com o nome.
export const FRASE_FALHA_PRESENCA_GENERICA =
  "Não deu para marcar a presença. Verifique a internet e tente de novo.";

// A recusa do servidor (data cancelada em outro celular, inscrição tirada) que chega com a folha já
// fechada — o toast precisa dizer DE QUEM era a marcação (CR-02/WR-02 da revisão B).
export function fraseRecusaNaLinha(nome: string, motivo: string): string {
  return `${nome}: ${motivo}`;
}

// Folha "Lançar na agenda" (05-UI-SPEC.md §"Folha "Lançar na agenda"", §Copywriting → Ações,
// Rótulos, Erros, Toasts). Os tipos chegam aos poucos: avulsa e fechado aqui (plano 03), turma no
// plano 06 e uso livre no plano 09 — cada um com o formulário inteiro, nunca uma pílula sem destino.
export const TITULO_LANCAR_NA_AGENDA = "Lançar na agenda";
export const ROTULO_HOJE = "Hoje";
export const ROTULO_LANCAR_NO_DIA = "lançar";

export function rotuloLancarNoDia(diaDaSemana: string, diaMes: string): string {
  return `Lançar em ${diaDaSemana}, ${diaMes}`;
}

export const ARIA_O_QUE_LANCAR = "O que lançar";
export const ROTULO_FECHADO_BLOQUEIO = "Fechado / bloqueio";
export const ROTULO_VOLTAR = "Voltar";

// O botão de gravar diz o que vai acontecer (UI-D9) — e, enquanto grava, o "…ndo…".
export const ROTULO_LANCAR_AULA = "Lançar aula";
export const ROTULO_FECHAR_O_DIA = "Fechar o dia";
export const ROTULO_LANCANDO = "Lançando…";
export const ROTULO_FECHANDO = "Fechando…";

// Rótulos, padrões e dicas dos campos.
export const ROTULO_NOME = "Nome";
export const PLACEHOLDER_NOME_AULA = "ex.: Oficina de pintura em biscoito";
export const ROTULO_DATA = "Data";
export const ROTULO_COMECA = "Começa";
export const ROTULO_TERMINA = "Termina";
export const ROTULO_VAGAS = "Vagas";
export const VAGAS_PADRAO = "8";
export const ROTULO_PRECO_POR_PESSOA = "Preço por pessoa (R$)";
export const ROTULO_MOSTRAR_NO_SITE = "Mostrar no calendário público do site";
export const ROTULO_MOTIVO = "Motivo";
export const PLACEHOLDER_MOTIVO = "ex.: feriado";
export const DICA_MOTIVO = "não aparece no site — lá o dia aparece só como fechado";
export const DICA_TIPO_AULA = "Uma data, com vagas e preço por pessoa. Material incluso.";
export const DICA_TIPO_FECHADO =
  "Fecha o dia: feriado, viagem, queima grande. No site o dia aparece só como “fechado”, sem o motivo.";

// Erros de campo — embaixo do campo, nunca em toast.
export const FRASE_NOME_DA_AULA = "Dê um nome à aula ou oficina.";
export const FRASE_NOME_LONGO = "O nome pode ter até 120 caracteres.";
export const FRASE_HORARIO_VAZIO = "Diga a hora de começo e de fim.";
export const FRASE_FIM_ANTES_DO_COMECO = "O fim precisa ser depois do começo.";
export const FRASE_PRECO_POR_PESSOA = "Diga o preço por pessoa — por exemplo, 120 ou 37,50.";
export const FRASE_VAGAS = "Vagas: um número inteiro de 1 a 999.";
export const FRASE_ESCOLHA_A_DATA = "Escolha a data.";
export const FRASE_MOTIVO_VAZIO = "Diga o motivo do fechamento.";
export const FRASE_MOTIVO_LONGO = "O motivo pode ter até 120 caracteres.";
export const FRASE_FALHA_AO_LANCAR =
  "Não deu para lançar. Nada foi gravado — verifique a internet e tente de novo.";
// WR-06 (revisão B): a resposta não chegou — a tela não sabe se gravou, então não diz "nada foi gravado".
// Tocar de novo é seguro: o mesmo envio não lança duas vezes (`lib/agenda/envios.ts`).
export const FRASE_SEM_RESPOSTA_AO_LANCAR =
  "A resposta não chegou. Verifique a internet e toque de novo — se já tinha sido gravado, não sai repetido.";

// D-13: dia fechado avisa e NÃO bloqueia — o botão de gravar não muda, o servidor não recusa.
export function avisoDiaFechado(motivo: string): string {
  return `Este dia está fechado: ${motivo}. Dá para lançar mesmo assim.`;
}

export function avisoDiaComLancamentos(lancamentos: number): string {
  if (lancamentos === 1) {
    return "Este dia já tem 1 lançamento. Ele não é cancelado sozinho — as datas de turma aparecem com “dia fechado” para você cancelar com um toque.";
  }
  return `Este dia já tem ${lancamentos} lançamentos. Eles não são cancelados sozinhos — as datas de turma aparecem com “dia fechado” para você cancelar com um toque.`;
}

// Toasts do lançamento.
export const TOAST_LANCADO = "Lançado na agenda.";

export function toastDiaFechado(diaMes: string): string {
  return `Dia ${diaMes} fechado.`;
}

// Cancelar esta data / desfazer (05-UI-SPEC.md §Confirmações, §Toasts; decisão E29 do plano 03).
export const FRASE_FALHA_AO_CANCELAR =
  "Não deu para cancelar a data. Verifique a internet e tente de novo.";
export const ROTULO_CANCELAR_DATA = "Cancelar esta data";
export const ROTULO_DESFAZER_CANCELAMENTO = "Desfazer cancelamento";
export const ROTULO_CANCELANDO = "Cancelando…";
export const ROTULO_DESFAZENDO = "Desfazendo…";
export const ROTULO_MANTER_A_DATA = "Manter a data";
export const ROTULO_DESFAZER = "Desfazer";

export function tituloConfirmarCancelarData(diaDaSemana: string, diaMes: string): string {
  return `Cancelar a aula de ${diaDaSemana}, ${diaMes}?`;
}

function frasePresencasPerdidas(presencas: number): string {
  return presencas === 1
    ? "1 presença já marcada nesta data se perde."
    : `As ${presencas} presenças já marcadas nesta data se perdem.`;
}

export function corpoConfirmarCancelarTurma(presencas: number): string {
  return `Cancelada pelo ateliê não conta falta para ninguém. ${frasePresencasPerdidas(presencas)} A data fica riscada e dá para desfazer o cancelamento — mas as presenças não voltam.`;
}

// A oficina: as inscrições ainda não lançadas saem de "A receber"; e, se já havia presença
// marcada, ela também se perde (diz o que será perdido — CLAUDE.md §Exclusão).
export function corpoConfirmarCancelarOficina(inscricoesAReceber: number, presencas: number): string {
  const partes = ["A data fica riscada e sai do site."];
  if (inscricoesAReceber === 1) {
    partes.push("1 inscrição ainda não lançada sai de “Receber”.");
  } else if (inscricoesAReceber > 1) {
    partes.push(`${inscricoesAReceber} inscrições ainda não lançadas saem de “Receber”.`);
  }
  if (presencas > 0) {
    partes.push(`${frasePresencasPerdidas(presencas)} Desfazer o cancelamento não as devolve.`);
  }
  partes.push("Quem já pagou continua no Financeiro — devolução se resolve lá.");
  return partes.join(" ");
}

export const TOAST_CANCELADA_TURMA =
  "Data cancelada pelo ateliê: não conta falta para ninguém. Combine a reposição marcando uma data extra.";
export const TOAST_CANCELADA_OFICINA =
  "Data cancelada. Quem já pagou continua no Financeiro — devolução se resolve lá.";
export const TOAST_DATA_VOLTOU = "A data voltou para a agenda.";
// Decisão E29 (a UI-SPEC não fixa): o "Desfazer" do toast falhou.
export const FRASE_FALHA_AO_DESFAZER =
  "Não deu para desfazer. A data continua cancelada — use “Desfazer cancelamento” na folha.";
export const FRASE_FALHA_AO_DESFAZER_CANCELAMENTO =
  "Não deu para desfazer o cancelamento. Verifique a internet e tente de novo.";
export const FRASE_FECHADO_NAO_SE_CANCELA = "O dia fechado não se cancela — use “Tirar o bloqueio”.";

// Folha do fechado e "Tirar o bloqueio" (05-UI-SPEC.md §"Folha do fechado", §Confirmações).
export function subTituloDoFechado(diaDaSemana: string, diaMes: string): string {
  return `Fechado · ${diaDaSemana}, ${diaMes} · o dia todo`;
}

export const DICA_FOLHA_FECHADO =
  "Dia fechado: aparece como “fechado” no site, sem o motivo. Quem lançar algo neste dia vê um aviso.";
export const ROTULO_TIRAR_BLOQUEIO = "Tirar o bloqueio";
export const ROTULO_TIRANDO_BLOQUEIO = "Tirando…";
export const ROTULO_VOLTAR_A_AGENDA = "Voltar à agenda";
export const ROTULO_MANTER_FECHADO = "Manter fechado";

export function tituloConfirmarTirarBloqueio(diaMes: string): string {
  return `Tirar o bloqueio de ${diaMes}?`;
}

export const CORPO_CONFIRMAR_TIRAR_BLOQUEIO =
  "O dia volta a aparecer aberto no site. O que está marcado nele não muda.";
export const FRASE_JA_REMOVIDO = "Isso já tinha sido removido.";
export const FRASE_FALHA_AO_TIRAR_BLOQUEIO =
  "Não deu para tirar o bloqueio. Verifique a internet e tente de novo.";

export function toastBloqueioTirado(diaMes: string): string {
  return `Bloqueio de ${diaMes} tirado.`;
}

// A barra e a vista do mês (05-UI-SPEC.md §"Aba Agenda — Mês", §Copywriting → Ações, UI-D2).
export const ROTULO_MES_ANTERIOR = "Mês anterior";
export const ROTULO_PROXIMO_MES = "Próximo mês";
export const ARIA_VER_AGENDA_POR = "Ver a agenda por";
export const ROTULO_VISTA_SEMANA = "Semana";
export const ROTULO_VISTA_MES = "Mês";
export const CABECALHO_DOS_DIAS_DO_MES = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"] as const;
export const LEGENDA_TURMA_FIXA = "Turma fixa";
export const LEGENDA_USO_LIVRE = "Uso livre";
export const DICA_DO_MES = "Toque num dia para abrir a semana dele.";
export const FRASE_MES_VAZIO = "Nada marcado neste mês.";

// As abas da Agenda (05-UI-SPEC.md §Ações; UI-D1) — "Números" entrou no plano 14; "No site" entra no 15.
export const ARIA_PARTES_DA_AGENDA = "Partes da Agenda";
export const ROTULO_ABA_AGENDA = "Agenda";
export const ROTULO_ABA_PESSOAS = "Pessoas";
export const ROTULO_ABA_RECEBER = "Receber";
export const ROTULO_ABA_NUMEROS = "Números";
export const ROTULO_ABA_SITE = "No site";
// Quick 261211-fa2 (D-01): as fichas de evento. O resto dos textos da aba mora em `textos-fichas.ts`.
export const ROTULO_ABA_FICHAS = "Fichas";

// A aba "No site" (05-UI-SPEC.md §"Aba No site", §Estados vazios; UI-D18, D-11).
export const DICA_NO_SITE =
  "Assim a agenda aparece no site. Só aulas e oficinas marcadas como públicas, sem nome de ninguém e sem reserva pela internet. O uso livre é um texto com “consulte disponibilidade”. O site se atualiza sozinho poucos minutos depois de cada mudança feita aqui.";
// Quick 261123-w5l (23/11/2026): enquanto a raiz do site é a tela em construção, o calendário público
// não aparece para quem chega pelo endereço do site — só em /previa. Esta linha evita achar que uma
// oficina foi publicada. Some quando o site completo voltar para a raiz.
export const AVISO_SITE_EM_CONSTRUCAO =
  "O site está em modo construção: o calendário público só aparece em /previa.";
export const FRASE_NO_SITE_VAZIO =
  "Nenhuma aula ou oficina pública de hoje em diante — o site mostra o texto abaixo, sem calendário. Marque “Mostrar no calendário público do site” ao lançar para ela aparecer.";

// "Receber" sem contador com 0; " · {N}" com 1 ou mais (UI E15·zero-one-many). Até 05/10/2026 era
// "A receber" — "A receber · 9" não cabia numa linha a 375 px (D-12, Fase 06.5).
export function rotuloDaAbaReceber(quantos: number): string {
  return quantos > 0 ? `${ROTULO_ABA_RECEBER} · ${quantos}` : ROTULO_ABA_RECEBER;
}

// A aba Pessoas (05-UI-SPEC.md §"Aba Pessoas", §Estados vazios; D-01). As frases do formulário, da
// busca e do homônimo moram em `lib/clientes/textos.ts` — o cadastro é transversal.
export const TITULO_PESSOAS = "Pessoas";
export const ROTULO_MAIS_PESSOA = "+ Pessoa";
export const ROTULO_ABRIR = "Abrir";

export function ariaAbrirFicha(nome: string): string {
  return `Abrir a ficha de ${nome}`;
}

export const FRASE_VAZIO_PESSOAS_TITULO = "Ninguém cadastrado ainda.";
export const FRASE_VAZIO_PESSOAS_CORPO =
  "Cadastre a primeira pessoa — ela aparece também em Cadastros → Clientes.";
export const DICA_PESSOAS =
  "É o cadastro de clientes do ateliê — o mesmo de Cadastros → Clientes. As vendas que a Agenda cria ficam ligadas à pessoa.";

// A ficha da pessoa (05-UI-SPEC.md §"Ficha da pessoa", §"Ficha da pessoa — linhas de leitura"). Os
// quadros "A REPOR"/"A RECEBER" entram nos planos 08 e 11; as "Turmas fixas", no fim deste arquivo (07).
export const ROTULO_SEM_TELEFONE = "sem telefone";
export const ROTULO_EDITAR = "Editar";
export const TITULO_ULTIMAS_VINDAS = "Últimas vindas";
export const FRASE_AINDA_NAO_VEIO = "Ainda não veio.";
export const TAG_VEIO = "veio";
export const TAG_FALTOU = "faltou";
export const FRASE_ERRO_CARREGAR_FICHA =
  "Não deu para carregar esta ficha. Verifique a internet e tente de novo.";

export function linhaDeVinda(diaMes: string, titulo: string): string {
  return `${diaMes} · ${titulo}`;
}
// O título da ficha quando a leitura falhou sem que a tela soubesse quem é (link direto).
export const TITULO_FICHA = "Ficha da pessoa";

// Vagas (AGE-11): os quatro rótulos do protótipo (linha 277), usados pelo calendário do site (plano
// 15). Zero ou negativo é "esgotado" — e mesmo assim dá para colocar alguém (lista cheia só avisa).
export const ROTULO_ESGOTADO = "esgotado";
export const ROTULO_ULTIMA_VAGA = "última vaga";

export function rotuloUltimasVagas(restantes: number): string {
  return `últimas ${restantes} vagas`;
}

export function rotuloNVagas(restantes: number): string {
  return `${restantes} vagas`;
}

// O seletor de pessoa (05-UI-SPEC.md §"Seletor de pessoa" — UI-D5, confirmada pelo dono). O mesmo
// seletor serve ao "Colocar alguém" da folha do evento e ao "Quem" do uso livre (plano 09).
export const ROTULO_COLOCAR_ALGUEM = "Colocar alguém";
export const PLACEHOLDER_BUSCAR_PELO_NOME = "Buscar pelo nome";
export const ROTULO_GRUPO_A_REPOR = "Tem aula a repor";
export const ROTULO_GRUPO_INSCREVER = "Inscrever";
export const ROTULO_GRUPO_EXPERIMENTAL = "Aula experimental / avulsa";
export const ROTULO_GRUPO_PESSOAS = "Pessoas";

// O grupo do contexto: na oficina, "Inscrever"; em data de turma, "Aula experimental / avulsa"; sem
// data (o "Quem" do uso livre), "Pessoas".
export function rotuloDoGrupoDoSeletor(tipoDoEvento: "turma" | "avulsa" | "fechado" | "contratado" | null): string {
  if (tipoDoEvento === "avulsa") {
    return ROTULO_GRUPO_INSCREVER;
  }
  if (tipoDoEvento === "turma") {
    return ROTULO_GRUPO_EXPERIMENTAL;
  }
  return ROTULO_GRUPO_PESSOAS;
}

export const FRASE_DIGITE_PARA_BUSCAR = "Digite para buscar.";
export const FRASE_NINGUEM_CADASTRADO_NO_SELETOR = "Ninguém cadastrado ainda. Digite o nome para cadastrar.";
// Backstop E8·overflow (decisão do plano 05): a última linha de um grupo que passou do teto.
export const FRASE_HA_MAIS_PESSOAS = "Há mais pessoas com esse nome — continue digitando.";
export const FRASE_ERRO_CARREGAR_PESSOAS =
  "Não deu para carregar a lista de pessoas. Verifique a internet e tente de novo.";

export function rotuloCadastrarTexto(texto: string): string {
  return `Cadastrar “${texto}”`;
}

// Colocar alguém numa oficina (AGE-10, AGE-12): a faixa de confirmação, o botão e o aviso de lista
// cheia (UI-D16 — âmbar, nunca vermelho: avisa e não bloqueia).
export function faixaInscricaoNaOficina(nome: string, valor: string): string {
  return `${nome} entra como inscrição de ${valor} — vai para “Receber”.`;
}

export const ROTULO_COLOCAR_NA_LISTA = "Colocar na lista";
export const ROTULO_COLOCANDO = "Colocando…";
export const AVISO_LISTA_CHEIA = "A lista já está cheia — dá para colocar mesmo assim, é só um aviso.";
export const TOAST_INSCRITO_NA_OFICINA = "Inscrito. A inscrição foi para “Receber”.";
export const FRASE_FALHA_AO_COLOCAR = "Não deu para colocar na lista. Verifique a internet e tente de novo.";

export function fraseJaEstaNaLista(nome: string): string {
  return `${nome} já está nesta lista — a tela foi atualizada.`;
}

// Tirar da lista (05-UI-SPEC.md §Confirmações "Tirar da lista", §Toasts; D-08, UI-D14).
export const ROTULO_TIRAR_DA_LISTA_LINK = "tirar da lista";
export const ROTULO_TIRAR_DA_LISTA = "Tirar da lista";
export const ROTULO_TIRANDO_DA_LISTA = "Tirando…";
export const ROTULO_MANTER_NA_LISTA = "Manter na lista";
export const CORPO_TIRAR_INSCRICAO_DA_LISTA = "A inscrição sai desta data e de “Receber”.";
export const FRASE_FALHA_AO_TIRAR_DA_LISTA =
  "Não deu para tirar da lista. Verifique a internet e tente de novo.";
// IN-02 da revisão A: recusas de REGRA, não de rede — dizem o que fazer, nunca "verifique a internet".
export const FRASE_ALUNO_SAI_PELA_FICHA =
  "Aluno da turma não sai pela lista da data: abra a ficha da pessoa, em Pessoas, e use “Sair da turma”.";
export const FRASE_OFICINA_SO_EM_AULA_AVULSA =
  "Só uma aula avulsa com preço recebe inscrição de oficina. A tela foi atualizada.";

export function ariaTirarDaLista(nome: string): string {
  return `Tirar ${nome} da lista`;
}

export function tituloConfirmarTirarDaLista(nome: string): string {
  return `Tirar ${nome} da lista?`;
}

export function toastSaiuDaLista(nome: string): string {
  return `${nome} saiu da lista.`;
}

// D-08 verbatim: a Agenda nunca devolve dinheiro — a venda ativa só se desfaz no Caixa.
export function fraseInscricaoJaVirouVenda(numero: number): string {
  return `Esta inscrição já virou a venda nº ${numero}. Para devolver, cancele a venda no Caixa.`;
}

// UI-D14: no lugar do "tirar da lista", quando a inscrição já é uma venda não cancelada.
export function fraseJaVirouVenda(numero: number): string {
  return `Já virou a venda nº ${numero} — para devolver, cancele a venda no Caixa.`;
}

export const ROTULO_VER_NO_CAIXA = "ver no Caixa";

// Turma fixa — lançar (05-UI-SPEC.md §"Folha "Lançar na agenda"", §"Rótulos e dicas de campo",
// §Toasts; AGE-03, D-13, UI-D10). O número de semanas e o vencimento têm padrão; o preço, nunca
// (AGE-17: nenhum preço no código).
export const ROTULO_LANCAR_TURMA = "Lançar turma";
export const PLACEHOLDER_NOME_TURMA = "ex.: Torno à noite";
export const ROTULO_DIA_DA_SEMANA = "Dia da semana";
export const ROTULO_PRIMEIRA_AULA = "Primeira aula a partir de";
export const ROTULO_MENSALIDADE = "Mensalidade (R$)";
export const ROTULO_SEMANAS = "Marcar quantas semanas";
export const SEMANAS_PADRAO = "8";
export const ROTULO_VENCIMENTO = "Mensalidade vence dia";
export const VENCIMENTO_PADRAO = "10";
export const DICA_VENCIMENTO = "de 1 a 28 — todo mês tem esses dias";
export const DICA_TIPO_TURMA =
  "Cria a turma e já marca as próximas semanas (você escolhe quantas; dá para estender depois, na folha da turma). Os alunos entram depois, pela ficha de cada um, em Pessoas.";

export const FRASE_NOME_DA_TURMA = "Dê um nome à turma.";
export const FRASE_MENSALIDADE = "Diga a mensalidade — por exemplo, 320 ou 320,50.";
export const FRASE_SEMANAS = "Semanas: um número de 1 a 52.";
export const FRASE_VENCIMENTO = "O vencimento precisa ser um dia de 1 a 28.";
// Decidido sem o dono (a UI-SPEC não fixa): o `Select` sempre tem um dia, então só chamada forjada vê.
export const FRASE_DIA_DA_SEMANA = "Escolha o dia da semana.";

// O aviso D-13 da folha, ANTES de gravar: gerar não pula nem cancela dia fechado. Concordância de
// verdade (a UI-SPEC escreve "{k} das datas cai … Elas são marcadas" para qualquer k).
export function avisoTurmaEmDiaFechado(diasMes: readonly string[]): string {
  if (diasMes.length === 1) {
    return `1 das datas cai em dia fechado (${diasMes[0]}). Ela é marcada mesmo assim, com a etiqueta “dia fechado”.`;
  }
  return `${diasMes.length} das datas caem em dias fechados (${diasMes.join(", ")}). Elas são marcadas mesmo assim, com a etiqueta “dia fechado”.`;
}

// Decisão do backstop E29 long-text (plano 06): o toast de lançar turma, com a concordância certa.
export function toastTurmaLancada(aulas: number, diasMesFechados: readonly string[]): string {
  const base = aulas === 1 ? "Turma lançada, com a próxima aula." : `Turma lançada, com as próximas ${aulas} aulas.`;
  if (diasMesFechados.length === 0) {
    return base;
  }
  if (aulas === 1) {
    return `${base} Ela cai num dia fechado (${diasMesFechados[0]}) e está marcada com “dia fechado”.`;
  }
  if (diasMesFechados.length === 1) {
    return `${base} Uma delas cai num dia fechado (${diasMesFechados[0]}) e está marcada com “dia fechado”.`;
  }
  return `${base} ${diasMesFechados.length} delas caem em dias fechados (${diasMesFechados.join(", ")}) e estão marcadas com “dia fechado”.`;
}

// A data de turma num dia fechado (D-13): a tag do cartão e a caixa do topo da folha da data, com o
// "Cancelar esta data" DENTRO dela. Cancelar continua sendo um toque do gestor.
export const TAG_DIA_FECHADO = "dia fechado";

export function caixaDataDeTurmaEmDiaFechado(motivo: string): string {
  return `Este dia está fechado: ${motivo}. Se a aula não vai acontecer, cancele esta data.`;
}

// A folha da turma (05-UI-SPEC.md §"Folha da turma (D-03 — o protótipo não tem)", §Confirmações
// "Desativar turma", §Toasts; UI-D25). Decisões dos backstops E11 e E28 (plano 06): o plural do
// sub-título ("1 aluno"), o título "Alunos ({n})" e o erro de uma confirmação DENTRO do diálogo.
export const ROTULO_ABRIR_A_TURMA = "Abrir a turma";
export const ROTULO_VOLTAR_A_DATA = "Voltar à data";
export const ROTULO_SALVAR_TURMA = "Salvar turma";
export const ROTULO_SALVANDO = "Salvando…";

export function subTituloDaTurma({
  quando,
  alunos,
  vagas,
  publica,
  desativadaEm,
}: {
  // "toda terça, 19:00 às 21:00" (`rotuloDaTurmaNaGestao`).
  quando: string;
  alunos: number;
  vagas: number;
  publica: boolean;
  // "dd/mm" da desativação, ou `null` com a turma ativa.
  desativadaEm: string | null;
}): string {
  const partes = [`Turma fixa · ${quando}`, alunos === 1 ? `1 aluno de ${vagas} vagas` : `${alunos} alunos de ${vagas} vagas`];
  if (publica && desativadaEm === null) {
    partes.push("no site");
  }
  if (desativadaEm !== null) {
    partes.push(`desativada em ${desativadaEm}`);
  }
  return partes.join(" · ");
}

export function linhaDiaDaSemanaDaTurma(dia: string): string {
  return `Dia da semana: ${dia}`;
}

export const DICA_DIA_DA_SEMANA_FIXO = "Para mudar o dia, desative esta turma e lance outra.";

export function dicaAoEditarTurma(proximoMes: string, mesAtual: string): string {
  return `Horário, vagas e público valem para as datas a partir de amanhã. A mensalidade nova vale a partir de ${proximoMes} — a de ${mesAtual} já nasceu e não muda.`;
}

export const TITULO_DATAS_DA_TURMA = "Datas";

export function linhaDatasMarcadas(diaDaSemana: string, diaMes: string, futuras: number): string {
  const contagem = futuras === 1 ? "1 data daqui para frente" : `${futuras} datas daqui para frente`;
  return `Marcada até ${diaDaSemana}, ${diaMes} · ${contagem}`;
}

export const FRASE_NENHUMA_DATA_FUTURA = "Nenhuma data marcada daqui para frente.";
export const ROTULO_MARCAR_MAIS = "Marcar mais";
export const ROTULO_SEMANAS_DO_MARCAR_MAIS = "semanas";
export const ROTULO_MARCAR_MAIS_SEMANAS = "Marcar mais semanas";
export const ROTULO_MARCANDO = "Marcando…";
export const DICA_MARCAR_MAIS = "Os alunos da turma entram nas datas novas.";

export function tituloAlunos(alunos: number): string {
  return `Alunos (${alunos})`;
}

export const FRASE_NENHUM_ALUNO = "Nenhum aluno ainda. Os alunos entram pela ficha de cada pessoa, em Pessoas.";

export const ROTULO_DESATIVAR_TURMA = "Desativar turma";
export const ROTULO_DESATIVANDO = "Desativando…";
export const ROTULO_MANTER_TURMA = "Manter turma";

export function tituloConfirmarDesativarTurma(nome: string): string {
  return `Desativar ${nome}?`;
}

// "As {n} datas daqui para frente saem da agenda e do site, junto com as inscrições delas ({r}
// reposições marcadas voltam a ser crédito). …" — sem reposição, sem o parêntese; plural de verdade.
// WR-04 (revisão da Fase 5): e diz o resto que some com as inscrições — cobranças ainda sem venda,
// presenças marcadas e faltas com direito a repor (crédito da pessoa). Sem nada disso, a frase é a de antes.
export function corpoConfirmarDesativarTurma(perdas: {
  datas: number;
  reposicoes: number;
  cobrancas: number;
  presencas: number;
  creditos: number;
}): string {
  const { datas, reposicoes } = perdas;
  const parentese =
    reposicoes === 0
      ? ""
      : reposicoes === 1
        ? " (1 reposição marcada volta a ser crédito)"
        : ` (${reposicoes} reposições marcadas voltam a ser crédito)`;
  const datasQueSaem =
    datas === 0
      ? "Nenhuma data daqui para frente está marcada."
      : datas === 1
        ? `A data daqui para frente sai da agenda e do site, junto com as inscrições dela${parentese}.`
        : `As ${datas} datas daqui para frente saem da agenda e do site, junto com as inscrições delas${parentese}.`;
  const junto: string[] = [];
  if (perdas.cobrancas > 0) {
    junto.push(
      perdas.cobrancas === 1
        ? "1 cobrança dessas datas ainda sem venda some junto"
        : `${perdas.cobrancas} cobranças dessas datas ainda sem venda somem junto`,
    );
  }
  if (perdas.presencas > 0) {
    junto.push(
      perdas.presencas === 1 ? "1 presença já marcada se perde" : `${perdas.presencas} presenças já marcadas se perdem`,
    );
  }
  if (perdas.creditos > 0) {
    junto.push(
      perdas.creditos === 1
        ? "1 falta com direito a repor deixa de valer como crédito"
        : `${perdas.creditos} faltas com direito a repor deixam de valer como crédito`,
    );
  }
  const alemDisso =
    junto.length === 0
      ? ""
      : ` ${junto.length === 1 ? junto[0] : `${junto.slice(0, -1).join(", ")} e ${junto[junto.length - 1]}`}.`;
  return `${datasQueSaem}${alemDisso} O que já aconteceu fica, e as mensalidades já nascidas continuam em “Receber”. Não dá para reativar.`;
}

// WR-03 (revisão B): idem, na confirmação de "Cancelar esta data".
export const FRASE_PERDAS_DA_DATA_MUDARAM =
  "Algo mudou nesta data enquanto a tela estava aberta. Confira o que se perde e confirme de novo.";

// WR-04: o servidor recontou sob a trava e algo cresceu desde que a confirmação abriu.
export const FRASE_PERDAS_DA_TURMA_MUDARAM =
  "Algo mudou nessas datas enquanto a tela estava aberta. Confira o que sai e confirme de novo.";

export const TOAST_TURMA_SALVA = "Turma salva.";

export function toastDatasNovas(datas: number, ateDiaMes: string): string {
  return datas === 1
    ? `1 data nova marcada, até ${ateDiaMes}.`
    : `${datas} datas novas marcadas, até ${ateDiaMes}.`;
}

export const TOAST_TURMA_DESATIVADA = "Turma desativada. As datas que já aconteceram continuam na agenda.";

export const FRASE_ERRO_CARREGAR_TURMA =
  "Não deu para carregar esta turma. Verifique a internet e tente de novo.";
export const FRASE_FALHA_AO_SALVAR_TURMA = "Não deu para salvar a turma. Verifique a internet e tente de novo.";
export const FRASE_FALHA_AO_MARCAR_SEMANAS =
  "Não deu para marcar mais semanas. Verifique a internet e tente de novo.";
export const FRASE_FALHA_AO_DESATIVAR_TURMA =
  "Não deu para desativar a turma. Verifique a internet e tente de novo.";
export const FRASE_TURMA_JA_DESATIVADA = "Esta turma já foi desativada — a tela foi atualizada.";

export function fraseDesativarComVendaAtiva(diaMes: string, numero: number): string {
  return `A data de ${diaMes} tem uma inscrição que já virou a venda nº ${numero}. Cancele a venda no Caixa antes de desativar a turma.`;
}

// Turmas fixas na ficha da pessoa — entrar e sair da turma (AGE-07; 05-UI-SPEC.md §"Ficha da pessoa —
// linhas de leitura", §Confirmações "Sair da turma", §Toasts). As frases que a UI-SPEC não fixa são
// decisões do plano 07 (o terceiro toast de entrada, o de "a mensalidade já existia", o corpo de sair
// com 0 ou 1 aula e sem mensalidade do mês em "A receber").
export const TITULO_TURMAS_FIXAS = "Turmas fixas";
export const FRASE_NENHUMA_TURMA_FIXA = "Nenhuma turma fixa lançada ainda.";
export const ROTULO_VER_TURMA = "ver turma";
export const ROTULO_ENTRANDO_NA_TURMA = "Entrando…";

// "{nome} · {dia da semana} {hh:mm} · {R$}/mês, vence dia {d}".
export function rotuloDaTurmaNaFicha({
  nome,
  dia,
  inicio,
  mensalidade,
  diaVencimento,
}: {
  nome: string;
  dia: string;
  inicio: string;
  mensalidade: string;
  diaVencimento: number;
}): string {
  return `${nome} · ${dia} ${inicio} · ${mensalidade}/mês, vence dia ${diaVencimento}`;
}

export function ariaVerTurma(nome: string): string {
  return `Ver a turma ${nome}`;
}

export function toastEntrouProporcional(mes: string, restantes: number, noMes: number, valor: string): string {
  return `Entrou na turma. Mensalidade de ${mes} proporcional: ${restantes} de ${noMes} aulas = ${valor}.`;
}

export const TOAST_ENTROU_MENSALIDADE_CHEIA =
  "Entrou na turma: já está nas próximas aulas e a mensalidade do mês foi criada.";

export function toastEntrouSemAulaNoMes(mes: string, proximoMes: string): string {
  return `Entrou na turma: já está nas próximas aulas. Não sobra aula da turma em ${mes} — a mensalidade começa em ${proximoMes}.`;
}

// Voltou à turma no mesmo mês em que saiu: a mensalidade do mês já nasceu (a chave única não deixa
// nascer a segunda) e continua como estava.
export function toastEntrouMensalidadeJaExistia(mes: string): string {
  return `Entrou na turma: já está nas próximas aulas. A mensalidade de ${mes} já existia e continua como estava.`;
}

export const TOAST_SAIU_DA_TURMA = "Saiu da turma: sai das aulas futuras. O que já aconteceu fica.";

export function tituloConfirmarSairDaTurma(nome: string, turma: string): string {
  return `Tirar ${nome} de ${turma}?`;
}

// "Sai das {n} aulas daqui para frente. O que já aconteceu fica, e a mensalidade de {mês} continua em
// “A receber” — dispense lá se não for cobrar." — plural de verdade, e a parte da mensalidade só
// quando ela existe e ainda está em "A receber".
export function corpoConfirmarSairDaTurma(aulas: number, mes: string, mensalidadeAReceber: boolean): string {
  const aulasQueSaem =
    aulas === 0
      ? "Não está em nenhuma aula daqui para frente."
      : aulas === 1
        ? "Sai da aula daqui para frente."
        : `Sai das ${aulas} aulas daqui para frente.`;
  const resto = mensalidadeAReceber
    ? ` O que já aconteceu fica, e a mensalidade de ${mes} continua em “Receber” — dispense lá se não for cobrar.`
    : " O que já aconteceu fica.";
  return `${aulasQueSaem}${resto}`;
}

export const ROTULO_MANTER_NA_TURMA = "Manter na turma";
export const ROTULO_TIRAR_DA_TURMA = "Tirar da turma";
export const ROTULO_TIRANDO_DA_TURMA = "Tirando…";

export function fraseJaEstaNaTurma(nome: string): string {
  return `${nome} já está nesta turma — a tela foi atualizada.`;
}

export function fraseJaNaoEstaNaTurma(nome: string): string {
  return `${nome} já não está nesta turma — a tela foi atualizada.`;
}

export const FRASE_FALHA_AO_ENTRAR_NA_TURMA =
  "Não deu para colocar na turma. Verifique a internet e tente de novo.";
export const FRASE_FALHA_AO_SAIR_DA_TURMA = "Não deu para tirar da turma. Verifique a internet e tente de novo.";

// A reposição (AGE-09, AGE-10 — 05-UI-SPEC.md §"Seletor de pessoa", §Toasts, §Confirmações, §"Ficha da
// pessoa", §Copywriting "Erros"). Plural de verdade: "1 aula a repor" / "2 aulas a repor"; a tag curta
// "{n} a repor" não tem substantivo, então serve a qualquer n.
export const TAG_MARCAR_PRESENCA = "marcar presença";

// D-05 (Fase 06.5, 06.5-UI-SPEC.md §Copywriting "Agenda — presença antes do dia"; UI-D13): acima do
// "Veio · Faltou" de uma data DEPOIS de hoje, uma vez por data. Avisa e deixa — o segmentado continua
// habilitado. `diaCurto` = "qui, 07/10".
export function fraseDataAindaNaoChegou(diaCurto: string): string {
  return `Esta data ainda não chegou (${diaCurto}). Dá para marcar a presença, mas confira se é a data certa.`;
}

export const ROTULO_DIREITO_A_REPOR = "tem direito a repor esta aula";
export const TAG_REPOE = "repõe";
export const ROTULO_QUADRO_A_REPOR = "A REPOR";

export function tagARepor(saldo: number): string {
  return `${saldo} a repor`;
}

export function unidadeDoQuadroARepor(saldo: number): string {
  return saldo === 1 ? "aula" : "aulas";
}

function aulasARepor(saldo: number): string {
  return saldo === 1 ? "1 aula a repor" : `${saldo} aulas a repor`;
}

// A linha do grupo "Tem aula a repor" no seletor: "{nome} — reposição · {n} a repor".
export function complementoDaOpcaoARepor(saldo: number): string {
  return `— reposição · ${tagARepor(saldo)}`;
}

export function faixaReposicao(nome: string, saldo: number): string {
  return `${nome} entra como reposição e usa 1 das ${saldo} aulas a repor.`;
}

export const TOAST_ENTROU_COMO_REPOSICAO = "Entrou como reposição — uma aula a repor foi usada.";

export function fraseSemAulaARepor(nome: string): string {
  return `${nome} não tem mais aula a repor — talvez tenha sido usada em outro celular. A tela foi atualizada.`;
}

// A reposição só entra em data de turma ou oficina; uma data de outro tipo (fechado) recusa.
export const FRASE_REPOSICAO_SO_EM_AULA = "Reposição só entra numa aula de turma ou numa oficina.";

export const FRASE_DIREITO_SO_COM_FALTA = "Só quem faltou numa aula de turma pode ter direito a repor.";
export const FRASE_FALHA_AO_MARCAR_DIREITO =
  "Não deu para marcar o direito a repor. Verifique a internet e tente de novo.";

export function fraseFalhaAoMarcarDireito(nome: string): string {
  return `Não deu para marcar o direito a repor de ${nome}. Toque de novo.`;
}

// Tirar uma reposição da lista: o crédito volta (derivado das linhas).
export function corpoTirarReposicao(nome: string, saldoDepois: number): string {
  return `A reposição volta a ser crédito: ${nome} fica com ${aulasARepor(saldoDepois)}.`;
}

export const COMPLEMENTO_TOAST_REPOSICAO_VOLTOU = " A aula a repor voltou para o crédito.";

// A aula experimental (D-07; UI-D6 confirmada pelo dono — 05-UI-SPEC.md §"Seletor de pessoa" (Escolhida —
// experimental), §"Rótulos e dicas de campo", §Toasts, §Copywriting "Erros", §Confirmações).
export const TAG_GRATUITA = "gratuita";
export const ARIA_ESTA_AULA_E_COBRADA = "Esta aula é cobrada?";
export const ROTULO_COBRAR = "Cobrar";
export const ROTULO_GRATUITA = "Gratuita";
export const ROTULO_VALOR_DESTA_AULA = "Valor desta aula (R$)";

export function faixaExperimental(nome: string): string {
  return `${nome} entra só nesta data.`;
}

export function dicaSugestaoDaAula(mensalidade: string, aulas: number, mes: string): string {
  return `sugestão: mensalidade de ${mensalidade} ÷ ${aulas} ${aulas === 1 ? "aula" : "aulas"} em ${mes}`;
}

export const FRASE_EXPERIMENTAL_SEM_ESCOLHA = "Diga se esta aula é cobrada ou gratuita.";
export const FRASE_EXPERIMENTAL_VALOR = "Diga o valor — por exemplo, 40 ou 37,50.";
export const FRASE_EXPERIMENTAL_SO_EM_TURMA = "A aula experimental só entra numa data de turma.";

export function fraseJaEAlunoDaTurma(nome: string): string {
  return `${nome} já é aluno desta turma — já está nas datas.`;
}

export const TOAST_ENTROU_EXPERIMENTAL =
  "Entrou só nesta data (experimental). Para virar aluno fixo, é pela ficha da pessoa.";

export function complementoToastExperimentalCobrada(valor: string): string {
  return ` A aula de ${valor} foi para “Receber”.`;
}

// Tirar uma experimental gratuita: não há cobrança a perder.
export function corpoTirarExperimentalGratuita(nome: string): string {
  return `${nome} sai só desta data.`;
}

// ── O uso livre do espaço (plano 09 — AGE-13, AGE-05, AGE-17, D-18; 05-UI-SPEC.md §"Folha "Lançar na
// agenda"", §"Folha do uso livre", §"Cartão de evento", §Toasts, §Erros, §Confirmações) ──────────────

// Folha "Lançar na agenda" — a pílula, os campos e o primário.
export const ROTULO_USO_LIVRE = LEGENDA_USO_LIVRE;
export const ROTULO_RESERVAR_USO_LIVRE = "Reservar uso livre";
export const ROTULO_RESERVANDO = "Reservando…";
export const ROTULO_QUEM = "Quem";
export const ROTULO_CHEGA_AS = "Chega às";
export const ROTULO_HORAS_PREVISTAS = "Horas previstas";
export const HORAS_PREVISTAS_PADRAO = "2";
export const ROTULO_PESSOAS = "Pessoas";
export const PESSOAS_PADRAO = "1";

export function dicaTipoUsoLivre(precoHora: string): string {
  return `Hora cheia a ${precoHora}. Só vocês lançam — o cliente combina pelo WhatsApp.`;
}

export const DICA_TIPO_USO_LIVRE_SEM_PRECO =
  "O preço da hora ainda não foi cadastrado (Cadastros → Catálogo → “Uso livre (hora)”). Dá para reservar; para encerrar e cobrar, ele precisa estar lá.";

// Erros de campo do uso livre.
export const FRASE_ESCOLHA_QUEM_VEM = "Escolha quem vem.";
export const FRASE_HORA_DE_CHEGADA = "Diga a hora de chegada.";
export const FRASE_HORAS_PREVISTAS = "Horas previstas: de 1 a 12.";
export const FRASE_PESSOAS = "Pessoas: de 1 a 50.";
export const FRASE_PESSOA_NAO_EXISTE = "Essa pessoa não existe mais — talvez tenha sido removida em outro celular.";

export const TOAST_USO_LIVRE_RESERVADO = "Uso livre reservado.";

// O cartão da semana: "Uso livre · {nome}", "{n} pessoa(s)" (nunca "lugar"), a sub-linha com o fim e as
// tags de estado (D-18: "encerrar" no uso de dia passado ainda no espaço).
export function tituloDoUsoLivre(nome: string): string {
  return `Uso livre · ${nome}`;
}

export function subLinhaDoUsoLivre(fim: string): string {
  return `Uso livre · até ${fim}`;
}

export const TAG_RESERVADO = "reservado";
export const TAG_NO_ESPACO = "está no espaço";
export const TAG_ENCERRAR = "encerrar";
export const TAG_ENCERRADO = "encerrado";

// A folha do uso livre.
export function subTituloDoUsoLivre(diaDaSemana: string, diaMes: string, chegada: string, saida: string): string {
  return `Uso livre · ${diaDaSemana}, ${diaMes} · ${chegada} às ${saida}`;
}

export const FRASE_ERRO_CARREGAR_USO_LIVRE =
  "Não deu para carregar este uso livre. Verifique a internet e tente de novo.";
export const ROTULO_CHEGOU_AS = "Chegou às";
export const ROTULO_SAIU_AS = "Saiu às";
export const DICA_RESERVADO = "Reservado. Quando a pessoa chegar, marque — é isso que vira registro de uso.";
export const ROTULO_CHEGOU = "Chegou";

export function toastChegadaMarcada(hora: string): string {
  return `Chegada marcada às ${hora}.`;
}

export const FRASE_FALHA_AO_MARCAR_CHEGADA = "Não deu para marcar a chegada. Verifique a internet e tente de novo.";
export const FRASE_FALHA_AO_CORRIGIR_CHEGADA =
  "Não deu para corrigir a hora de chegada. Verifique a internet e tente de novo.";
export const FRASE_USO_AINDA_NAO_COMECOU = "Este uso livre ainda não começou — marque “Chegou” primeiro.";

// Cancelar reserva (AGE-05 — a reserva não iniciada é a única que se remove).
export const ROTULO_CANCELAR_RESERVA = "Cancelar reserva";
export const ROTULO_MANTER_A_RESERVA = "Manter a reserva";

export function tituloConfirmarCancelarReserva(nome: string, diaMes: string): string {
  return `Cancelar a reserva de ${nome} em ${diaMes}?`;
}

export const CORPO_CONFIRMAR_CANCELAR_RESERVA = "A reserva sai da agenda. Nada foi cobrado nem baixado do estoque.";
export const TOAST_RESERVA_CANCELADA = "Reserva cancelada.";
export const FRASE_RESERVA_JA_COMECOU =
  "Esta reserva já começou — a pessoa chegou. Não dá para remover; encerre o uso quando ela sair.";
export const FRASE_USO_COM_MATERIAL_BAIXADO =
  "Este uso livre já tem material baixado no Estoque e não pode ser removido.";
export const FRASE_FALHA_AO_CANCELAR_RESERVA =
  "Não deu para cancelar a reserva. Verifique a internet e tente de novo.";

// A conta e o encerramento (AGE-13, UI-D7).
export const ROTULO_CONTA_PESSOAS = "Pessoas";
export const ROTULO_HORAS_CHEIAS = "Horas cheias";
export const ROTULO_VALOR = "Valor";

// "{h} h × {R$ hora}" (1 pessoa) / "{h} h × {n} pessoas × {R$ hora} = {R$}" — pessoas multiplica UMA vez.
export function linhaHorasCheias(horas: number, pessoas: number, precoHora: string, total: string): string {
  if (pessoas === 1) {
    return `${horas} h × ${precoHora}`;
  }
  return `${horas} h × ${pessoas} pessoas × ${precoHora} = ${total}`;
}

export const DICA_ENCERRAR =
  "Cobrança por hora cheia: passou da hora, conta a próxima. Ferramentas e utensílios são sempre inclusos; matéria-prima é a lista acima.";
export const FRASE_SEM_PRECO_DA_HORA =
  "O preço da hora ainda não foi cadastrado. Cadastre em Cadastros → Catálogo → “Uso livre (hora)” para poder encerrar e cobrar.";
export const ROTULO_ENCERRAR_E_COBRAR = "Encerrar e cobrar";
export const ROTULO_ENCERRANDO = "Encerrando…";
export const FRASE_SAIDA_ANTES_DA_CHEGADA = "A saída precisa ser depois da chegada.";
export const FRASE_HORA_DE_SAIDA = "Diga a hora de saída.";
export const FRASE_USO_JA_ENCERRADO =
  "Este uso livre já foi encerrado — talvez em outro celular. A tela foi atualizada.";
export const FRASE_FALHA_AO_ENCERRAR =
  "Não deu para encerrar. Nada foi gravado nem baixado — verifique a internet e tente de novo.";

// "{h} hora(s) cheia(s)" + " + material" (só com material COBRADO, que está no valor) + ": {R$}." +
// " Estoque baixado." (só quando alguma linha de material saiu do Estoque, cobrada ou inclusa).
export function toastUsoEncerrado(
  horas: number,
  valor: string,
  material: { cobrado: boolean; baixado: boolean } = { cobrado: false, baixado: false },
): string {
  const horasCheias = horas === 1 ? "1 hora cheia" : `${horas} horas cheias`;
  const maisMaterial = material.cobrado ? " + material" : "";
  const baixado = material.baixado ? " Estoque baixado." : "";
  return `${horasCheias}${maisMaterial}: ${valor}.${baixado}`;
}

// "Encerrado · {h} h" + " · estoque baixado ({n} materiais)" quando houve material (a tag de pagamento é
// do plano 11).
export function linhaEncerrado(horas: number, materiais = 0): string {
  const base = `Encerrado · ${horas} h`;
  return materiais > 0 ? `${base} · estoque baixado (${contagemDeMateriais(materiais)})` : base;
}

// ── O material do uso livre (plano 10 — AGE-14, D-06, D-14; 05-UI-SPEC.md §"Folha do uso livre",
// §"Rótulos e dicas de campo" (Material —), §Confirmações "Tirar material", §Toasts (Encerrar), §Erros
// (Material —)) ─────────────────────────────────────────────────────────────────────────────────────
export const TITULO_MATERIAL_USADO = "Material usado";
export const TEXTO_SEM_MATERIAL = "nenhum";
export const DICA_MATERIAL_DO_USO =
  "Tudo o que entra aqui dá baixa no Estoque ao encerrar, como “Uso livre do espaço”. “Cobrar” soma o material na conta da pessoa; “incluso” só baixa o estoque.";
export const ROTULO_ITEM_DO_ESTOQUE = "Item do estoque";
export const ROTULO_ESCOLHER_MATERIAL = "Escolher material";
export const ROTULO_TROCAR_MATERIAL = "Trocar";
export const ROTULO_QUANTO_DO_MATERIAL = "Quanto";
export const ROTULO_INCLUSO = "Incluso";
export const TEXTO_INCLUSO = "incluso";
export const ROTULO_MAIS_MATERIAL = "+ Material";
export const ROTULO_ACRESCENTANDO_MATERIAL = "Acrescentando…";
export const ROTULO_TIRAR_MATERIAL = "tirar";
export const ROTULO_MATERIAL_COBRADO = "Material cobrado";
export const ARIA_COBRAR_O_MATERIAL = "Cobrar este material?";
// D-14: "Cobrar" só aparece para item com preço de venda — sem ele, só "Incluso" e esta dica (e o servidor
// recusa "cobrar" com a mesma frase).
export const FRASE_MATERIAL_SEM_PRECO = "Cadastre o preço de venda em Cadastros para poder cobrar.";

export function dicaQuantoDoMaterial(unidade: string): string {
  return `em ${unidade}`;
}

// "{q} {un} · {nome do item}".
export function linhaDoMaterial(quantidade: string, unidade: string, nome: string): string {
  return `${quantidade} ${unidade} · ${nome}`;
}

export function ariaTirarMaterial(nome: string): string {
  return `Tirar ${nome} da lista de material`;
}

// Confirmação "Tirar material" (UI-D13).
export function tituloConfirmarTirarMaterial(nome: string): string {
  return `Tirar ${nome} da lista?`;
}
export const CORPO_CONFIRMAR_TIRAR_MATERIAL = "Ainda não saiu do estoque — some só desta lista.";
export const ROTULO_MANTER_O_MATERIAL = "Manter o material";
export const ROTULO_TIRAR_O_MATERIAL = "Tirar o material";
export const ROTULO_TIRANDO_MATERIAL = "Tirando…";

// Erros do material.
export const FRASE_ESCOLHA_O_MATERIAL = "Escolha o material do estoque.";
export function fraseQuantidadeDoMaterial(unidade: string): string {
  return `Digite a quantidade em ${unidade} — por exemplo, 2 ou 0,5.`;
}
export const SUFIXO_MATERIAL_DESATIVADO = "Reative-o no Estoque para usar.";
export function fraseMaterialDesativadoNoUso(nome: string): string {
  return `${nome} foi desativado enquanto você registrava. ${SUFIXO_MATERIAL_DESATIVADO}`;
}
export function fraseMaterialPerdeuPreco(nome: string): string {
  return `O preço de venda de ${nome} foi apagado em Cadastros. Cadastre de novo ou mude a linha para “incluso”.`;
}
export const FRASE_FALHA_AO_ACRESCENTAR_MATERIAL =
  "Não deu para acrescentar o material. Verifique a internet e tente de novo.";
export const FRASE_FALHA_AO_MUDAR_COBRANCA =
  "Não deu para mudar a cobrança do material. Toque de novo.";
export const FRASE_FALHA_AO_TIRAR_MATERIAL =
  "Não deu para tirar o material. Verifique a internet e tente de novo.";

// "estoque baixado (1 material)" / "(2 materiais)" — o plural de verdade (backstop E9 zero-one-many).
export function contagemDeMateriais(quantos: number): string {
  return quantos === 1 ? "1 material" : `${quantos} materiais`;
}

// A aba "A receber" (05-UI-SPEC.md §"Aba A receber", §"Lote e A receber — linhas de leitura", §Estados
// vazios, §Toasts, §Copywriting → Erros; AGE-15, D-08, UI-D3, UI-D4). A Agenda não guarda dinheiro: as
// frases dizem que a venda nasce no Financeiro e que devolução e cancelamento se resolvem no Caixa.
export const TITULO_A_RECEBER = "A receber pela agenda";
export const FRASE_NINGUEM_DEVENDO = "Ninguém devendo.";
export const CORPO_NINGUEM_DEVENDO =
  "Mensalidades, inscrições e usos livres encerrados aparecem aqui até virarem venda.";
export const DICA_FIM_A_RECEBER =
  "Mensalidades, inscrições em oficina e horas de uso livre que ainda não viraram venda. Os dois botões criam a venda no Financeiro — o dinheiro só existe lá. “Recebi agora” pergunta a forma (dinheiro, pix, cartão) e cria a venda já paga, que entra no Caixa na hora. “Lançar na Venda” abre a venda preenchida para ajustar, e a parcela fica em “o que vence” do Caixa, no dia de vencimento da turma ou na data do evento. Quando o Caixa marcar “Recebi”, o “pago” aparece sozinho. Devolução e cancelamento se resolvem no Caixa.";
export const ARIA_LISTA_A_RECEBER = "O que falta receber";

// D-08: a cobrança cuja venda o Caixa cancelou volta sozinha, com esta tag (atenção).
export function tagVendaCancelada(numero: number): string {
  return `venda nº ${numero} cancelada`;
}

// "Recebi agora" (UI-D4: tocar a forma JÁ registra — dois toques).
export const ROTULO_RECEBI_AGORA = "Recebi agora";
export const TITULO_RECEBI_AGORA = "Recebi agora";
export const DICA_RECEBI_AGORA = "Cria a venda já paga hoje, que entra no Caixa na hora.";
export const ARIA_FORMAS_DE_RECEBER = "Como recebeu";
export const ROTULO_REGISTRANDO = "Registrando…";
export const ROTULO_FORMA_DE_RECEBER = { dinheiro: "Dinheiro", pix: "Pix", cartao: "Cartão" } as const;
// A forma como o toast a escreve, no meio da frase.
const FORMA_NO_TOAST = { dinheiro: "dinheiro", pix: "pix", cartao: "cartão" } as const;

export function topoRecebiAgora(nome: string, descricao: string, valor: string): string {
  return `${nome} · ${descricao} · ${valor}`;
}

// Embaixo do botão "Cartão": a taxa de Cadastros → Taxas.
export function taxaDaMaquininha(percentual: string): string {
  return `a maquininha fica com ${percentual}%`;
}

export function toastRecebiAgora(numero: number, forma: keyof typeof FORMA_NO_TOAST): string {
  return `Venda nº ${numero} lançada e paga em ${FORMA_NO_TOAST[forma]}. Já está no Caixa de hoje.`;
}

// A corrida (Pitfall 8): duplo toque, dois celulares, ou a venda lançada em outro lugar.
export function fraseJaLancado(numero: number): string {
  return `Este item já foi lançado (venda nº ${numero}). A tela foi atualizada.`;
}
export const FRASE_FALHA_AO_RECEBER =
  "Não deu para registrar. Nenhuma venda foi criada — verifique a internet e tente de novo.";
// Sem frase própria na UI-SPEC: a cobrança sumiu (pessoa tirada da lista, data cancelada) ou foi
// dispensada em outro celular entre abrir a lista e tocar a forma.
export const FRASE_COBRANCA_SUMIU = "Este item não está mais em “Receber” — a tela foi atualizada.";
export const FRASE_COBRANCA_DISPENSADA = "Esta cobrança foi dispensada — a tela foi atualizada.";
// Decisão do dono no chat, 02/10/2026 (VERIFICACAO-COWORK-05 §2 item 2): o uso livre só se dispensa com a
// venda cancelada. A recusa ao uso livre ainda sem venda diz o que fazer no lugar.
export const FRASE_USO_LIVRE_SEM_VENDA_CANCELADA =
  "O uso livre só se dispensa depois que a venda dele for cancelada no Caixa. Sem venda, use “Recebi agora” ou “Lançar na Venda”.";

// “Lançar na Venda” (plano 12 — AGE-15, UI-D3, UI-D26; 05-UI-SPEC.md §“Venda aberta pela Agenda”,
// §Copywriting “Venda da Agenda”, §Erros “Venda da Agenda — origem inválida”, §Toasts “Lançar na Venda
// (volta)”). A Venda do Financeiro abre preenchida; o servidor decide pessoa, cliente e descrição.
export const ROTULO_LANCAR_NA_VENDA = "Lançar na Venda";
export function faixaDaAgenda(descricao: string, nome: string): string {
  return `Da Agenda · ${descricao} · ${nome}`;
}
export const FRASE_VENDA_EM_MONTAGEM_GUARDADA =
  "A venda que estava em montagem continua guardada — ela volta quando você abrir a Venda de novo.";
export const ROTULO_VOLTAR_A_AGENDA_DA_VENDA = "Voltar à Agenda";
export const ROTULO_PESSOA_DA_AGENDA = "Pessoa";
export const DICA_PESSOA_TRAVADA = "vem da Agenda";
export function fraseOrigemJaLancada(numero: number): string {
  return `Este item da Agenda já virou a venda nº ${numero}.`;
}
export const FRASE_ORIGEM_NAO_ACHADA =
  "Não achei este item da Agenda. Volte à Agenda e toque em “Lançar na Venda” de novo.";
export const FRASE_LINHA_DA_AGENDA_FALTANDO = "A linha que veio da Agenda precisa continuar na venda.";
export function toastLancadoNaVenda(numero: number): string {
  return `Lançado na venda nº ${numero}. A parcela está em “o que vence” do Caixa.`;
}

// O lote de mensalidades (plano 12 — AGE-16; §“Aba A receber” item 2, §“Lote e A receber — linhas de
// leitura”, §Toasts “Lote”, §Erros “Lote — falhou”). Singular de verdade com UMA (backstop E16
// zero-one-many, verdade 6 do plano): “Lançar esta 1 na Venda”, “1 mensalidade lançada na Venda”.
export function resumoDoLote(quantas: number): string {
  return `Lançar todas as mensalidades de uma vez (${quantas}) — ver quem entra`;
}
export function rotuloDoBotaoDoLote(quantas: number, total: string): string {
  return quantas === 1 ? `Lançar esta 1 na Venda · ${total}` : `Lançar estas ${quantas} na Venda · ${total}`;
}
export const ROTULO_LANCANDO_LOTE = "Lançando…";
export const DICA_DO_LOTE =
  "Cria uma venda por mensalidade, com a parcela em aberto vencendo no dia da turma. Quem já pagou, você marca no Caixa.";
export const ARIA_LISTA_DO_LOTE = "Mensalidades que entram no lote";
export function linhaDoLote(nome: string, turma: string, mes: string, valor: string, proporcional: boolean): string {
  return `${nome} · ${turma} · ${mes} · ${valor}${proporcional ? " (proporcional)" : ""}`;
}
export function toastDoLote(lancadas: number): string {
  return lancadas === 1
    ? "1 mensalidade lançada na Venda. A parcela está em “o que vence” do Caixa."
    : `${lancadas} mensalidades lançadas na Venda. As parcelas estão em “o que vence” do Caixa.`;
}
// A corrida (outro celular lançou parte do lote, ou a mesma mensalidade pelo “Recebi agora”).
export function fraseCorridaDoLote(lancadas: number, jaLancadas: number): string {
  return `${lancadas} lançadas; ${jaLancadas} já estavam lançadas.`;
}
export const FRASE_FALHA_AO_LANCAR_LOTE =
  "Não deu para lançar as mensalidades. Nenhuma venda foi criada — verifique a internet e tente de novo.";
// A confirmação final do lote (decisão do dono no chat, 02/10/2026 — VERIFICACAO-COWORK-05 §2 item 3):
// um toque cria N vendas que só se desfazem uma a uma no Caixa, então o botão do lote abre esta pergunta
// e só o confirmar dela lança. Singular de verdade com UMA, como as vizinhas.
export function tituloConfirmarLote(quantas: number): string {
  return quantas === 1 ? "Lançar 1 venda?" : `Lançar ${quantas} vendas?`;
}
export function rotuloConfirmarLote(quantas: number): string {
  return quantas === 1 ? "Lançar 1 venda" : `Lançar ${quantas} vendas`;
}
export function corpoConfirmarLote(quantas: number, total: string): string {
  return quantas === 1
    ? `Vai ser criada 1 venda, de ${total}, com a parcela em aberto vencendo no dia da turma. Para desfazer depois, é cancelar essa venda no Caixa.`
    : `Vão ser criadas ${quantas} vendas, uma por mensalidade, somando ${total}. Cada uma tem a parcela em aberto vencendo no dia da turma. Para desfazer depois, é cancelar uma a uma no Caixa.`;
}

// Dispensar uma cobrança (plano 13 — D-09, UI-D15; 05-UI-SPEC.md §Confirmações “Dispensar”, §“Rótulos e
// dicas de campo” (Dispensar — motivo), §Toasts “Dispensar”/“Desfazer dispensa”, §“Lote e A receber —
// linhas de leitura” (Dispensadas — linha), §Estados vazios). Dispensar nunca apaga: marca quem e quando.
export const ROTULO_DISPENSAR_A_COBRANCA = "Dispensar a cobrança";
export function ariaDispensar(descricao: string, nome: string): string {
  return `Dispensar a cobrança de ${descricao} de ${nome}`;
}
export function tituloConfirmarDispensar(tipo: "mensalidade" | "inscricao" | "uso_livre", nome: string): string {
  const oQue = tipo === "mensalidade" ? "a mensalidade" : tipo === "inscricao" ? "a inscrição" : "o uso livre";
  return `Dispensar ${oQue} de ${nome}?`;
}
export const CORPO_CONFIRMAR_DISPENSAR =
  "Ela sai de “Receber” e não vira venda. Fica registrado quem dispensou e quando, e dá para desfazer em “Dispensadas”, no fim da lista.";
// O uso livre só se dispensa com a venda cancelada (decisão do dono no chat, 02/10/2026) — o corpo diz que
// a venda cancelada continua no Caixa, intocada.
export const CORPO_CONFIRMAR_DISPENSAR_USO_LIVRE =
  "A cobrança sai de “Receber”. A venda cancelada continua no Caixa, como está. Fica registrado quem dispensou e quando, e dá para desfazer em “Dispensadas”, no fim da lista.";
export function corpoConfirmarDispensar(tipo: "mensalidade" | "inscricao" | "uso_livre"): string {
  return tipo === "uso_livre" ? CORPO_CONFIRMAR_DISPENSAR_USO_LIVRE : CORPO_CONFIRMAR_DISPENSAR;
}
export const ROTULO_MOTIVO_DISPENSA = "Motivo (opcional)";
export const PLACEHOLDER_MOTIVO_DISPENSA = "ex.: bolsa, saiu da turma no começo do mês";
// Decisão do backstop E17 long-text (a UI-SPEC fixa o limite, não a frase).
export const FRASE_MOTIVO_DISPENSA_LONGO = "O motivo pode ter até 200 caracteres.";
export const ROTULO_DISPENSANDO = "Dispensando…";
export const TOAST_DISPENSADA = "Dispensada. Ela não vai virar venda.";
export const TOAST_DISPENSA_DESFEITA = "Voltou para “Receber”.";
// A frase genérica de erro (§Erros, última linha), DENTRO da confirmação, que continua aberta.
export const FRASE_FALHA_AO_DISPENSAR = "Não deu para dispensar. Verifique a internet e tente de novo.";
// Decisão E29: o “Desfazer” do toast que falha diz onde desfazer de novo.
export const FRASE_FALHA_AO_DESFAZER_DISPENSA_DO_TOAST =
  "Não deu para desfazer. A cobrança continua dispensada — use “Desfazer” em “Dispensadas”.";
export const FRASE_FALHA_AO_DESFAZER_DISPENSA = "Não deu para desfazer. Verifique a internet e tente de novo.";
export function tituloDispensadas(quantas: number): string {
  return `Dispensadas (${quantas})`;
}
export function linhaDispensada(nome: string, descricao: string): string {
  return `${nome} · ${descricao}`;
}
// “dispensada por {quem} em {dd/mm}” + “ · {motivo}” — sem motivo, termina na data.
export function subLinhaDispensada(quem: string, diaMes: string, motivo: string | null): string {
  return `dispensada por ${quem} em ${diaMes}${motivo ? ` · ${motivo}` : ""}`;
}
export function ariaDesfazerDispensa(descricao: string, nome: string): string {
  return `Desfazer a dispensa de ${descricao} de ${nome}`;
}
export const ROTULO_MOSTRAR_MAIS_DISPENSADAS = "Mostrar mais 20";
export const ARIA_LISTA_DISPENSADAS = "Cobranças dispensadas";

// O pagamento onde o gestor olha (plano 13 — D-08, D-09; 05-UI-SPEC.md §Color “tags de pagamento”,
// §“Folha do evento — linhas de leitura” (Pessoa — tags), §“Cartão de evento”, §“Ficha da pessoa”, §“Aba
// Pessoas”). Derivado do Financeiro, nunca gravado na Agenda. Os rótulos do protótipo (`PAGO`, 212).
export const TAG_A_RECEBER = "a receber";
export const TAG_LANCADO_NA_VENDA = "lançado na Venda";
export const TAG_PAGO = "pago";
export const TAG_DISPENSADA = "dispensada";
// “{n} a receber” — no cartão da oficina e na linha de Pessoas (só com n > 0). “a receber” não flexiona.
export function tagQuantosAReceber(quantos: number): string {
  return `${quantos} a receber`;
}
export const ROTULO_QUADRO_A_RECEBER = "A RECEBER";
// A vinda de uso livre nas “Últimas vindas” da ficha: “{dd/mm} · Uso livre {h} h” (o protótipo).
export function tituloDaVindaDeUsoLivre(horas: number): string {
  return `Uso livre ${horas} h`;
}

// O bloco “Agenda de hoje” do Início (plano 14 — D-05, D-18, UI-D19; 05-UI-SPEC.md §“Bloco “Agenda de
// hoje” do Início”). As frases de vazio e de erro do bloco continuam em `lib/inicio/textos.ts`
// (`TEXTOS_DOS_BLOCOS.agenda`), onde já moravam. A faixa é uma CONTAGEM de pessoas — nunca fração.
export const ROTULO_AGORA_NO_ESPACO = "Agora no espaço";
// Turma/aula: “{n} de {vagas} inscritos”.
export function inscritosDeHoje(inscritos: number, vagas: number): string {
  return `${inscritos} de ${vagas} inscritos`;
}
// Uso livre: “{n} pessoa(s) · reservado | no espaço | encerrado”.
export const ESTADO_DO_USO_NO_INICIO = {
  reservado: "reservado",
  no_espaco: "no espaço",
  encerrado: "encerrado",
} as const;
export function tituloDoFechadoDeHoje(motivo: string): string {
  return `Fechado · ${motivo}`;
}
export const SUB_LINHA_DO_FECHADO_DE_HOJE = "o dia todo";
export function textoEMaisDeHoje(quantos: number): string {
  return `e mais ${quantos}`;
}

// A aba Números (plano 14 — AGE-19; 05-UI-SPEC.md §"Números", §"Aba Números"). Rótulos em caixa alta, como
// "A RECEBER" (o CSS também põe `uppercase`); horas, presença e pessoas — nenhum valor em dinheiro (§8).
const FORMATO_DE_HORAS = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
// "outubro" → "outubro, até hoje" (herdado; o nome do mês vem de `nomeDoMes`, `lib/agenda/semana.ts`).
export function tituloDosNumeros(nomeDoMes: string): string {
  return `${nomeDoMes}, até hoje`;
}
export const ROTULO_QUADRO_USO_LIVRE = "USO LIVRE";
export const ROTULO_QUADRO_PRESENCA = "PRESENÇA NAS AULAS";
export const ROTULO_QUADRO_AULAS_A_REPOR = "AULAS A REPOR";
export const ROTULO_QUADRO_PESSOAS_NO_ESPACO = "PESSOAS NO ESPAÇO";
// "{h} h" — com o ponto de milhar ("1.234 h").
export function horasNosNumeros(horas: number): string {
  return `${FORMATO_DE_HORAS.format(horas)} h`;
}
export function visitasDoUsoLivre(visitas: number): string {
  return visitas === 1 ? "1 visita" : `${visitas} visitas`;
}
// "{p}%"; sem nenhuma presença marcada no mês: "—" (UI-D22 — "0%" diria que ninguém veio).
export function porcentoDaPresenca(porcento: number | null): string {
  return porcento === null ? "—" : `${porcento}%`;
}
export const FRASE_NENHUMA_PRESENCA_MARCADA = "nenhuma presença marcada";
export function subQuadroPresenca(porcento: number | null, faltas: number): string {
  if (porcento === null) {
    return FRASE_NENHUMA_PRESENCA_MARCADA;
  }
  return faltas === 1 ? "1 falta" : `${faltas} faltas`;
}
export const SUB_QUADRO_AULAS_A_REPOR = "em aberto";
export const SUB_QUADRO_PESSOAS_NO_ESPACO = "diferentes";
export const TITULO_DIA_MAIS_USADO = "Em que dia o espaço é mais usado";
export const DICA_HORAS_PESSOA =
  "Horas-pessoa: cada pessoa presente conta as horas que ficou. Serve para decidir em que dia abrir turma nova ou fechar o espaço.";
