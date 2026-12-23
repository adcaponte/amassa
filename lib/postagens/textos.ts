// As frases das POSTAGENS (quick 261223-2bh), num lugar só: a tela, os esquemas e as ações leem daqui, e o e2e
// procura por elas. As do protótipo (`Claude outputs/postagens/prototipo.html`) estão palavra por palavra; as que não
// vieram de lá estão listadas no SUMMARY da quick, para o Theo revisar.
import { nomeDoMes } from "@/lib/agenda/semana";

import { diaCurto, horaCurta, type Formato, type Situacao } from "./regras";

export const TITULO_POSTAGENS = "Postagens";
export function subtituloDasPostagens(usuario: string): string {
  return `Instagram ${usuario}`;
}
export const ROTULO_NOVO_POST = "+ Novo post";

export const ROTULO_DO_FORMATO: Record<Formato, string> = {
  foto: "Foto",
  carrossel: "Carrossel",
  reels: "Reels",
  story: "Story",
  repost: "Repost de story",
};
export const ROTULO_DA_SITUACAO: Record<Situacao, string> = {
  planejado: "Planejado",
  pronto: "Pronto",
  postado: "Postado",
};
export const ROTULO_PASSOU_DO_DIA = "Passou do dia";

// As abas.
export const ARIA_ABAS = "Partes das Postagens";
export const ROTULO_ABA_CALENDARIO = "Calendário";
export function rotuloDaAbaIdeias(quantas: number): string {
  return `Ideias (${quantas})`;
}

// O ano, os meses e as vistas.
export const ROTULO_ANO = "Ano";
export const ROTULO_MES_ANTERIOR = "Mês anterior";
export const ROTULO_PROXIMO_MES = "Próximo mês";
export const ARIA_MESES = "Meses do ano";
export const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"] as const;
export const DIAS_CURTOS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"] as const;
export function textoDePosts(total: number): string {
  if (total === 0) return "nada ainda";
  return total === 1 ? "1 post" : `${total} posts`;
}
export const ARIA_VISTAS = "Visualização";
export const ROTULO_VISTA_MES = "Mês";
export const ROTULO_VISTA_LISTA = "Lista";

// Os números do mês.
export const ROTULO_NO_FEED = "no feed";
export const ROTULO_STORIES = "stories";
export const ROTULO_POSTADOS = "postados";

// Os filtros.
export const ARIA_FILTROS = "Filtrar por assunto";
export const ROTULO_TODOS = "Todos";
export const NOTA_DO_FILTRO_ANTES = "Mostrando só ";
export const NOTA_DO_FILTRO_DEPOIS = ". Os números contam todos os assuntos.";

export function fraseMesVazio(mes: string): string {
  return `Nada planejado em ${nomeDoMes(mes)}. Toque em + Novo post ou puxe uma das Ideias.`;
}

// O aviso de quem passou do dia.
export function avisoPassaram(quantos: number): { forte: string; pergunta: string } {
  return quantos === 1
    ? { forte: "1 post passou do dia.", pergunta: "Já foi postado?" }
    : { forte: `${quantos} posts passaram do dia.`, pergunta: "Já foram postados?" };
}
export const ROTULO_VER = "Ver";
export const ARIA_VER = "Ver o post mais antigo que passou do dia";

// O calendário.
export function tituloDaSemana(segunda: string, domingo: string): string {
  return `Semana de ${diaCurto(segunda)} a ${diaCurto(domingo)}`;
}
export const ROTULO_POST_NESTA_SEMANA = "+ Post nesta semana";
export const ROTULO_POST_NESTE_DIA = "+ Post neste dia";
export const TEXTO_SEMANA_VAZIA = "Nada planejado nesta semana.";
export function textoSemanaVaziaNoFiltro(assunto: string): string {
  return `Nada de ${assunto} nesta semana.`;
}
export const TEXTO_DIA_VAZIO = "Nada planejado neste dia.";
export function rotuloNovoPostNoDia(diaPorExtenso: string): string {
  return `Novo post: ${diaPorExtenso}`;
}
export const LEGENDA_EVENTO = "evento da Agenda (+ cria a divulgação)";
export const LEGENDA_DATA_ESPECIAL = "data especial";
export function textoDeEventos(total: number): string {
  return total === 1 ? "1 evento da Agenda" : `${total} eventos da Agenda`;
}

// O evento da Agenda.
export const TEXTO_NA_AGENDA = "Na Agenda:";
export const ROTULO_CRIAR_DIVULGACAO = "Criar post de divulgação";
export function rotuloDaDivulgacao(data: string | null): string {
  return data === null ? "✓ Divulgação em Ideias" : `✓ Divulgação em ${diaCurto(data)}`;
}
export function dicaDoEvento(titulo: string, inicio: string, situacao: "tem" | "criar" | "passou"): string {
  const base = `${titulo} às ${horaCurta(inicio)}`;
  if (situacao === "tem") return `${base}. Ver o post de divulgação`;
  return situacao === "criar" ? `${base}. ${ROTULO_CRIAR_DIVULGACAO}` : base;
}

// O círculo ✓.
export function rotuloDoCirculo(titulo: string, postado: boolean): string {
  return `${postado ? "Desmarcar postado" : "Marcar como postado"}: ${titulo}`;
}

// As Ideias.
export const EXPLICACAO_IDEIAS_ANTES = "Posts sem data. Quando decidir o dia, toque em ";
export const EXPLICACAO_IDEIAS_DEPOIS = " e ele vai para o calendário.";
export const ROTULO_AGENDAR = "Agendar";
export const ROTULO_ABRIR = "Abrir";
export function rotuloAgendar(titulo: string): string {
  return `${ROTULO_AGENDAR}: ${titulo}`;
}
export function rotuloAbrir(titulo: string): string {
  return `${ROTULO_ABRIR}: ${titulo}`;
}
export function textoIdeiasVazias(comFiltro: boolean): string {
  return `Nenhuma ideia guardada${comFiltro ? " neste assunto" : ""}. Use + Novo post sem data para guardar uma.`;
}

// A folha.
export const TITULO_FOLHA_NOVA = "Novo post";
export const TITULO_FOLHA_EDITAR = "Post";
export const DESCRICAO_FOLHA = "O planejamento de um post do Instagram. Só o título é obrigatório.";
export const ROTULO_TITULO = "Título (para vocês se lembrarem)";
export const PLACEHOLDER_TITULO = "Ex.: Do barro à peça";
export const ROTULO_FORMATO = "Formato";
export const ROTULO_DIA = "Dia";
export const ROTULO_HORA = "Hora (opcional)";
export const ROTULO_SEM_DATA = "Ainda sem data (fica em Ideias)";
export const ROTULO_ASSUNTO = "Assunto";
export const ROTULO_LEGENDA = "Legenda";
export const PLACEHOLDER_LEGENDA = "Pode deixar em branco e escrever depois.";
export function textoDoContador(quantos: number): string {
  return `${quantos.toLocaleString("pt-BR")} de 2.200 caracteres`;
}
export const ROTULO_COPIAR_LEGENDA = "Copiar legenda";
export const ROTULO_QUEM_FAZ = "Quem faz";
export const ROTULO_SITUACAO = "Situação";
export const ROTULO_LINK = "Link do post (opcional)";
export const PLACEHOLDER_LINK = "https://instagram.com/p/...";
export const ROTULO_ABRIR_LINK = "Abrir no Instagram";
export const ROTULO_SALVAR = "Salvar";
export const ROTULO_SALVANDO = "Salvando…";
export const ROTULO_CANCELAR = "Cancelar";
export const ROTULO_APAGAR = "Apagar";

// Sair sem salvar.
export const TITULO_SAIR = "Sair sem salvar?";
export const CORPO_SAIR = "O que você mudou neste post se perde.";
export const ROTULO_CONTINUAR = "Continuar editando";
export const ROTULO_SAIR = "Sair sem salvar";

// Apagar.
export function tituloApagar(titulo: string): string {
  return `Apagar “${titulo}”?`;
}
export function corpoApagar(temLink: boolean): string {
  return `Some o post, a legenda${temLink ? " e o link" : ""}. O que já está no Instagram não muda.`;
}
export const ROTULO_MANTER = "Manter";
export const ROTULO_APAGAR_POST = "Apagar post";

// Os avisos (sonner).
export function toastSalvo(data: string | null, hora: string | null): string {
  if (data === null) return "Guardado em Ideias.";
  return `Salvo para ${diaCurto(data)}${hora === null ? "" : ` às ${horaCurta(hora)}`}.`;
}
export const TOAST_POSTADO = "Marcado como postado.";
export const TOAST_VOLTOU = "Voltou para Pronto.";
export const TOAST_APAGADO = "Post apagado.";
export const TOAST_DESFEITO = "Desfeito.";
export const TOAST_COPIADA = "Legenda copiada. É só colar no Instagram.";
export const TOAST_NAO_COPIOU = "Não deu para copiar sozinho. A legenda está selecionada: copie por ela.";
export const ROTULO_DESFAZER = "Desfazer";
// Quanto o "Desfazer" fica na tela — o mesmo das Indicações (apagar só vai ao servidor quando o aviso acaba).
export const DURACAO_DO_DESFAZER = 7000;

// Erros dos esquemas (o que fazer, em frase humana).
export const FRASE_TITULO_VAZIO = "Dê um título curto ao post, para achar ele no calendário.";
export const FRASE_TITULO_LONGO = "O título cabe em até 120 caracteres. Encurte um pouco.";
export const FRASE_ESCOLHA_O_DIA = 'Escolha o dia ou marque "Ainda sem data".';
export const FRASE_DIA_INVALIDO = "Confira o dia: use uma data entre 2020 e 2099.";
export const FRASE_HORA_INVALIDA = "Confira a hora ou deixe em branco.";
export const FRASE_LEGENDA_LONGA = "A legenda passou de 5.000 caracteres. Corte um pouco para salvar.";
export const FRASE_LINK_INVALIDO = "Cole o link completo do post, começando com https://";
export const FRASE_LINK_LONGO = "Esse link é longo demais. Copie de novo pelo Instagram, em Compartilhar.";
export const FRASE_ASSUNTO_INVALIDO = "Escolha um assunto da lista.";
export const FRASE_RESPONSAVEL_INVALIDO = "Escolha quem faz. Essa pessoa não está mais na lista da casa.";
export const FRASE_FORMULARIO_INVALIDO = "Não deu para ler o formulário. Atualize a página e tente de novo.";

// Erros das ações.
export const FRASE_NAO_EXISTE = "Esse post não existe mais. O calendário foi atualizado.";
export const FRASE_MUDOU_EM_OUTRO_APARELHO =
  "Alguém mudou a situação desse post em outro aparelho. O calendário foi atualizado; confira e toque de novo.";
export const FRASE_FALHA_AO_SALVAR = "Não deu para salvar. Confira a conexão e tente de novo.";
export const FRASE_FALHA_AO_APAGAR = "Não deu para apagar. O post voltou para o calendário; tente de novo.";

// Estados da página.
export const TITULO_ERRO = "Não deu para carregar as postagens";
export const FRASE_ERRO_CARREGAR = "Confira a conexão e tente de novo. O que vocês planejaram continua guardado.";
export const ROTULO_TENTAR_DE_NOVO = "Tentar de novo";
