// Módulo puro da Produção — o MATERIAL da ordem (Fase 06.1, plano 10, PRD-14): quanto de argila e de
// esmalte a ordem deveria gastar, quanto já saiu do Estoque para ela e quanto falta. Só imports de
// tipo de módulos puros; nenhuma linha alcança React, Next, drizzle-orm, pg ou `@/db`.
//
// Tudo em INTEIROS de miligramas — a escala da ficha (`argila_miligramas`, `esmalte_miligramas`).
// A conversão para a unidade do item só acontece em `baixaTotalSugerida`, com arredondamento meio
// para cima, uma vez.
//
// A unidade manda (Pitfall 10): `quantidade_milesimos` do livro está na unidade do ITEM. Em `kg`, um
// milésimo é um grama (1 000 mg); em `g`, um milésimo é um miligrama. `un`, `ml`, `l` e `m` não se
// comparam com a grama da ficha — ficam fora do "baixado X de Y kg" e são contados à parte.
import type { Unidade } from "@/lib/cadastros/catalogo";

import { caminhoPassaPor, type CaminhoOrdem } from "./etapas";

// Espelha o enum `material_da_ordem` da 0024 — redeclarado, sem import do schema.
export type MaterialDaOrdem = "argila" | "esmalte";

// Uma peça da ordem no que o previsto precisa: as feitas (pedido + a mais) e as gramas da ficha,
// lidas AO VIVO pela `ficha_id` (a ficha é referência). `null` = peça sem ficha (D-04).
export type PecaParaPrevisto = {
  quantidade: number;
  aMais: number;
  ficha: { argilaMiligramas: number; esmalteMiligramas: number } | null;
};

export type MaterialPrevisto = {
  argilaMg: number;
  esmalteMg: number;
  // As peças FEITAS (pedido + a mais) que ficaram fora do previsto por não terem ficha.
  pecasSemFicha: number;
};

// Σ (gramas da ficha × peças feitas) para argila e esmalte. No caminho "termina no biscoito" o
// esmalte previsto é zero, mesmo com gramas na ficha (Pitfall 9) — a ordem não passa pela
// esmaltação. No "começa no biscoito" (quick 261211-0fm) é a ARGILA que fica zero: a peça chegou
// comprada, já queimada — nenhuma argila sai do estoque para ela.
export function materialPrevisto(
  pecas: readonly PecaParaPrevisto[],
  caminho: CaminhoOrdem,
): MaterialPrevisto {
  let argilaMg = 0;
  let esmalteMg = 0;
  let pecasSemFicha = 0;
  for (const peca of pecas) {
    const feitas = peca.quantidade + peca.aMais;
    if (peca.ficha === null) {
      pecasSemFicha += feitas;
      continue;
    }
    argilaMg += peca.ficha.argilaMiligramas * feitas;
    esmalteMg += peca.ficha.esmalteMiligramas * feitas;
  }
  return {
    argilaMg: caminhoPassaPor(caminho, "producao") ? argilaMg : 0,
    esmalteMg: caminhoPassaPor(caminho, "esmaltacao") ? esmalteMg : 0,
    pecasSemFicha,
  };
}

// Quantos miligramas vale UM milésimo da unidade do item; `null` = unidade que não se compara com
// a grama da ficha.
export function miligramasPorMilesimo(unidade: Unidade): number | null {
  if (unidade === "kg") {
    return 1000;
  }
  if (unidade === "g") {
    return 1;
  }
  return null;
}

// Uma baixa da ordem como o livro a guarda: a quantidade COM SINAL (a saída é negativa), a unidade
// do item e o material marcado na baixa (`null` = "outro material").
export type BaixaParaSomar = {
  quantidadeMilesimos: number;
  unidade: Unidade;
  material: MaterialDaOrdem | null;
};

export type BaixadoDoMaterial = {
  mg: number;
  // Baixas deste material em unidade não comparável — "{N} baixas em outras unidades".
  foraDaConta: number;
};

// O que já saiu do Estoque para este material, em miligramas (positivo).
export function baixadoEmMg(
  baixas: readonly BaixaParaSomar[],
  material: MaterialDaOrdem,
): BaixadoDoMaterial {
  let mg = 0;
  let foraDaConta = 0;
  for (const baixa of baixas) {
    if (baixa.material !== material) {
      continue;
    }
    const fator = miligramasPorMilesimo(baixa.unidade);
    if (fator === null) {
      foraDaConta += 1;
      continue;
    }
    mg += -baixa.quantidadeMilesimos * fator;
  }
  return { mg, foraDaConta };
}

// "Baixa total" (revisão 06.1, WR-101): a tela calculou o "total" a partir de `esperadoMg`; sob a
// trava da ordem, as baixas do livro dizem quanto já saiu DE FATO. Diferente → outra baixa entrou
// no meio (outro celular, ou a tela não tinha recarregado) e o "total" dela já não vale. `null` =
// não é "Baixa total", nada a conferir.
export function baixadoMudou(
  esperadoMg: number | null,
  baixas: readonly BaixaParaSomar[],
  material: MaterialDaOrdem,
): boolean {
  if (esperadoMg === null) {
    return false;
  }
  return baixadoEmMg(baixas, material).mg !== esperadoMg;
}

export type SituacaoDoMaterial =
  | { tipo: "completo" }
  | { tipo: "faltam"; diferencaMg: number }
  | { tipo: "passou"; diferencaMg: number };

// "previsto todo baixado" / "faltam {Z} kg do previsto" / "gastou {Z} kg a mais que o previsto".
export function situacaoDoMaterial(previstoMg: number, baixadoMg: number): SituacaoDoMaterial {
  if (baixadoMg === previstoMg) {
    return { tipo: "completo" };
  }
  if (baixadoMg > previstoMg) {
    return { tipo: "passou", diferencaMg: baixadoMg - previstoMg };
  }
  return { tipo: "faltam", diferencaMg: previstoMg - baixadoMg };
}

// O que a "Baixa total" traz preenchido: max(0, previsto − baixado), em MILÉSIMOS DA UNIDADE DO ITEM,
// arredondado meio para cima. `null` = unidade não comparável (o campo vem vazio).
export function baixaTotalSugerida(
  previstoMg: number,
  baixadoMg: number,
  unidade: Unidade,
): number | null {
  return mgEmMilesimos(Math.max(0, previstoMg - baixadoMg), unidade);
}

// Miligramas (≥ 0) → milésimos da unidade, meio para cima; `null` = unidade não comparável. A
// tela mostra o peso por `textoDePeso` (`./peso`, 30/09/2026) — esta conversão é da baixa.
export function mgEmMilesimos(mg: number, unidade: Unidade): number | null {
  const fator = miligramasPorMilesimo(unidade);
  if (fator === null) {
    return null;
  }
  // Inteiros não negativos: `floor((2·a + d) / (2·d))` é a divisão com meio para cima, exata.
  return Math.floor((2 * mg + fator) / (2 * fator));
}

// A baixa passa do saldo de agora? (quick 261226-dbx) — a folha pergunta antes de gravar. `null` = cabe no saldo.
// `seFossemGramas`: em kg e com quantidade inteira, os milésimos de kg que as MESMAS cifras dariam em gramas
// (110 → 110 milésimos = 0,11 kg); nas outras unidades não há dica.
export function baixaPassaDoSaldo(
  milesimos: number,
  saldoMilesimos: number,
  unidade: Unidade,
): { seFossemGramas: number | null } | null {
  if (milesimos <= saldoMilesimos) {
    return null;
  }
  return { seFossemGramas: unidade === "kg" && milesimos % 1000 === 0 ? milesimos / 1000 : null };
}

// ---------------------------------------------------------------------------------------------
// Material por item do plano (quick 261211-0zn, esmaltação — entrega 2). Com o plano das peças
// (`./plano`), o "Material usado" mostra uma linha por ARGILA e uma por ESMALTE escolhidos, cada uma
// com o previsto daquele item e o que já saiu dele; o que não tem item escolhido continua nas linhas
// genéricas "Argila"/"Esmalte" de antes — uma ordem sem plano fica igual.
// ---------------------------------------------------------------------------------------------

// Uma linha do plano no que o previsto precisa.
export type LinhaDoPlanoParaPrevisto = {
  quantidade: number;
  argilaItemId: string | null;
  esmalteItemId: string | null;
};

// A peça com as linhas do plano — `linhas` vazio = peça sem plano (uma linha implícita, sem item, com
// todas as feitas).
export type PecaComPlanoParaPrevisto = PecaParaPrevisto & {
  linhas: readonly LinhaDoPlanoParaPrevisto[];
};

export type PrevistoDoItem = { material: MaterialDaOrdem; itemId: string; previstoMg: number };

export type PrevistoComPlano = {
  // O que fica nas linhas genéricas: linhas sem item escolhido naquele material e peças sem plano.
  geral: Record<MaterialDaOrdem, number>;
  // Um por item escolhido no plano, na ordem em que aparece (peça, depois linha) — mesmo com
  // previsto 0 (peça sem ficha, biscoito comprado): a linha aparece com o real e os botões de baixa no
  // item. Material de etapa que o caminho NÃO tem (argila no "começa no biscoito", esmalte no "termina
  // no biscoito") não vira linha de item: não se gasta — uma baixa dele, se houver, fica na genérica.
  itens: PrevistoDoItem[];
  pecasSemFicha: number;
};

const MATERIAIS_DA_ORDEM: readonly MaterialDaOrdem[] = ["argila", "esmalte"];

// Σ (gramas da ficha × quantidade da linha), separado por item escolhido. Mesmas regras de caminho de
// `materialPrevisto`: sem argila no "começa no biscoito", sem esmalte no "termina no biscoito".
export function previstoComPlano(
  pecas: readonly PecaComPlanoParaPrevisto[],
  caminho: CaminhoOrdem,
): PrevistoComPlano {
  const conta: Record<MaterialDaOrdem, boolean> = {
    argila: caminhoPassaPor(caminho, "producao"),
    esmalte: caminhoPassaPor(caminho, "esmaltacao"),
  };
  const geral: Record<MaterialDaOrdem, number> = { argila: 0, esmalte: 0 };
  const itens: PrevistoDoItem[] = [];
  const indiceDoItem = new Map<string, number>();
  let pecasSemFicha = 0;

  for (const peca of pecas) {
    const feitas = peca.quantidade + peca.aMais;
    if (peca.ficha === null) {
      pecasSemFicha += feitas;
    }
    const linhas: readonly LinhaDoPlanoParaPrevisto[] =
      peca.linhas.length > 0
        ? peca.linhas
        : [{ quantidade: feitas, argilaItemId: null, esmalteItemId: null }];
    for (const linha of linhas) {
      for (const material of MATERIAIS_DA_ORDEM) {
        if (!conta[material]) {
          continue;
        }
        const porPeca =
          peca.ficha === null
            ? 0
            : material === "argila"
              ? peca.ficha.argilaMiligramas
              : peca.ficha.esmalteMiligramas;
        const mg = porPeca * linha.quantidade;
        const itemId = material === "argila" ? linha.argilaItemId : linha.esmalteItemId;
        if (itemId === null) {
          geral[material] += mg;
          continue;
        }
        const chave = `${material}:${itemId}`;
        const indice = indiceDoItem.get(chave);
        if (indice === undefined) {
          indiceDoItem.set(chave, itens.length);
          itens.push({ material, itemId, previstoMg: mg });
        } else {
          itens[indice].previstoMg += mg;
        }
      }
    }
  }
  return { geral, itens, pecasSemFicha };
}

// Uma baixa da ordem com o item — o que o "Material usado" e a conferência da "Baixa total" somam.
export type BaixaDoItem = BaixaParaSomar & { itemId: string };

// Os itens escolhidos no plano para um material — a linha genérica fica com as baixas FORA deles.
export function itensPlanejados(
  previsto: Pick<PrevistoComPlano, "itens">,
  material: MaterialDaOrdem,
): Set<string> {
  return new Set(previsto.itens.filter((item) => item.material === material).map((item) => item.itemId));
}

// As baixas que contam numa linha do "Material usado": a do item (aquele material e aquele item) ou a
// genérica (aquele material, item fora do plano).
export function baixasDaLinha<T extends BaixaDoItem>(
  baixas: readonly T[],
  material: MaterialDaOrdem,
  itemId: string | null,
  planejados: ReadonlySet<string>,
): T[] {
  return baixas.filter(
    (baixa) =>
      baixa.material === material &&
      (itemId === null ? !planejados.has(baixa.itemId) : baixa.itemId === itemId),
  );
}

// "Baixa total" de uma linha do "Material usado" (revisão 06.1, WR-101, por item desde a quick
// 261211-0zn): sob a trava da ordem, o baixado da MESMA linha que a tela mostrou mudou?
export function baixadoDaLinhaMudou(
  esperadoMg: number | null,
  baixas: readonly BaixaDoItem[],
  material: MaterialDaOrdem,
  itemId: string | null,
  planejados: ReadonlySet<string>,
): boolean {
  if (esperadoMg === null) {
    return false;
  }
  return baixadoEmMg(baixasDaLinha(baixas, material, itemId, planejados), material).mg !== esperadoMg;
}

export type LinhaDoMaterialUsado = {
  // `argila`, `esmalte` (genéricas), `argila:<id>`, `esmalte:<id>`, `outro:<id>`.
  chave: string;
  // `null` = "outro material" (reagente e o que mais saiu por "+ Dar baixa de outro material").
  material: MaterialDaOrdem | null;
  // `null` = linha genérica.
  itemId: string | null;
  previstoMg: number;
  baixadoMg: number;
  // Soma em MILÉSIMOS DA UNIDADE DO ITEM (positivo) — só faz sentido nas linhas de um item só.
  baixadoMilesimos: number;
  // Baixas em unidade que não se compara com a grama (un, ml, l, m).
  foraDaConta: number;
  // `null` = sem previsto: a linha mostra só o real, sem "faltam".
  situacao: SituacaoDoMaterial | null;
};

// As linhas do "Material usado", nesta ordem: Argila (genérica), as argilas do plano, Esmalte
// (genérica), os esmaltes do plano e, por fim, os "outros materiais" baixados (um por item, só o
// total). A genérica aparece com previsto > 0 ou com alguma baixa; a de item do plano, sempre.
export function linhasDoMaterialUsado(
  previsto: PrevistoComPlano,
  baixas: readonly BaixaDoItem[],
): LinhaDoMaterialUsado[] {
  const linhas: LinhaDoMaterialUsado[] = [];
  const montar = (
    chave: string,
    material: MaterialDaOrdem | null,
    itemId: string | null,
    previstoMg: number,
    daLinha: readonly BaixaDoItem[],
  ): LinhaDoMaterialUsado => {
    let mg = 0;
    let foraDaConta = 0;
    let milesimos = 0;
    for (const baixa of daLinha) {
      milesimos += -baixa.quantidadeMilesimos;
      const fator = miligramasPorMilesimo(baixa.unidade);
      if (fator === null) {
        foraDaConta += 1;
      } else {
        mg += -baixa.quantidadeMilesimos * fator;
      }
    }
    return {
      chave,
      material,
      itemId,
      previstoMg,
      baixadoMg: mg,
      baixadoMilesimos: milesimos,
      foraDaConta,
      situacao: previstoMg > 0 ? situacaoDoMaterial(previstoMg, mg) : null,
    };
  };

  for (const material of MATERIAIS_DA_ORDEM) {
    const planejados = itensPlanejados(previsto, material);
    const daGeral = baixasDaLinha(baixas, material, null, planejados);
    if (previsto.geral[material] > 0 || daGeral.length > 0) {
      linhas.push(montar(material, material, null, previsto.geral[material], daGeral));
    }
    for (const item of previsto.itens) {
      if (item.material !== material) {
        continue;
      }
      linhas.push(
        montar(
          `${material}:${item.itemId}`,
          material,
          item.itemId,
          item.previstoMg,
          baixasDaLinha(baixas, material, item.itemId, planejados),
        ),
      );
    }
  }

  const outros = new Map<string, BaixaDoItem[]>();
  for (const baixa of baixas) {
    if (baixa.material !== null) {
      continue;
    }
    const lista = outros.get(baixa.itemId);
    if (lista) {
      lista.push(baixa);
    } else {
      outros.set(baixa.itemId, [baixa]);
    }
  }
  for (const [itemId, daLinha] of outros) {
    linhas.push(montar(`outro:${itemId}`, null, itemId, 0, daLinha));
  }
  return linhas;
}
