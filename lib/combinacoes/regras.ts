// As regras das COMBINAÇÕES argila + esmalte (quick 261211-1tx, esmaltação — entrega 3). Módulo puro:
// não importa React, Next nem o banco — recebe dados, devolve dados, testado em
// `tests/unit/combinacoes-regras.test.ts`.
//
// Decisões do Theo (chat, 10–11/12/2026, `.planning/ideias/esmaltacao-e-catalogo.md`):
//   * o resultado se guarda pela combinação argila + esmalte ("cada esmalte fica de um jeito em cada
//     argila"); código = código da argila + código do esmalte (MA + B07 → "MAB07");
//   * reagente por cima é observação na ficha, não combinação própria;
//   * a ficha nasce na primeira foto de uma linha do plano (nada pré-criado);
//   * a capa é a foto marcada; sem marca, a mais recente;
//   * sem contagem de peças nem estimativa na página.
import { casaComBusca } from "@/lib/busca/casa-com-busca";

// Um item do Estoque numa combinação (argila ou esmalte): o nome e o código curto da entrega 1 (MA, B07),
// lidos AO VIVO de `itens_catalogo` — renomear no Estoque renomeia a combinação.
export type ItemDaCombinacao = { id: string; nome: string; codigo: string | null };

function parteDoCodigo(item: { nome: string; codigo: string | null }): string {
  const codigo = item.codigo?.trim();
  return codigo ? codigo : item.nome.trim();
}

// "MAB07" quando os dois itens têm código. Se faltar código em algum, cai no nome daquele item, com
// " + " entre as partes para continuar legível ("Marfim + B07", "Marfim + Verde lago").
export function codigoDaCombinacao(
  argila: { nome: string; codigo: string | null },
  esmalte: { nome: string; codigo: string | null },
): string {
  const ambosTemCodigo = Boolean(argila.codigo?.trim()) && Boolean(esmalte.codigo?.trim());
  return ambosTemCodigo
    ? `${parteDoCodigo(argila)}${parteDoCodigo(esmalte)}`
    : `${parteDoCodigo(argila)} + ${parteDoCodigo(esmalte)}`;
}

// A chave de um par argila + esmalte num mapa ("argilaId|esmalteId").
export function chaveDoPar(argilaId: string, esmalteId: string): string {
  return `${argilaId}|${esmalteId}`;
}

// "Marfim · Verde lago" — a linha de apoio do card e da ficha.
export function nomesDaCombinacao(argila: { nome: string }, esmalte: { nome: string }): string {
  return `${argila.nome.trim()} · ${esmalte.nome.trim()}`;
}

// Uma foto, no que a regra da capa precisa: o id e o momento do envio (ISO ou Date).
export type FotoParaCapa = { id: string; criadoEm: string | Date };

function instante(valor: string | Date): number {
  return valor instanceof Date ? valor.getTime() : new Date(valor).getTime();
}

// As fotos da mais nova para a mais antiga (a ordem da galeria). Empate no mesmo instante: pelo id,
// decrescente, para a ordem não depender do banco.
export function fotosDaMaisNova<T extends FotoParaCapa>(fotos: readonly T[]): T[] {
  return [...fotos].sort((a, b) => {
    const diferenca = instante(b.criadoEm) - instante(a.criadoEm);
    if (diferenca !== 0) return diferenca;
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
}

// A capa: a foto marcada, se ainda existe entre as fotos; senão, a mais recente; sem foto, `null`.
export function capaDaCombinacao<T extends FotoParaCapa>(
  fotos: readonly T[],
  capaFotoId: string | null,
): T | null {
  if (capaFotoId) {
    const marcada = fotos.find((foto) => foto.id === capaFotoId);
    if (marcada) return marcada;
  }
  return fotosDaMaisNova(fotos)[0] ?? null;
}

// A capa é a escolhida pelo Theo (e não só o padrão)? Decide o selo "Capa" e o botão "Usar como capa".
export function ehCapaEscolhida(fotoId: string, capaFotoId: string | null, fotos: readonly FotoParaCapa[]): boolean {
  return capaFotoId === fotoId && fotos.some((foto) => foto.id === fotoId);
}

// Uma linha do plano pode receber foto? Só com argila E esmalte escolhidos (a combinação precisa dos
// dois) e com a ordem não cancelada — a foto costuma vir depois da queima de esmalte, às vezes com a
// ordem já concluída, então aguardando, ativa e concluída aceitam.
export function podeFotografarALinha(
  linha: { argila: unknown | null; esmalte: unknown | null },
  statusDaOrdem: "aguardando_sinal" | "ativa" | "concluida" | "cancelada",
): boolean {
  return linha.argila !== null && linha.esmalte !== null && statusDaOrdem !== "cancelada";
}

// Um card da página "Combinações", no que o filtro e a ordem precisam.
export type CombinacaoParaFiltro = {
  id: string;
  argila: ItemDaCombinacao;
  esmalte: ItemDaCombinacao;
};

// As argilas que aparecem nas combinações com ficha, uma vez cada, pelo código (sem código no fim, pelo
// nome) — as pílulas do filtro. Só aparecem argilas que têm ficha: pílula que não acha nada não ajuda.
export function argilasDasCombinacoes(lista: readonly CombinacaoParaFiltro[]): ItemDaCombinacao[] {
  const porId = new Map<string, ItemDaCombinacao>();
  for (const combinacao of lista) {
    if (!porId.has(combinacao.argila.id)) porId.set(combinacao.argila.id, combinacao.argila);
  }
  return [...porId.values()].sort(compararItens);
}

// Pelo código (sem código, no fim) e depois pelo nome. A aba Esmaltes do Estoque usa a mesma ordem (quick 261221-mri).
export function compararItens(a: ItemDaCombinacao, b: ItemDaCombinacao): number {
  const ca = a.codigo?.trim() ?? "";
  const cb = b.codigo?.trim() ?? "";
  if (ca && !cb) return -1;
  if (!ca && cb) return 1;
  const porCodigo = ca.localeCompare(cb, "pt-BR");
  if (porCodigo !== 0) return porCodigo;
  return a.nome.localeCompare(b.nome, "pt-BR");
}

// A ordem da grade: pelo código da combinação (MAB07 antes de MAB13), que agrupa por argila.
export function ordenarCombinacoes<T extends CombinacaoParaFiltro>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => {
    const porArgila = compararItens(a.argila, b.argila);
    if (porArgila !== 0) return porArgila;
    return compararItens(a.esmalte, b.esmalte);
  });
}

// O filtro da grade: argila escolhida (ou todas, `null`) e a busca por palavras, sem acento e sem caixa,
// no código da combinação ("mab07", "b07") e nos nomes ("verde lago", "marfim").
export function filtrarCombinacoes<T extends CombinacaoParaFiltro>(
  lista: readonly T[],
  filtro: { argilaId: string | null; busca: string },
): T[] {
  return lista.filter((combinacao) => {
    if (filtro.argilaId !== null && combinacao.argila.id !== filtro.argilaId) return false;
    const texto = [
      codigoDaCombinacao(combinacao.argila, combinacao.esmalte),
      combinacao.esmalte.codigo ?? "",
      nomesDaCombinacao(combinacao.argila, combinacao.esmalte),
    ].join(" ");
    return casaComBusca(texto, filtro.busca);
  });
}

// "Este esmalte em outras argilas": as combinações COM FICHA do mesmo esmalte e de outra argila
// (MAB07 ↔ LOB07), na ordem das argilas. Só as que existem — nada de sugerir combinação sem foto.
export function combinacoesIrmas<T extends CombinacaoParaFiltro>(lista: readonly T[], atual: CombinacaoParaFiltro): T[] {
  return ordenarCombinacoes(
    lista.filter(
      (combinacao) =>
        combinacao.id !== atual.id &&
        combinacao.esmalte.id === atual.esmalte.id &&
        combinacao.argila.id !== atual.argila.id,
    ),
  );
}
