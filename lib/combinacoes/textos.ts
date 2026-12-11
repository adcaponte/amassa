// As frases das Combinações (quick 261211-1tx, esmaltação — entrega 3), num lugar só: as telas e as
// ações leem daqui, e o e2e procura por elas. Erro em linguagem humana, dizendo o que fazer.

export const TITULO_COMBINACOES = "Combinações";
export const ROTULO_VOLTAR_COMBINACOES = "Combinações";

// Página "Combinações" (grade).
export const TITULO_VAZIO_COMBINACOES = "Nenhuma combinação com foto ainda";
export const CORPO_VAZIO_COMBINACOES =
  "A ficha de uma combinação (argila + esmalte, como MAB07) aparece aqui quando a primeira foto dela é " +
  "salva. Abra uma ordem de produção, no card Peças toque em \"Fotos\" na linha que tem argila e esmalte " +
  "e tire ou escolha a foto da peça pronta.";
export const TITULO_BUSCA_VAZIA = "Nenhuma combinação encontrada";
export const CORPO_BUSCA_VAZIA = "Tente outro código, como B07, ou volte para Todas as argilas.";
export const ROTULO_TODAS_AS_ARGILAS = "Todas";
export const ARIA_FILTRO_ARGILA = "Filtrar por argila";
export const ROTULO_BUSCA = "Buscar combinação";
export const PLACEHOLDER_BUSCA = "Código ou nome, como B07";
export const TEXTO_SEM_FOTO = "Sem foto";
export const FRASE_ERRO_CARREGAR_COMBINACOES =
  "Não deu para carregar as combinações. Confira a conexão e tente de novo.";
export const FRASE_ERRO_CARREGAR_FICHA =
  "Não deu para carregar esta combinação. Confira a conexão e tente de novo.";
export const TITULO_ERRO = "Algo deu errado";
export const ROTULO_TENTAR_DE_NOVO = "Tentar de novo";

// Ficha.
export const TITULO_GALERIA = "Fotos";
export const TITULO_OBSERVACOES_GERAIS = "Observações da combinação";
export const DICA_OBSERVACOES_GERAIS =
  "O que vale para esta combinação em qualquer peça — por exemplo, \"com Laguna R40 por cima fica azulado\".";
export const PLACEHOLDER_OBSERVACOES_GERAIS = "Escreva aqui o que você aprendeu com esta combinação";
export const ROTULO_SALVAR = "Salvar";
export const ROTULO_SALVANDO = "Salvando…";
export const ROTULO_CANCELAR = "Cancelar";
export const ROTULO_EDITAR_OBSERVACAO = "Editar observação";
export const ROTULO_ADICIONAR_OBSERVACAO = "Adicionar observação";
export const ROTULO_USAR_COMO_CAPA = "Usar como capa";
export const ROTULO_CAPA = "Capa";
export const ROTULO_REMOVER_FOTO = "Remover foto";
export const ROTULO_REMOVENDO = "Removendo…";
export const ROTULO_VOLTAR = "Voltar";
export const TITULO_IRMAS = "Este esmalte em outras argilas";
export const TEXTO_SEM_IRMAS = "Nenhuma outra argila com este esmalte tem foto ainda.";
export const TEXTO_FICHA_SEM_FOTOS =
  "Esta combinação ainda não tem foto. Tire uma pela ordem de produção, na linha da peça.";
export const TOAST_CAPA_DEFINIDA = "Capa trocada.";
export const TOAST_OBSERVACAO_SALVA = "Observação salva.";
export const TOAST_OBSERVACOES_SALVAS = "Observações salvas.";
export const TOAST_FOTO_REMOVIDA = "Foto removida.";
export const PLACEHOLDER_OBSERVACAO_FOTO = "Como saiu da queima, quantas demãos, reagente por cima…";

export function textoOrdemDaFoto(numero: number, nome: string): string {
  return `Ordem nº ${numero} · ${nome}`;
}

export function textoEnviadaEm(dataCurta: string): string {
  return `Enviada em ${dataCurta}`;
}

// Folha de fotos da linha (página da ordem).
export const ROTULO_FOTOS = "Fotos";
export function ariaFotosDaLinha(codigo: string, quantas: number): string {
  if (quantas === 0) return `Fotos de ${codigo}: nenhuma ainda — adicionar`;
  return `Fotos de ${codigo}: ${quantas} ${quantas === 1 ? "foto" : "fotos"}`;
}
export function tituloFolhaFotos(codigo: string): string {
  return `Fotos · ${codigo}`;
}
export const ROTULO_TIRAR_FOTO = "Tirar foto";
export const ROTULO_ESCOLHER_DA_GALERIA = "Escolher da galeria";
export const ROTULO_OBSERVACAO_FOTO = "Observação (opcional)";
export const DICA_OBSERVACAO_FOTO =
  "Vai junto com as próximas fotos que você enviar daqui. Para uma foto já enviada, use Adicionar observação embaixo dela.";
export const ROTULO_ABRIR_FICHA = "Abrir a ficha da combinação";
export const TEXTO_LINHA_SEM_FOTOS = "Nenhuma foto desta linha ainda.";
export const ROTULO_FECHAR = "Fechar";
export function textoEnviando(atual: number, total: number): string {
  return total > 1 ? `Enviando foto ${atual} de ${total}…` : "Enviando foto…";
}
export function toastFotosEnviadas(quantas: number): string {
  return quantas === 1 ? "Foto salva na ficha da combinação." : `${quantas} fotos salvas na ficha da combinação.`;
}
export function textoDeOutraCombinacao(codigo: string): string {
  return `de ${codigo}`;
}

// Confirmação de remoção — diz o que se perde.
export const TITULO_CONFIRMAR_REMOVER_FOTO = "Remover esta foto?";
export const CORPO_CONFIRMAR_REMOVER_FOTO =
  "A foto e a observação dela saem da ficha da combinação e não voltam. A ordem e o plano não mudam.";

// Recusas das ações.
export const FRASE_FALHA_AO_SALVAR = "Não deu para salvar. Confira a conexão e tente de novo.";
export const FRASE_ORDEM_NAO_EXISTE = "Essa ordem não existe mais — volte para a Produção.";
export const FRASE_ORDEM_CANCELADA = "Esta ordem foi cancelada — não dá para guardar foto nela.";
export const FRASE_LINHA_NAO_EXISTE =
  "Essa linha do plano mudou ou saiu — recarregue a página e tente de novo.";
export const FRASE_LINHA_SEM_COMBINACAO =
  "Escolha a argila e o esmalte desta linha no \"Planejar\" antes de guardar a foto.";
export const FRASE_FOTO_NAO_EXISTE = "Essa foto já foi removida — recarregue a página.";
export const FRASE_COMBINACAO_NAO_EXISTE = "Essa combinação não existe — volte para Combinações.";
export const FRASE_OBSERVACAO_LONGA = "A observação passa de 500 letras. Encurte um pouco.";
export const FRASE_OBSERVACOES_LONGAS = "As observações passam de 2000 letras. Encurte um pouco.";
export const FRASE_ID_INVALIDO = "Esse identificador não é válido — recarregue a página e tente de novo.";

// As respostas de `GET /gestao/api/combinacoes/fotos/[id]` — fixas, nunca caminho nem erro do sistema.
export const FRASE_NAO_AUTORIZADO = "Não autorizado.";
export const FRASE_FOTO_NAO_ENCONTRADA = "Essa foto não existe.";
export const FRASE_NAO_DEU_PARA_LER_FOTO = "Não deu para ler essa foto.";
export const FRASE_FOTO_NAO_ABRIU = "A foto não abriu agora. Tente de novo em instantes.";
