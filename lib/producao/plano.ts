// Módulo puro da Produção — o PLANO de uma peça da ordem (quick 261211-0zn, esmaltação — entrega 2;
// desenho do Theo no chat em 11/12/2026). A peça é dividida em LINHAS, cada uma com a quantidade, a
// argila e o esmalte (itens do Estoque) e se vai pintada. Nenhuma linha alcança React, Next,
// drizzle-orm, pg ou `@/db`.
//
// A regra, uma frase por item:
//   * as linhas de uma peça somam as peças FEITAS (pedido + a mais) — o plano não mexe nesses números,
//     é só uma camada por cima de `ordem_pecas`;
//   * a PRIMEIRA linha fica com o resto ("a primeira linha fica com o resto", artefato do Theo):
//     dividir, mexer no −/+ de outra linha, remover outra linha e mudar o a mais mexem nela;
//   * toda linha tem pelo menos 1 peça — o que deixaria a primeira com 0 ou menos é recusado;
//   * a primeira linha nunca se remove;
//   * marcar "pintada" põe o esmalte Transparente (código T00), quando ele existe — dá para trocar;
//   * peça sem argila, esmalte nem pintada em linha nenhuma fica SEM plano (as linhas não se gravam):
//     é o jeito de desfazer um plano, e a peça volta a se comportar como antes.

export type LinhaDoPlano = {
  // `null` = linha nova, ainda não gravada.
  id: string | null;
  quantidade: number;
  argilaItemId: string | null;
  esmalteItemId: string | null;
  pintada: boolean;
};

export type ResultadoDoPlano =
  | { ok: true; linhas: LinhaDoPlano[] }
  | { ok: false; erro: string };

export const CODIGO_DO_TRANSPARENTE = "T00";
export const LINHAS_POR_PECA_MAXIMO = 50;

export const FRASE_PRIMEIRA_LINHA_SEM_PECAS =
  "A primeira linha ficaria sem peças. Diminua outra linha antes.";
export const FRASE_LINHA_COM_UMA_PECA = "Cada linha precisa de pelo menos 1 peça. Para tirar a linha, use Remover.";
export const FRASE_PRIMEIRA_LINHA_NAO_SE_REMOVE =
  "A primeira linha fica com o resto das peças e não se remove.";
export const FRASE_LINHAS_DEMAIS = `Uma peça pode ter no máximo ${LINHAS_POR_PECA_MAXIMO} linhas no plano.`;

export function fraseSomaDoPlano(soma: number, feitas: number): string {
  return `As linhas somam ${soma} peças, mas a peça tem ${feitas} para fazer. Confira as quantidades e salve de novo.`;
}

export function fraseAMaisSemEspacoNoPlano(feitas: number, outras: number): string {
  return `Com ${feitas} peças para fazer, a primeira linha do plano ficaria sem peças — as outras linhas já somam ${outras}. Diminua as outras linhas no Planejar antes.`;
}

// As peças que a bancada faz: pedido + a mais (a mesma conta de `totalDeFeitas`).
export function feitasDaPeca(quantidade: number, aMais: number): number {
  return quantidade + aMais;
}

// O plano que abre o "Planejar" numa peça ainda sem plano: uma linha só, com todas as peças.
export function linhaInicial(feitas: number): LinhaDoPlano {
  return { id: null, quantidade: feitas, argilaItemId: null, esmalteItemId: null, pintada: false };
}

// As linhas que o "Planejar" mostra: as gravadas, ou a inicial quando a peça não tem plano.
export function linhasParaEditar(gravadas: readonly LinhaDoPlano[], feitas: number): LinhaDoPlano[] {
  return gravadas.length > 0 ? gravadas.map((linha) => ({ ...linha })) : [linhaInicial(feitas)];
}

function somaDasOutras(linhas: readonly LinhaDoPlano[]): number {
  return linhas.slice(1).reduce((soma, linha) => soma + linha.quantidade, 0);
}

// A primeira linha passa a ter `feitas − Σ outras`. Recusa se ficaria com menos de 1.
export function reequilibrar(linhas: readonly LinhaDoPlano[], feitas: number): ResultadoDoPlano {
  if (linhas.length === 0) {
    return { ok: true, linhas: [] };
  }
  const outras = somaDasOutras(linhas);
  const primeira = feitas - outras;
  if (primeira < 1) {
    return { ok: false, erro: fraseAMaisSemEspacoNoPlano(feitas, outras) };
  }
  return { ok: true, linhas: [{ ...linhas[0], quantidade: primeira }, ...linhas.slice(1)] };
}

// "+ Dividir em outra linha": uma linha nova, com 1 peça, no fim; a primeira cede essa peça.
export function dividir(linhas: readonly LinhaDoPlano[]): ResultadoDoPlano {
  if (linhas.length === 0) {
    return { ok: false, erro: FRASE_PRIMEIRA_LINHA_SEM_PECAS };
  }
  if (linhas.length >= LINHAS_POR_PECA_MAXIMO) {
    return { ok: false, erro: FRASE_LINHAS_DEMAIS };
  }
  if (linhas[0].quantidade <= 1) {
    return { ok: false, erro: FRASE_PRIMEIRA_LINHA_SEM_PECAS };
  }
  return {
    ok: true,
    linhas: [
      { ...linhas[0], quantidade: linhas[0].quantidade - 1 },
      ...linhas.slice(1),
      { id: null, quantidade: 1, argilaItemId: null, esmalteItemId: null, pintada: false },
    ],
  };
}

// O −/+ de uma linha que NÃO é a primeira (a primeira não tem stepper: fica com o resto).
export function ajustar(
  linhas: readonly LinhaDoPlano[],
  indice: number,
  delta: -1 | 1,
): ResultadoDoPlano {
  if (indice <= 0 || indice >= linhas.length) {
    return { ok: false, erro: FRASE_PRIMEIRA_LINHA_SEM_PECAS };
  }
  const nova = linhas[indice].quantidade + delta;
  if (nova < 1) {
    return { ok: false, erro: FRASE_LINHA_COM_UMA_PECA };
  }
  const primeira = linhas[0].quantidade - delta;
  if (primeira < 1) {
    return { ok: false, erro: FRASE_PRIMEIRA_LINHA_SEM_PECAS };
  }
  return {
    ok: true,
    linhas: linhas.map((linha, i) =>
      i === 0 ? { ...linha, quantidade: primeira } : i === indice ? { ...linha, quantidade: nova } : linha,
    ),
  };
}

// Remover uma linha que NÃO é a primeira: as peças dela voltam para a primeira.
export function remover(linhas: readonly LinhaDoPlano[], indice: number): ResultadoDoPlano {
  if (indice <= 0 || indice >= linhas.length) {
    return { ok: false, erro: FRASE_PRIMEIRA_LINHA_NAO_SE_REMOVE };
  }
  const devolvidas = linhas[indice].quantidade;
  return {
    ok: true,
    linhas: linhas
      .filter((_, i) => i !== indice)
      .map((linha, i) => (i === 0 ? { ...linha, quantidade: linha.quantidade + devolvidas } : linha)),
  };
}

// Marcar/desmarcar "pintada". Marcar põe o Transparente (T00) quando ele existe no Estoque — a pintura
// leva transparente por cima; dá para trocar depois. Desmarcar não mexe no esmalte.
export function marcarPintada(
  linha: LinhaDoPlano,
  pintada: boolean,
  transparenteId: string | null,
): LinhaDoPlano {
  if (!pintada) {
    return { ...linha, pintada: false };
  }
  return { ...linha, pintada: true, esmalteItemId: transparenteId ?? linha.esmalteItemId };
}

// A linha diz alguma coisa (argila, esmalte ou pintada).
export function linhaTemEscolha(linha: Pick<LinhaDoPlano, "argilaItemId" | "esmalteItemId" | "pintada">): boolean {
  return linha.argilaItemId !== null || linha.esmalteItemId !== null || linha.pintada;
}

// A peça tem plano de verdade: alguma linha com escolha.
export function pecaTemPlano(linhas: readonly Pick<LinhaDoPlano, "argilaItemId" | "esmalteItemId" | "pintada">[]): boolean {
  return linhas.some(linhaTemEscolha);
}

// A conferência que o SERVIDOR faz antes de gravar (sob a trava): pelo menos uma linha, no máximo
// `LINHAS_POR_PECA_MAXIMO`, cada uma com inteiro ≥ 1, e a soma igual às feitas.
export function validarPlano(linhas: readonly LinhaDoPlano[], feitas: number): ResultadoDoPlano {
  if (linhas.length === 0) {
    return { ok: false, erro: fraseSomaDoPlano(0, feitas) };
  }
  if (linhas.length > LINHAS_POR_PECA_MAXIMO) {
    return { ok: false, erro: FRASE_LINHAS_DEMAIS };
  }
  if (linhas.some((linha) => !Number.isInteger(linha.quantidade) || linha.quantidade < 1)) {
    return { ok: false, erro: FRASE_LINHA_COM_UMA_PECA };
  }
  const soma = linhas.reduce((total, linha) => total + linha.quantidade, 0);
  if (soma !== feitas) {
    return { ok: false, erro: fraseSomaDoPlano(soma, feitas) };
  }
  return { ok: true, linhas: [...linhas] };
}

// O que se grava de um plano válido: as linhas, ou nenhuma quando a peça não tem escolha nenhuma.
export function linhasParaGravar(linhas: readonly LinhaDoPlano[]): LinhaDoPlano[] {
  return pecaTemPlano(linhas) ? [...linhas] : [];
}

// ---------------------------------------------------------------------------------------------
// O texto de uma linha ("8× MA · B07 Verde lago · pintada") — vista normal do card e folha impressa.
// ---------------------------------------------------------------------------------------------

export type ItemDoPlano = { nome: string; codigo: string | null };

// A argila pelo código ("MA"); sem código, pelo nome.
export function rotuloCurtoDaArgila(item: ItemDoPlano): string {
  return item.codigo ?? item.nome;
}

// O esmalte pelo código e nome ("B07 Verde lago"); sem código, só o nome.
export function rotuloDoEsmalteNaLinha(item: ItemDoPlano): string {
  return item.codigo ? `${item.codigo} ${item.nome}` : item.nome;
}

// "MA · Marfim" — o rótulo do material nas linhas do "Material usado" e nos seletores.
export function rotuloDoItem(item: ItemDoPlano): string {
  return item.codigo ? `${item.codigo} · ${item.nome}` : item.nome;
}

export const TEXTO_LINHA_SEM_ESCOLHA = "argila e esmalte a escolher";

export function textoDaLinhaDoPlano(linha: {
  quantidade: number;
  argila: ItemDoPlano | null;
  esmalte: ItemDoPlano | null;
  pintada: boolean;
}): string {
  const partes = [
    linha.argila ? rotuloCurtoDaArgila(linha.argila) : null,
    linha.esmalte ? rotuloDoEsmalteNaLinha(linha.esmalte) : null,
    linha.pintada ? "pintada" : null,
  ].filter((parte): parte is string => parte !== null);
  return `${linha.quantidade}× ${partes.length > 0 ? partes.join(" · ") : TEXTO_LINHA_SEM_ESCOLHA}`;
}
