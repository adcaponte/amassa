// As frases das INDICAÇÕES na GESTÃO (quick 261215-0og), num lugar só: as telas, os esquemas e as ações leem
// daqui, e o e2e procura por elas. Erro em linguagem humana, dizendo o que fazer. Os textos do SITE moram em
// `conteudo/site.ts` (chave `indicacoes`). As frases do protótipo (`Claude outputs/indicacoes/prototipo.html`)
// estão palavra por palavra; as que não vieram de lá estão listadas no SUMMARY da quick, para o Theo revisar.

export const TITULO_INDICACOES = "Indicações";
export function subtituloDasIndicacoes(dominio: string): string {
  return `O que aparece em ${dominio}/indicacoes`;
}
export const ROTULO_NOVA_INDICACAO = "+ Nova indicação";
export const NOTA_DE_RODAPE =
  "A ordem aqui é a ordem no site, dentro de cada tipo. Fixadas aparecem primeiro, no topo da página.";
export const TEXTO_VAZIO = 'Nenhuma indicação ainda. Toque em "+ Nova indicação".';

// Os números do topo.
export const ROTULO_NO_SITE = "No site";
export const ROTULO_ESCONDIDAS = "Escondidas";
export const ROTULO_CLIQUES_30 = "Cliques em 30 dias";

// A linha da lista.
export const TAG_AFILIADO = "afiliado";
export const TAG_FIXADA = "fixada";
export function textoDoCupom(cupom: string): string {
  return `cupom ${cupom}`;
}
export function textoDeCliques(quantos: number): string {
  return quantos === 1 ? "1 clique" : `${quantos} cliques`;
}
export function rotuloSubir(titulo: string): string {
  return `Subir ${titulo}`;
}
export function rotuloDescer(titulo: string): string {
  return `Descer ${titulo}`;
}
export function rotuloMostrarNoSiteDe(titulo: string): string {
  return `Mostrar ${titulo} no site`;
}
export const ROTULO_EDITAR = "Editar";
export function rotuloEditar(titulo: string): string {
  return `Editar ${titulo}`;
}

// A folha.
export const TITULO_FOLHA_NOVA = "Nova indicação";
export const TITULO_FOLHA_EDITAR = "Editar indicação";
export const DESCRICAO_FOLHA = "Cole o link, dê um nome e escolha o tipo. O resto é opcional.";
export const ROTULO_LINK = "Link";
export const PLACEHOLDER_LINK = "Cole aqui o link (Mercado Livre, Shopee, site…)";
export const ROTULO_NOME = "Nome";
export const PLACEHOLDER_NOME = "Ex.: Papel aquarela 300 g";
export const ROTULO_NOTA = "Por que a gente indica";
export const DICA_NOTA = "uma frase, aparece embaixo do nome";
export const ROTULO_TIPO = "Tipo";
export const ROTULO_NOVO_TIPO_OPCAO = "+ Novo tipo…";
export const ROTULO_NOME_DO_NOVO_TIPO = "Nome do novo tipo";
export const ROTULO_CUPOM = "Cupom";
export const DICA_CUPOM = "opcional";
export const ROTULO_FOTO = "Foto";
export const DICA_FOTO = "opcional; sem foto, aparece a inicial";
export const ROTULO_ESCOLHER_FOTO = "Escolher foto";
export const ROTULO_TROCAR_FOTO = "Trocar a foto";
export const ROTULO_TIRAR_FOTO = "Tirar a foto";
export const ROTULO_DESFAZER_FOTO = "Manter a foto de antes";
export const TEXTO_FOTO_SAI = "A foto sai ao gravar.";
export const TEXTO_PREPARANDO_FOTO = "Preparando a foto…";
export const ROTULO_AFILIADO = "Link de afiliado";
export const EXPLICACAO_AFILIADO = 'Marca "afiliado" no site e avisa o Google (rel="sponsored")';
export const ROTULO_FIXAR = "Fixar no topo";
export const EXPLICACAO_FIXAR = 'Entra em "Mais usados", antes de tudo';
export const ROTULO_MOSTRAR_NO_SITE = "Mostrar no site";
export const ROTULO_GRAVAR = "Gravar";
export const ROTULO_GRAVANDO = "Gravando…";
export const ROTULO_CANCELAR = "Cancelar";
export const ROTULO_REMOVER = "Remover";

// Os avisos (sonner), com "Desfazer" de 7 s (D-08).
export const TOAST_CRIADA_NO_SITE = "Indicação criada. Ela já aparece no site.";
export const TOAST_CRIADA_ESCONDIDA = "Indicação criada. Ela fica escondida do site.";
export const TOAST_ATUALIZADA = "Indicação atualizada.";
export const TOAST_APARECE = "Aparece no site.";
export const TOAST_ESCONDIDA = "Escondida do site.";
export const TOAST_REMOVIDA = "Indicação removida.";
export const TOAST_DESFEITO = "Desfeito.";
export const ROTULO_DESFAZER = "Desfazer";
// Quanto o "Desfazer" fica na tela (D-08: 7 s; a remoção só vai ao servidor quando o aviso acaba).
export const DURACAO_DO_DESFAZER = 7000;

// A confirmação da remoção (protótipo).
export function tituloRemover(titulo: string): string {
  return `Remover “${titulo}”?`;
}
export function corpoRemover(cliquesTotal: number): string {
  return `Some do site e da lista, com o histórico de ${cliquesTotal} cliques. Se for só para tirar do ar por um tempo, desligue "Mostrar no site".`;
}

// Erros dos esquemas (o que fazer, em frase humana).
export const FRASE_LINK_INVALIDO = "Cole o link completo, começando com https://";
export const FRASE_LINK_LONGO = "Esse link é longo demais (até 2048 caracteres). Use o link curto da loja.";
export const FRASE_NOME_VAZIO = "Dê um nome para a indicação.";
export const FRASE_NOME_LONGO = "O nome cabe em até 70 caracteres. Encurte um pouco.";
export const FRASE_NOTA_LONGA = "A frase cabe em até 140 caracteres. Encurte um pouco.";
export const FRASE_TIPO_VAZIO = "Escolha um tipo ou crie um novo.";
export const FRASE_TIPO_LONGO = "O nome do tipo cabe em até 30 caracteres.";
export const FRASE_CUPOM_INVALIDO =
  "O cupom aceita só letras sem acento, números, hífen e sublinhado, sem espaço, até 24 caracteres.";
export const FRASE_ID_INVALIDO = "Não deu para identificar a indicação. Atualize a página e tente de novo.";
export const FRASE_FOTO_INVALIDA = "Não deu para entender o que fazer com a foto. Atualize a página e tente de novo.";
export const FRASE_ESCOLHA_A_FOTO = "Escolha a foto antes de gravar, ou deixe sem foto.";
export const FRASE_FOTO_NAO_PROCESSOU =
  "Não deu para preparar essa foto. Tente outra (JPEG, PNG, WebP ou HEIC) ou grave sem foto.";
// As rotas da foto (a pública e a da gestão) — frases fixas, nunca o caminho nem o erro do sistema.
export const FRASE_FOTO_NAO_ENCONTRADA = "Foto não encontrada.";
export const FRASE_FOTO_NAO_ABRIU = "Não deu para abrir a foto agora. Tente de novo em instantes.";
export const FRASE_SEM_SESSAO = "Entre na gestão para ver a foto.";
export const FRASE_DIRECAO_INVALIDA = "Não deu para mover a indicação. Atualize a página e tente de novo.";
export const FRASE_FORMULARIO_INVALIDO = "Não deu para ler o formulário. Atualize a página e tente de novo.";
export const FRASE_NO_SITE_INVALIDO = "Não deu para ligar ou desligar. Atualize a página e tente de novo.";

// Erros das ações.
export const FRASE_NAO_EXISTE = "Essa indicação não existe mais. A lista foi atualizada.";
export const FRASE_FALHA_AO_SALVAR = "Não deu para salvar. Confira a conexão e tente de novo.";
export const FRASE_FALHA_AO_REMOVER = "Não deu para remover. A indicação voltou para a lista; tente de novo.";

// Estados da página.
export const TITULO_ERRO = "Não deu para carregar as indicações";
export const FRASE_ERRO_CARREGAR =
  "Confira a conexão e tente de novo. Se continuar, as indicações do site seguem no ar enquanto isso.";
export const ROTULO_TENTAR_DE_NOVO = "Tentar de novo";
export const ROTULO_VER_NO_SITE = "Ver no site";
