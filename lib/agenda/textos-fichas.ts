// Textos da aba "Fichas" da Agenda (quick 261211-fa2, fichas de evento — entrega 1 de 4). Constantes e
// funções puras: nenhuma linha alcança React, Next, drizzle-orm, pg ou `@/db`. Erro em linguagem humana,
// dizendo o que fazer (CLAUDE.md §Mensagens).
import { formatarPercentual, formatarReais } from "@/lib/financeiro/formato";

import type { BaseDoCusto, MeioEstimado, ModeloDePreco, ModeloDePrecoDaFicha, TipoDeFichaEvento } from "./ficha-evento";
import { LIMITE_DE_PESSOAS } from "./ficha-evento";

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
