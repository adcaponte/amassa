// As frases do Portfólio na GESTÃO (quick 261213-2vu), num lugar só: as telas e as ações leem daqui, e o e2e
// procura por elas. Erro em linguagem humana, dizendo o que fazer. Os textos do SITE moram em
// `conteudo/site.ts` (chave `portfolio`).

export const TITULO_PORTFOLIO = "Portfólio";
export const DESCRICAO_PORTFOLIO =
  "As fotos das oficinas, das aulas, das pinturas e das peças. Cada álbum só aparece no site quando você liga \"Mostrar no site\" e ele tem pelo menos uma foto.";
export const ROTULO_VOLTAR_PORTFOLIO = "Portfólio";

// Seções da página.
export const TITULO_SECAO_OFICINAS = "Oficinas";
export const APOIO_SECAO_OFICINAS = "Um álbum por oficina. Ligue um evento da Agenda, se quiser.";
export const TITULO_VAZIO_OFICINAS = "Nenhum álbum de oficina ainda. Crie o primeiro com o botão acima.";
export const ROTULO_NOVO_ALBUM_DE_OFICINA = "Novo álbum de oficina";

export const SELO_NO_SITE = "No site";
export const SELO_SO_NA_GESTAO = "Só na gestão";
export const TEXTO_SEM_FOTO = "Sem foto";
export function textoQuantasFotos(quantas: number): string {
  if (quantas === 0) return "Nenhuma foto";
  return quantas === 1 ? "1 foto" : `${quantas} fotos`;
}

// Folha "Novo álbum de oficina".
export const TITULO_FOLHA_NOVO_ALBUM = "Novo álbum de oficina";
export const DESCRICAO_FOLHA_NOVO_ALBUM =
  "Dê um nome ao álbum. Se a oficina está na Agenda, escolha o evento e o nome e a data vêm dele.";
export const ROTULO_TITULO_DO_ALBUM = "Título";
export const PLACEHOLDER_TITULO_DO_ALBUM = "Oficina de pintura em azulejo";
export const ROTULO_DATA_DO_ALBUM = "Data (opcional)";
export const ROTULO_EVENTO_DO_ALBUM = "Evento da Agenda (opcional)";
export const ROTULO_SEM_EVENTO = "Sem evento";
export const TEXTO_SEM_EVENTOS_SUGERIDOS =
  "Nenhuma oficina da Agenda sem álbum por perto — crie o álbum só com o título.";
export const ROTULO_CRIAR_ALBUM = "Criar álbum";
export const ROTULO_CRIANDO = "Criando…";
export const ROTULO_CANCELAR = "Cancelar";
export const ROTULO_FECHAR = "Fechar";

// Página do álbum.
export const ROTULO_MOSTRAR_NO_SITE = "Mostrar no site";
export const EXPLICACAO_DESLIGADO = "Desligado: ninguém de fora vê este álbum.";
export const EXPLICACAO_LIGADO_VAZIO = "Ligado: aparece no site quando tiver a primeira foto.";
export const EXPLICACAO_LIGADO = "Ligado: este álbum está no site.";
export const ROTULO_VER_NO_SITE = "Ver no site";
export const TOAST_LIGADO = "O álbum foi para o site.";
export const TOAST_DESLIGADO = "O álbum saiu do site.";

export const TITULO_FOTOS = "Fotos";
export const TEXTO_ALBUM_SEM_FOTOS = "Este álbum ainda não tem foto. Tire ou escolha as fotos acima.";
export const ROTULO_TIRAR_FOTO = "Tirar foto";
export const ROTULO_ESCOLHER_DA_GALERIA = "Escolher da galeria";
export const ROTULO_DATA_DAS_FOTOS = "Data das fotos";
export const DICA_DATA_DAS_FOTOS = "Hoje, a menos que as fotos sejam de outro dia.";
export function textoEnviando(atual: number, total: number): string {
  return total > 1 ? `Enviando foto ${atual} de ${total}…` : "Enviando foto…";
}
export function toastFotosEnviadas(quantas: number): string {
  return quantas === 1 ? "Foto salva no álbum." : `${quantas} fotos salvas no álbum.`;
}
export function altDaFotoNaGestao(titulo: string, legenda: string | null): string {
  return legenda ?? `Foto de ${titulo}`;
}

export const TITULO_ERRO = "Algo deu errado";
export const ROTULO_TENTAR_DE_NOVO = "Tentar de novo";
export const FRASE_ERRO_CARREGAR_PORTFOLIO =
  "Não deu para carregar o portfólio. Confira a conexão e tente de novo.";
export const FRASE_ERRO_CARREGAR_ALBUM = "Não deu para carregar este álbum. Confira a conexão e tente de novo.";

// Recusas das ações e dos esquemas.
// O envio de uma foto caiu antes do servidor responder (rede ou arquivo recusado na porta).
export const FRASE_ENVIO_CAIU = "Não deu para enviar uma das fotos. Tente enviar só ela de novo; se não for, avise.";
export const FRASE_FALHA_AO_SALVAR = "Não deu para salvar. Confira a conexão e tente de novo.";
export const FRASE_ALBUM_NAO_EXISTE = "Esse álbum não existe mais — volte para o Portfólio.";
export const FRASE_FOTO_NAO_EXISTE = "Essa foto já foi removida — recarregue a página.";
export const FRASE_EVENTO_NAO_SERVE =
  "Esse evento não serve para um álbum de oficina (não existe, não é oficina ou foi cancelado). Escolha outro ou deixe sem evento.";
export const FRASE_EVENTO_JA_TEM_ALBUM =
  "Esse evento já tem um álbum. Abra o álbum dele no Portfólio ou escolha outro evento.";
export const FRASE_TITULO_VAZIO = "Escreva um título para o álbum.";
export const FRASE_TITULO_LONGO = "O título passa de 120 letras. Encurte um pouco.";
export const FRASE_LEGENDA_LONGA = "A legenda passa de 300 letras. Encurte um pouco.";
export const FRASE_DATA_INVALIDA = "Essa data não é válida. Escolha um dia no calendário.";
export const FRASE_DATA_DA_FOTO_INVALIDA = "Essa data não é válida. Escolha um dia de 2020 para cá.";
export const FRASE_DATA_DA_FOTO_NO_FUTURO = "A foto não pode ser de um dia que ainda não chegou. Escolha hoje ou antes.";
export const FRASE_ID_INVALIDO = "Esse identificador não é válido — recarregue a página e tente de novo.";
export const FRASE_TIPO_INVALIDO = "Essa galeria não existe — recarregue a página.";

// As respostas das rotas de foto (gestão e pública) — fixas, nunca caminho nem erro do sistema.
export const FRASE_NAO_AUTORIZADO = "Não autorizado.";
export const FRASE_FOTO_NAO_ENCONTRADA = "Essa foto não existe.";
export const FRASE_NAO_DEU_PARA_LER_FOTO = "Não deu para ler essa foto.";
export const FRASE_FOTO_NAO_ABRIU = "A foto não abriu agora. Tente de novo em instantes.";

// Tarefa 2 (quick 261213-2vu): as quatro seções, edição, capa, legenda e remoções.
export const TITULO_SECAO_AULAS = "Aulas";
export const APOIO_SECAO_AULAS = "Um álbum por turma. As fotos ficam agrupadas por mês no site.";
export const TITULO_VAZIO_AULAS = "Nenhuma turma ainda. Crie a turma na Agenda e o álbum dela aparece aqui.";
export const ROTULO_CRIAR_ALBUM_DA_TURMA = "Criar álbum";
export function ariaCriarAlbumDaTurma(nome: string): string {
  return `Criar o álbum da turma ${nome}`;
}
export const TEXTO_TURMA_INATIVA = "Turma encerrada";
export const TITULO_SECAO_PINTURAS = "Pinturas";
export const APOIO_SECAO_PINTURAS = "Uma galeria só, com as pinturas.";
export const TITULO_SECAO_PECAS = "Peças";
export const APOIO_SECAO_PECAS = "Uma galeria só, com as peças.";
export const ROTULO_ABRIR_GALERIA = "Abrir a galeria";
export const ROTULO_VER_PORTFOLIO_NO_SITE = "Ver o portfólio no site";

export const ROTULO_EDITAR_ALBUM = "Editar álbum";
export const TITULO_FOLHA_EDITAR_ALBUM = "Editar álbum";
export const DESCRICAO_FOLHA_EDITAR_ALBUM = "Mude o título e, numa oficina, a data e o evento da Agenda.";
export const ROTULO_SALVAR = "Salvar";
export const ROTULO_SALVANDO = "Salvando…";
export const TOAST_ALBUM_SALVO = "Álbum salvo.";

export const ROTULO_REMOVER_ALBUM = "Remover álbum";
export const TITULO_CONFIRMAR_REMOVER_ALBUM = "Remover este álbum?";
export function corpoConfirmarRemoverAlbum(titulo: string, quantidadeDeFotos: number): string {
  if (quantidadeDeFotos === 0) return `O álbum ${titulo} será apagado. Não dá para desfazer.`;
  const fotos = quantidadeDeFotos === 1 ? "a foto dele" : `as ${quantidadeDeFotos} fotos dele`;
  return `O álbum ${titulo} e ${fotos} serão apagados e saem do site. Não dá para desfazer.`;
}
export const TOAST_ALBUM_REMOVIDO = "Álbum removido.";

export const ROTULO_CAPA = "Capa";
export const ROTULO_USAR_COMO_CAPA = "Usar como capa";
export const TOAST_CAPA_DEFINIDA = "Capa trocada.";
export const ROTULO_ADICIONAR_LEGENDA = "Adicionar legenda";
export const ROTULO_EDITAR_LEGENDA = "Editar legenda";
export const PLACEHOLDER_LEGENDA = "O que aparece na foto";
export const TOAST_LEGENDA_SALVA = "Legenda salva.";
export const ROTULO_REMOVER_FOTO = "Remover foto";
export const ROTULO_REMOVENDO = "Removendo…";
export const ROTULO_VOLTAR = "Voltar";
export const TITULO_CONFIRMAR_REMOVER_FOTO = "Remover esta foto?";
export const CORPO_CONFIRMAR_REMOVER_FOTO = "A foto sai do álbum e do site. Não dá para desfazer.";
export const TOAST_FOTO_REMOVIDA = "Foto removida.";

export const FRASE_TURMA_NAO_EXISTE = "Essa turma não existe mais — recarregue a página.";
export const FRASE_SO_OFICINA_SE_REMOVE =
  "Só o álbum de oficina pode ser removido. O de aula é da turma, e Pinturas e Peças são fixos.";
export const FRASE_GALERIA_FIXA_NAO_MUDA = "Pinturas e Peças têm o nome fixo.";
