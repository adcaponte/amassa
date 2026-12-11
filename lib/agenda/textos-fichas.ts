// Textos da aba "Fichas" da Agenda (quick 261211-fa2, fichas de evento — entrega 1 de 4). Constantes e
// funções puras: nenhuma linha alcança React, Next, drizzle-orm, pg ou `@/db`. Erro em linguagem humana,
// dizendo o que fazer (CLAUDE.md §Mensagens).
import { formatarPercentual, formatarReais } from "@/lib/financeiro/formato";

import type { BaseDoCusto, MeioEstimado, ModeloDePreco, ModeloDePrecoDaFicha, TipoDeFichaEvento } from "./ficha-evento";
import { LIMITE_DE_PESSOAS } from "./ficha-evento";
import { ROTULO_EVENTO_CONTRATADO } from "./textos";

// D-03.
export const ROTULO_TIPO_DE_FICHA: Record<TipoDeFichaEvento, string> = {
  aula_avulsa: "Aula avulsa",
  oficina: "Oficina",
  aniversario: "Aniversário",
  evento_contratado: "Evento contratado",
};

// D-04.
export const ROTULO_MODELO_DE_PRECO: Record<ModeloDePrecoDaFicha, string> = {
  por_pessoa: "Por pessoa",
  pacote: "Pacote",
};

// D-06.
export const ROTULO_BASE_DO_CUSTO: Record<BaseDoCusto, string> = {
  evento: "Por evento",
  pessoa: "Por pessoa",
};

// D-08.
export const ROTULO_MEIO_ESTIMADO: Record<MeioEstimado, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  cartao: "Cartão",
};

// A lista e o cabeçalho.
export const TITULO_FICHAS = "Fichas de evento";
export const SUB_FICHAS =
  "O preço de cada tipo de aula ou evento, com o material do Estoque, os outros custos e quanto sobra.";
export const ROTULO_NOVA_FICHA = "Nova ficha";
export const TITULO_FICHAS_VAZIO = "Nenhuma ficha ainda";
export const CORPO_FICHAS_VAZIO =
  "Uma ficha é o modelo de preço de uma aula avulsa, oficina, aniversário ou evento contratado: você põe o preço, o material por pessoa e os outros custos, e vê quanto sobra e a partir de quantas pessoas se paga — antes de vender.";
export const ROTULO_ARQUIVADAS = "Arquivadas";
export const FRASE_SEM_FICHA_ATIVA =
  "Nenhuma ficha ativa — as arquivadas estão logo abaixo. Para usar uma de novo, abra e toque em “Desarquivar”.";

export function textoArquivadas(quantas: number): string {
  return `${ROTULO_ARQUIVADAS} · ${quantas}`;
}

export function textoVagas(vagas: number): string {
  return vagas === 1 ? "1 vaga" : `${vagas} vagas`;
}

export function textoPessoas(pessoas: number): string {
  return pessoas === 1 ? "1 pessoa" : `${pessoas} pessoas`;
}

// "R$ 90,00 por pessoa · mínimo 4" / "R$ 600,00 até 8 pessoas + R$ 50,00 por pessoa a mais".
export function resumoDoPreco(preco: ModeloDePreco): string {
  if (preco.modelo === "por_pessoa") {
    const base = `${formatarReais(preco.precoPessoaCentavos)} por pessoa`;
    return preco.minimoPessoas ? `${base} · mínimo ${preco.minimoPessoas}` : base;
  }
  return `${formatarReais(preco.pacoteCentavos)} até ${textoPessoas(preco.pacoteAtePessoas)} + ${formatarReais(preco.extraPessoaCentavos)} por pessoa a mais`;
}

export function textoMargem(margemPontosBase: number | null): string {
  return margemPontosBase === null ? "—" : `${formatarPercentual(margemPontosBase)}%`;
}

// "Sobra com 10 pessoas: R$ 548,50 · margem 60,94%".
export function textoSobraLotada(vagas: number, sobraCentavos: number, margemPontosBase: number | null): string {
  return `Sobra com ${textoPessoas(vagas)}: ${formatarReais(sobraCentavos)} · margem ${textoMargem(margemPontosBase)}`;
}

export function textoMateriaisSemCusto(quantos: number): string {
  return quantos === 1
    ? "1 material sem custo no Estoque — a conta o trata como R$ 0,00."
    : `${quantos} materiais sem custo no Estoque — a conta os trata como R$ 0,00.`;
}

// O ponto de equilíbrio (D-07).
export function frasePontoDeEquilibrio(sePagaAPartirDe: number | null, vagas: number): string {
  if (sePagaAPartirDe === null) {
    return `Não se paga com até ${LIMITE_DE_PESSOAS} pessoas`;
  }
  if (sePagaAPartirDe > vagas) {
    return `Só se paga com ${sePagaAPartirDe} pessoas — mais que as ${vagas} vagas`;
  }
  return `Se paga a partir de ${textoPessoas(sePagaAPartirDe)}`;
}

// O editor.
export const TITULO_NOVA_FICHA = "Nova ficha de evento";
export const ROTULO_VOLTAR_FICHAS = "Voltar às fichas";
export const TITULO_ERRO_FICHA = "Não deu para abrir a ficha";
export const FRASE_ERRO_CARREGAR_FICHA = "Não deu para carregar esta ficha. Confira a conexão e tente de novo.";
export const ROTULO_TENTAR_DE_NOVO = "Tentar de novo";
export const ROTULO_NOME_DA_FICHA = "Nome";
export const PLACEHOLDER_NOME_DA_FICHA = "Ex.: Aula de aquarela";
export const ROTULO_TIPO_DA_FICHA = "Tipo";
export const ROTULO_VAGAS_DA_FICHA = "Vagas";
export const DICA_VAGAS_DA_FICHA = "Quantas pessoas cabem. A conta “lotado” usa esse número.";
export const ROTULO_COMO_COBRA = "Como cobra";
export const ROTULO_PRECO_POR_PESSOA = "Preço por pessoa (R$)";
export const ROTULO_MINIMO_DE_PESSOAS = "Mínimo de pessoas cobradas (opcional)";
export const DICA_MINIMO_DE_PESSOAS = "Com menos gente que isso, cobra como se fosse o mínimo.";
export const ROTULO_PACOTE = "Pacote (R$)";
export const ROTULO_PACOTE_ATE = "O pacote cobre até (pessoas)";
export const ROTULO_EXTRA_POR_PESSOA = "Por pessoa a mais (R$)";
export const TITULO_MATERIAL_DA_FICHA = "Material por pessoa";
export const DICA_MATERIAL_DA_FICHA =
  "Do Estoque, pelo custo médio de hoje. Material durável (pincel, avental) divide o custo pelo número de usos.";
// O "+" é o ícone ao lado do texto.
export const ROTULO_MAIS_MATERIAL_DA_FICHA = "Material do estoque";
export const ROTULO_QUANTIDADE_POR_PESSOA = "Quantidade por pessoa";
export const ROTULO_DURAVEL = "Durável";
export const ROTULO_NUMERO_DE_USOS = "Número de usos";
export const FRASE_ITEM_SEM_CUSTO = "Sem custo no Estoque (nenhuma compra com preço) — conta como R$ 0,00.";
export const FRASE_ITEM_FORA_DA_LISTA = "Este material não está mais no Estoque — tire a linha e escolha de novo.";
export const TEXTO_SEM_MATERIAL_NA_FICHA = "Nenhum material ainda.";
export const TITULO_OUTROS_CUSTOS = "Outros custos";
export const DICA_OUTROS_CUSTOS = "Deslocamento, professora convidada, monitora… uma vez por evento ou por pessoa.";
export const ROTULO_MAIS_OUTRO_CUSTO = "Outro custo";
export const ROTULO_DESCRICAO_DO_CUSTO = "Descrição";
export const ROTULO_VALOR_DO_CUSTO = "Valor (R$)";
export const TEXTO_SEM_OUTRO_CUSTO = "Nenhum outro custo.";
export const TITULO_TAXA_ESTIMADA = "Taxa estimada";
export const DICA_TAXA_ESTIMADA = "Pix e dinheiro não pagam taxa; no cartão vale a taxa configurada em Cadastros.";
export const FRASE_TAXA_ZERO =
  "A taxa do cartão está em 0% — se a maquininha cobra, configure em Cadastros → Configuração financeira.";
export const ROTULO_OBSERVACAO_DA_FICHA = "Observação (opcional)";
export const ROTULO_SALVAR_FICHA = "Salvar ficha";
export const ROTULO_SALVANDO_FICHA = "Salvando…";
export const ROTULO_ARQUIVAR_FICHA = "Arquivar ficha";
export const ROTULO_DESARQUIVAR_FICHA = "Desarquivar";
export const ROTULO_APAGAR_FICHA = "Apagar ficha";
export const ROTULO_APAGAR_DE_VEZ = "Apagar de vez";
export const ROTULO_APAGANDO_FICHA = "Apagando…";
export const ROTULO_CANCELAR = "Cancelar";

export function rotuloTaxaDoCartao(pontosBase: number): string {
  return `Cartão (${formatarPercentual(pontosBase)}%)`;
}

export function ariaRemoverMaterial(nome: string): string {
  return `Tirar ${nome} da ficha`;
}

export function ariaRemoverCusto(descricao: string): string {
  return descricao.trim() === "" ? "Tirar este custo" : `Tirar o custo ${descricao.trim()}`;
}

export function textoArquivadaEm(diaMes: string): string {
  return `Arquivada em ${diaMes} — não aparece na lista principal.`;
}

export function textoCustoDaLinha(centavos: string): string {
  return `${centavos} por pessoa`;
}

// O painel do resultado (D-07).
export const TITULO_RESULTADO = "Resultado";
export const FRASE_SEM_VAGAS_PARA_A_CONTA = "Escreva as vagas (de 1 a 999) para ver a conta.";
export const FRASE_ESCOLHA_O_TIPO_DA_FICHA = "Escolha o tipo da ficha.";
export const ARIA_TIPO_DA_FICHA = "Tipo da ficha";
export const ARIA_COMO_COBRA = "Como cobra";
export const ARIA_TAXA_ESTIMADA = "Como a pessoa costuma pagar";
export function ariaBaseDoCusto(indice: number): string {
  return `O custo ${indice + 1} vale por evento ou por pessoa`;
}
export function tituloLotado(vagas: number): string {
  return `Com ${textoPessoas(vagas)} (lotado)`;
}
export const ROTULO_RECEITA = "Receita";
export const ROTULO_MATERIAL = "Material";
export const ROTULO_OUTROS = "Outros custos";
export const ROTULO_TAXA = "Taxa";
export const ROTULO_CUSTOS = "Custos";
export const ROTULO_SOBRA = "Sobra";
export const ROTULO_SOBRA_POR_PESSOA = "Sobra por pessoa";
export const ROTULO_MARGEM = "Margem";
export const ROTULO_PESSOAS = "Pessoas";
export const ROTULO_POR_PESSOA = "Por pessoa";
export const TITULO_TABELA_POR_PESSOAS = "Por número de pessoas";

// Toasts.
export const TOAST_FICHA_CRIADA = "Ficha criada";
export const TOAST_FICHA_SALVA = "Ficha salva";
export const TOAST_FICHA_ARQUIVADA = "Ficha arquivada — está em “Arquivadas”, na aba Fichas.";
export const TOAST_FICHA_DESARQUIVADA = "Ficha de volta à lista";
export const TOAST_FICHA_APAGADA = "Ficha apagada";

// A confirmação de apagar.
export function tituloApagarFicha(nome: string): string {
  return `Apagar a ficha “${nome}”?`;
}
export function corpoApagarFicha(materiais: number, custos: number): string {
  const m = materiais === 1 ? "1 material" : `${materiais} materiais`;
  const c = custos === 1 ? "1 outro custo" : `${custos} outros custos`;
  return `Somem junto ${m} e ${c}. Isso não se desfaz — para só tirar da lista, arquive.`;
}

// Erros (validação no servidor e falhas).
export const FRASE_NOME_DA_FICHA = "Dê um nome à ficha (até 120 letras).";
export const FRASE_TIPO_DA_FICHA = "Escolha o tipo: aula avulsa, oficina, aniversário ou evento contratado.";
export const FRASE_VAGAS_DA_FICHA = `As vagas são um número inteiro de 1 a ${LIMITE_DE_PESSOAS}.`;
export const FRASE_PRECO_POR_PESSOA_DA_FICHA = "Escreva o preço por pessoa, maior que zero (ex.: 90,00).";
export const FRASE_MINIMO_DE_PESSOAS = `O mínimo de pessoas é um número inteiro de 1 a ${LIMITE_DE_PESSOAS}, ou deixe vazio.`;
export const FRASE_MINIMO_PASSA_DAS_VAGAS =
  "O mínimo de pessoas passa das vagas — diminua o mínimo ou aumente as vagas.";
export const FRASE_PACOTE_DA_FICHA = "Escreva o valor do pacote, maior que zero (ex.: 600,00).";
export const FRASE_PACOTE_ATE = `Diga até quantas pessoas o pacote cobre (de 1 a ${LIMITE_DE_PESSOAS}).`;
export const FRASE_PACOTE_PASSA_DAS_VAGAS =
  "O pacote cobre mais pessoas que as vagas — diminua o “até” ou aumente as vagas.";
export const FRASE_EXTRA_POR_PESSOA = "Escreva o valor por pessoa a mais (pode ser 0,00).";
export const FRASE_QUANTIDADE_DA_LINHA = "Escreva a quantidade por pessoa, maior que zero (ex.: 2 ou 0,5).";
export const FRASE_USOS_DA_LINHA = "Material durável precisa do número de usos: um inteiro de 2 a 100.000.";
export const FRASE_ITEM_REPETIDO = "Esse material já está na ficha — ajuste a quantidade na linha dele.";
export const FRASE_MATERIAIS_DEMAIS = "Uma ficha leva até 30 materiais — junte ou tire algum.";
export const FRASE_CUSTOS_DEMAIS = "Uma ficha leva até 20 outros custos — junte ou tire algum.";
export const FRASE_DESCRICAO_DO_CUSTO = "Descreva o custo (até 120 letras).";
export const FRASE_VALOR_DO_CUSTO = "Escreva o valor do custo, maior que zero (ex.: 120,00).";
export const FRASE_BASE_DO_CUSTO = "Escolha se o custo é por evento ou por pessoa.";
export const FRASE_MEIO_ESTIMADO = "Escolha como a pessoa costuma pagar: Pix, dinheiro ou cartão.";
export const FRASE_OBSERVACAO_LONGA = "A observação passa de 500 letras — encurte.";
export const FRASE_FALHA_AO_SALVAR_FICHA =
  "Não deu para salvar a ficha. Confira a conexão e tente de novo — o que você escreveu continua aqui.";
export const FRASE_FICHA_NAO_EXISTE =
  "Essa ficha não existe mais (alguém apagou?). Volte à aba Fichas e confira.";
export const FRASE_MATERIAL_FORA_DO_ESTOQUE =
  "Um dos materiais não está mais no Estoque — tire a linha e escolha de novo.";
export const FRASE_FICHA_JA_USADA = "Essa ficha já foi usada num evento — arquive em vez de apagar.";
export const FRASE_FALHA_AO_ARQUIVAR = "Não deu para arquivar a ficha. Tente de novo.";
export const FRASE_FALHA_AO_DESARQUIVAR = "Não deu para desarquivar a ficha. Tente de novo.";
export const FRASE_FALHA_AO_APAGAR_FICHA = "Não deu para apagar a ficha. Tente de novo.";
export const FRASE_ERRO_CARREGAR_FICHAS =
  "Não deu para carregar as fichas. Confira a conexão e tente de novo.";
export const FRASE_TAXA_NAO_CONFIGURADA =
  "A taxa do cartão não está configurada — configure em Cadastros → Configuração financeira.";
export const FRASE_ERRO_CARREGAR_ESTOQUE_DA_FICHA =
  "Não deu para carregar o custo dos materiais do Estoque. Tente de novo.";

// ——— Eventos lançados pela ficha (quick 261211-guo, entrega 2 de 4) ———
// D-04: "Evento contratado", nunca "evento fechado" (a Agenda já tem "dia fechado").

export { ROTULO_EVENTO_CONTRATADO };
export const ROTULO_USAR_UMA_FICHA = "Usar uma ficha";
export const ROTULO_SEM_FICHA = "Sem ficha";
export const ROTULO_TEMA = "Tema (opcional)";
export const PLACEHOLDER_TEMA = "Ex.: Inverno na janela";
export const ROTULO_FICHA_NA_FOLHA = "Ficha";
export const ROTULO_TEMA_NA_FOLHA = "Tema";
export const DICA_USAR_UMA_FICHA =
  "Preenche o título, as vagas e o preço — dá para mudar depois. A conta do dia fica guardada no evento.";
// DP-05: a aula cobra cada inscrição pelo preço da data — pacote não tem preço por pessoa.
export const DICA_FICHA_DE_PACOTE_NA_AULA =
  "Fichas de pacote não aparecem aqui: a aula cobra cada inscrição por pessoa.";
// DP-12.
export const FRASE_FICHAS_NAO_CARREGARAM = "Não deu para carregar as fichas agora — lance sem ficha ou tente de novo.";
export const FRASE_NENHUMA_FICHA_DE_AULA = "Nenhuma ficha de aula ou oficina ativa — crie na aba Fichas.";
export const FRASE_NENHUMA_FICHA_DE_CONTRATADO =
  "Nenhuma ficha de aniversário ou evento contratado ativa — crie na aba Fichas, ou lance sem ficha.";
export const ROTULO_IR_PARA_FICHAS = "Abrir a aba Fichas";
export const FRASE_FICHA_INDISPONIVEL = "Essa ficha não está mais disponível — escolha outra ou lance sem ficha.";
export const FRASE_TEMA_LONGO = "O tema passa de 80 letras — encurte.";

// Locais do evento contratado (DP-02).
export const ROTULO_LOCAL_DO_EVENTO = "Onde";
export const ROTULO_NO_ATELIE = "No ateliê";
export const ROTULO_NO_LOCAL_DO_CLIENTE = "No local do cliente";
export const ROTULO_ENDERECO = "Endereço (opcional)";
export const PLACEHOLDER_ENDERECO = "Rua, número, bairro";
export function textoLocalCurto(local: "atelie" | "cliente"): string {
  return local === "atelie" ? "no ateliê" : "no local do cliente";
}

export function textoConvidados(convidados: number): string {
  return convidados === 1 ? "1 convidado" : `${convidados} convidados`;
}

// "Aniversário da Lia · 12 convidados · no ateliê".
export function linhaDoContratado(convidados: number, local: "atelie" | "cliente"): string {
  return `${textoConvidados(convidados)} · ${textoLocalCurto(local)}`;
}

// Campos do contratado.
export const ROTULO_CLIENTE_DO_EVENTO = "Cliente";
export const ROTULO_TITULO_DO_CONTRATADO = "Título";
export const PLACEHOLDER_TITULO_DO_CONTRATADO = "Ex.: Aniversário da Lia";
export const ROTULO_CONVIDADOS = "Convidados";
export const ROTULO_VALOR_DO_EVENTO = "Valor do evento (R$)";
export function textoValorPelaFicha(valor: string): string {
  return `pela ficha: ${valor}`;
}
export const ROTULO_COBRANCA = "Cobrança";
export const ROTULO_DE_UMA_VEZ = "De uma vez";
export const ROTULO_PARCELADO = "Parcelado";
export const ROTULO_NUMERO_DE_VEZES = "Em quantas vezes";
export const TITULO_PREVIA_DAS_PARCELAS = "Parcelas";
export const DICA_VENDA_DO_CONTRATADO =
  "A venda nasce no Financeiro com as parcelas em aberto; o Caixa marca “Recebi” quando o dinheiro entrar.";
export const ROTULO_LANCAR_EVENTO = "Lançar evento";
export const ROTULO_LANCANDO_EVENTO = "Lançando…";

// Erros do contratado (validação no servidor).
export const FRASE_TITULO_DO_CONTRATADO = "Dê um título ao evento (até 120 letras).";
export const FRASE_ESCOLHA_O_CLIENTE = "Escolha o cliente (ou cadastre pelo nome).";
export const FRASE_CONVIDADOS = "Os convidados são um número inteiro de 1 a 999.";
export const FRASE_LOCAL_DO_EVENTO = "Escolha onde: no ateliê ou no local do cliente.";
export const FRASE_ENDERECO_LONGO = "O endereço passa de 200 letras — encurte.";
export const FRASE_VALOR_DO_EVENTO = "Informe o valor do evento, maior que zero (ex.: 940,00).";
export const FRASE_FALHA_AO_LANCAR_CONTRATADO = "Não deu para lançar o evento agora. Nada foi gravado — tente de novo.";

// As parcelas do contratado (D-06, DP-06) — frases da regra pura `planejarCobrancaDoContratado`.
export const MAXIMO_DE_VEZES_DO_CONTRATADO = 12;
export const FRASE_VEZES_FORA_DA_FAIXA = `Escolha de 1 a ${MAXIMO_DE_VEZES_DO_CONTRATADO} vezes.`;
export const FRASE_SO_DE_UMA_VEZ = "O evento é hoje ou já passou — só dá para cobrar de uma vez.";
export function fraseNaoCabemParcelas(vezes: number, vesperaDiaMes: string, maximo: number): string {
  const saida = maximo <= 1 ? "cobre de uma vez" : `escolha no máximo ${maximo} vezes`;
  return `Até a véspera do evento (${vesperaDiaMes}) não cabem ${vezes} parcelas — ${saida}.`;
}
export function fraseValorPequenoDemais(vezes: number): string {
  return `O valor é pequeno demais para dividir em ${vezes} vezes.`;
}

// A linha LIVRE da venda (DP-07): "Evento contratado — Aniversário da Lia, 20/12/2026, 12 pessoas".
export function descricaoDaVendaDoContratado(titulo: string, dataDoEvento: string, convidados: number): string {
  const [ano, mes, dia] = dataDoEvento.split("-");
  return `${ROTULO_EVENTO_CONTRATADO} — ${titulo.trim()}, ${dia}/${mes}/${ano}, ${textoPessoas(convidados)}`;
}

// A folha do evento contratado (D-09).
export const TITULO_COBRANCA_DO_CONTRATADO = "Cobrança";
export const ROTULO_VALOR_TOTAL = "Valor";
export function textoParcelaRecebida(diaMes: string): string {
  return `Recebida em ${diaMes}`;
}
export function textoParcelaEmAberto(diaMes: string): string {
  return `Em aberto · vence ${diaMes}`;
}
export function textoParcelaVencida(diaMes: string): string {
  return `Vencida em ${diaMes}`;
}
export function rotuloAbrirVenda(numero: number): string {
  return `Abrir a venda nº ${numero} no Financeiro`;
}
export function fraseVendaCanceladaNoFinanceiro(numero: number): string {
  return `A venda nº ${numero} foi cancelada no Financeiro.`;
}

// Cancelar o contratado (D-10, DP-09): a venda nunca é cancelada pela Agenda (AGE-20).
export function fraseVendaContinuaAoCancelar(numero: number, parcelasEmAberto: number, emAberto: string): string {
  const parcelas = parcelasEmAberto === 1 ? "1 parcela em aberto" : `${parcelasEmAberto} parcelas em aberto`;
  return `A venda nº ${numero} continua ativa no Financeiro, com ${parcelas} (${emAberto}). Cancelar o evento não cancela a venda — se o cliente não vai pagar, cancele a venda no Financeiro.`;
}
export function rotuloAbrirVendaCurto(numero: number): string {
  return `Abrir a venda nº ${numero}`;
}
export function tituloConfirmarCancelarContratado(diaDaSemana: string, diaMes: string): string {
  return `Cancelar o evento de ${diaDaSemana}, ${diaMes}?`;
}
export const TOAST_CONTRATADO_CANCELADO =
  "Evento cancelado. A venda continua no Financeiro — se o cliente não vai pagar, cancele a venda lá.";
export const DICA_TIPO_CONTRATADO =
  "Aniversário, empresa: aparece na Agenda e no Início, nunca no site. Errou? Cancele o evento e lance de novo.";
export function toastContratadoLancado(numero: number): string {
  return `Evento lançado. A venda nº ${numero} está no Financeiro com as parcelas em aberto.`;
}

// ——— "Aconteceu: dar baixa" (quick 261211-jgz, entrega 3 de 4) ———

export const ROTULO_ABRIR_BAIXA = "Aconteceu: dar baixa";
export function tituloDaBaixa(titulo: string, diaMes: string): string {
  return `Aconteceu: ${titulo} · ${diaMes}`;
}
export const ROTULO_PESSOAS_QUE_VIERAM = "Quantas pessoas vieram";
export const DICA_PESSOAS_DA_AULA = "Começa nas presenças marcadas “Veio”. Corrija se alguém veio sem marcar.";
export const DICA_PESSOAS_DO_CONTRATADO = "Começa nos convidados. Corrija se vieram mais ou menos.";
export const ROTULO_MATERIAL_DA_BAIXA = "Material que saiu do Estoque";
export const ROTULO_ACRESCENTAR_ITEM_DO_ESTOQUE = "Acrescentar item do Estoque";
export const ROTULO_ACRESCENTAR = "Acrescentar";
export const ROTULO_ESCOLHA_UM_ITEM = "Escolha um item…";
export const FRASE_SEM_MATERIAL_NA_BAIXA = "A ficha não tem material — acrescente se usou algum.";
export function textoDuraveisDaBaixa(nomes: readonly string[], parte: string): string {
  return `Duráveis (não saem do Estoque): ${nomes.join(", ")} — parte deste evento ≈ ${parte}`;
}
export const ROTULO_OUTROS_CUSTOS_DA_BAIXA = "Outros custos";
export const ROTULO_CUSTO_AVULSO = "Custo avulso";
export const ROTULO_ACRESCENTAR_CUSTO_AVULSO = "Acrescentar custo avulso";
export const FRASE_SEM_CUSTO_NA_BAIXA = "A ficha não tem outros custos — acrescente um custo avulso se teve algum.";
export const FRASE_CONTAS_A_PAGAR_DA_BAIXA =
  "Entram no Caixa como contas a pagar, vencendo hoje — marque “Paguei” lá quando pagar.";
export const FRASE_LINHAS_ZERADAS_NAO_VAO =
  "Linhas com quantidade ou valor vazio ou zero ficam de fora: não saem do Estoque nem viram conta.";
export const ROTULO_DAR_BAIXA = "Dar baixa";
export const ROTULO_CONFIRMAR_BAIXA = "Confirmar baixa";
export const ROTULO_DANDO_BAIXA = "Dando baixa…";
export const ROTULO_VOLTAR_DA_CONFIRMACAO = "Voltar e corrigir";
export function ariaRemoverDaBaixa(nome: string): string {
  return `Remover ${nome}`;
}
export function ariaQuantidadeDaBaixa(nome: string, unidade: string): string {
  return `Quantidade de ${nome} (${unidade})`;
}
export function ariaValorDoCustoDaBaixa(descricao: string): string {
  return `Valor de ${descricao} (R$)`;
}
// DP-07: dito ANTES de confirmar — a baixa não se desfaz aqui, e onde corrigir.
export const FRASE_BAIXA_NAO_SE_DESFAZ =
  "Dar baixa é uma vez só e não se desfaz aqui. O material sai do Estoque agora e as contas entram no Caixa a pagar. Errou um material? Corrija no Estoque pela contagem. Errou uma conta? Corrija ou cancele no Caixa.";
export function resumoDaBaixa(materiais: number, contas: number, total: string): string {
  const linhaMateriais = materiais === 1 ? "1 material" : `${materiais} materiais`;
  const linhaContas = contas === 1 ? "1 conta a pagar" : `${contas} contas a pagar`;
  return `Sai do Estoque: ${linhaMateriais}. Entram no Caixa: ${linhaContas}, ${total}, vencendo hoje.`;
}
export function toastBaixaFeita(materiais: number, contas: number): string {
  const linhaMateriais = materiais === 1 ? "1 material" : `${materiais} materiais`;
  const linhaContas = contas === 1 ? "1 conta" : `${contas} contas`;
  return `Baixa feita: ${linhaMateriais} no Estoque e ${linhaContas} no Caixa`;
}
export function textoBaixaFeita(diaMes: string, pessoas: number): string {
  return `Baixa feita em ${diaMes} · ${textoPessoas(pessoas)}`;
}
export const FRASE_BAIXA_JA_FEITA =
  "Este evento já teve baixa — nada foi lançado de novo. Recarregue a página para ver o resultado.";
export const FRASE_BAIXA_ANTES_DA_DATA = "Este evento ainda não aconteceu — a baixa abre no dia do evento.";
export const FRASE_BAIXA_EVENTO_CANCELADO = "Esta data foi cancelada — não há baixa para dar.";
export const FRASE_BAIXA_NAO_ACEITA =
  "Só aulas e oficinas lançadas pela ficha e eventos contratados têm baixa.";
export const FRASE_BAIXA_EVENTO_SUMIU = "Este evento não existe mais — recarregue a agenda.";
export const FRASE_CATEGORIA_CUSTOS_DE_EVENTOS_AUSENTE =
  "A categoria “Custos de eventos” não está no banco — a migração 0039 foi aplicada?";
export const FRASE_FALHA_AO_DAR_BAIXA = "Não deu para dar baixa agora. Nada foi gravado — tente de novo.";
export const FRASE_NAO_CANCELA_DEPOIS_DA_BAIXA = "Este evento já teve baixa — não dá para cancelar a data.";
export const FRASE_PESSOAS_DA_BAIXA = `Quantas pessoas vieram: um número inteiro de 0 a ${LIMITE_DE_PESSOAS}.`;
export const FRASE_QUANTIDADE_DA_BAIXA = "Escreva a quantidade que saiu, maior que zero (ex.: 3 ou 0,5).";
export const FRASE_MATERIAIS_DEMAIS_NA_BAIXA = "No máximo 40 materiais numa baixa.";
export const FRASE_CUSTOS_DEMAIS_NA_BAIXA = "No máximo 30 custos numa baixa.";
export const FRASE_ESCOLHA_ITEM_DA_BAIXA = "Escolha o item do Estoque antes de acrescentar.";

// ——— Previsto × realizado e Números por tipo (quick 261211-jgz, Tarefa 2) ———

export const TITULO_PREVISTO_X_REALIZADO = "Previsto × realizado";
export const ROTULO_PREVISTO = "Previsto";
export const ROTULO_REALIZADO = "Realizado";
export const ROTULO_DIFERENCA = "Diferença";
export const ROTULO_TAXA_DO_CARTAO = "Taxa do cartão";
export const FRASE_SEM_FICHA_SEM_PREVISTO = "Sem ficha: não há previsto para comparar.";
export function textoParteDosDuraveis(parte: string): string {
  return `inclui ${parte} de duráveis (parte deste evento)`;
}
export function textoAindaEmAReceber(valor: string): string {
  return `Ainda em A receber: ${valor} (fora da receita até ser recebido).`;
}
export const TITULO_SAIU_DO_ESTOQUE = "Saiu do Estoque";
export const FRASE_NADA_SAIU_DO_ESTOQUE = "Nenhum material saiu do Estoque nesta baixa.";
export const TITULO_CONTAS_LANCADAS = "Contas lançadas no Caixa";
export const FRASE_NENHUMA_CONTA_LANCADA = "Nenhuma conta foi lançada nesta baixa.";
export function textoContaDoEvento(numero: number, valor: string, situacao: "a_pagar" | "paga" | "cancelada"): string {
  const onde = situacao === "paga" ? "paga" : situacao === "cancelada" ? "cancelada no Caixa" : "a pagar no Caixa";
  return `Conta nº ${numero} · ${valor} · ${onde}`;
}
export function rotuloAbrirConta(numero: number): string {
  return `Abrir a conta nº ${numero} no Caixa`;
}
export const TITULO_EVENTOS_COM_BAIXA = "Eventos com baixa";
export const FRASE_NENHUM_EVENTO_COM_BAIXA = "Nenhum evento com baixa neste mês.";
export const NOTA_EVENTOS_COM_BAIXA =
  "Só eventos com baixa feita, do dia 1 até hoje. Custos = material baixado, parte dos duráveis, contas lançadas e taxa do cartão.";
export const ROTULO_TIPO_DE_EVENTO = "Tipo";
export const ROTULO_EVENTOS = "Eventos";
export const ROTULO_CUSTOS_LANCADOS = "Custos lançados";
export const ROTULO_TOTAL = "Total";
export const TITULO_FALTA_DAR_BAIXA = "Falta dar baixa";
export function linhaFaltaDarBaixa(titulo: string, diaMes: string): string {
  return `${titulo} · ${diaMes}`;
}
export function textoEMaisPendentes(quantos: number): string {
  return quantos === 1 ? "e mais 1 evento" : `e mais ${quantos} eventos`;
}
