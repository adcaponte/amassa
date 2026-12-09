// As frases da seção "Informações e logins" do Início (quick 261209-fxm, 09/12/2026). Módulo sem
// import: não lê React nem o banco. Nenhuma frase aqui fala em senha a não ser para dizer que não há
// senha — o Login é só o lembrete do que se digita para entrar (decisão do Theo).

// O bloco e as duas colunas.
export const TITULO_DO_BLOCO_LOGINS = "Informações e logins";
export const TITULO_DADOS_DA_EMPRESA = "Dados da empresa";
export const TITULO_LOGINS = "Logins";

// Ações.
// O "Add login" do Theo, em português.
export const ROTULO_ADICIONAR_LOGIN = "Adicionar login";
export const ROTULO_COPIAR_TUDO = "Copiar tudo";
export const ROTULO_EDITAR = "Editar";
export const ROTULO_REMOVER = "Remover";
export const ROTULO_EDITAR_NO_CADASTRO = "editar no cadastro";
export const ETIQUETA_FORNECEDOR = "fornecedor";
export const ROTULO_LINHA_SITE = "Site";
export const ROTULO_LINHA_LOGIN = "Login";

// `aria-label` dos botões só com ícone (e dos verbos curtos), com o nome de quem é.
// `rotulo` é o da linha da empresa ("CNPJ", "razão social"…).
export function ariaCopiarDaEmpresa(rotulo: string): string {
  return `Copiar ${rotulo}`;
}
export function ariaCopiarSite(nome: string): string {
  return `Copiar o site de ${nome}`;
}
export function ariaCopiarLogin(nome: string): string {
  return `Copiar o login de ${nome}`;
}
export function ariaAbrirSite(nome: string): string {
  return `Abrir o site de ${nome} numa aba nova`;
}
export function ariaEditarLogin(nome: string): string {
  return `Editar o login de ${nome}`;
}
export function ariaRemoverLogin(nome: string): string {
  return `Remover o login de ${nome}`;
}
export function ariaEditarNoCadastro(nome: string): string {
  return `Editar ${nome} no cadastro de fornecedores`;
}
// Começa pelo texto visível do botão ("Copiar tudo"), para o nome acessível conter o que se vê.
export const ARIA_COPIAR_TUDO = "Copiar tudo: os dados da empresa";

// Toasts.
export function toastCopiado(valor: string): string {
  return `Copiado: ${valor}`;
}
export function toastNaoDeuParaCopiar(valor: string): string {
  return `Não deu para copiar. Está aqui: ${valor}`;
}
export const TOAST_EMPRESA_COPIADA = "Dados da empresa copiados.";
export const TOAST_EMPRESA_NAO_COPIADA = "Não deu para copiar. Selecione o texto e copie à mão.";
export const TOAST_LOGIN_ADICIONADO = "Login adicionado.";
export const TOAST_LOGIN_ATUALIZADO = "Login atualizado.";
export const TOAST_LOGIN_REMOVIDO = "Login removido.";

// Estados vazio e de erro da coluna dos logins.
export const FRASE_VAZIO_LOGINS =
  "Nenhum login guardado ainda. Toque em “Adicionar login” ou preencha o Site ou o Login de um fornecedor no cadastro.";
export const TITULO_ERRO = "Algo não funcionou.";
export const FRASE_ERRO_LOGINS = "Não deu para carregar os logins. Verifique a internet e tente de novo.";

// A folha "Adicionar login" / "Editar login" — três campos, nenhum de senha.
export const TITULO_FOLHA_NOVO = "Adicionar login";
export const TITULO_FOLHA_EDITAR = "Editar login";
export const ROTULO_NOME = "Nome";
export const ROTULO_SITE = "Site";
export const ROTULO_LOGIN = "Login";
export const PLACEHOLDER_NOME = "Nome do site ou serviço";
export const PLACEHOLDER_SITE = "https://…";
export const PLACEHOLDER_LOGIN = "cnpj, email ou usuário";
export const DICA_FOLHA = "Sem senha: o login é só o lembrete do que se digita para entrar.";
export const ROTULO_SALVAR_LOGIN = "Salvar login";
export const ROTULO_SALVANDO = "Salvando…";
export const ROTULO_VOLTAR = "Voltar";
export const ROTULO_FECHAR = "Fechar";

// Erros (o Zod do servidor e as ações).
export const FRASE_NOME_VAZIO = "Diga o nome do site.";
export const FRASE_NOME_LONGO = "O nome pode ter até 120 caracteres.";
export const FRASE_SITE_LONGO = "O site pode ter até 300 caracteres.";
export const FRASE_LOGIN_LONGO = "O login pode ter até 160 caracteres.";
export const FRASE_SITE_OU_LOGIN = "Preencha o site ou o login — um dos dois basta.";
export const FRASE_LOGIN_NAO_EXISTE = "Esse login não está mais na lista. Feche e confira o Início.";
export const FRASE_FALHA_AO_SALVAR =
  "Não deu para salvar. Nada foi gravado — verifique a internet e tente de novo.";

// A confirmação de remover (`AlertDialog`) — diz o que se perde.
export function tituloRemoverLogin(nome: string): string {
  return `Remover o login de ${nome}?`;
}
export const CORPO_REMOVER_LOGIN =
  "Some do Início o cartão com o nome, o site e o login anotados aqui. Não dá para desfazer — para ter de volta, é preciso adicionar de novo.";
export const ROTULO_REMOVER_LOGIN = "Remover login";
export const ROTULO_REMOVENDO = "Removendo…";
export const FRASE_FALHA_AO_REMOVER =
  "Não deu para remover. Nada foi apagado — verifique a internet e tente de novo.";
