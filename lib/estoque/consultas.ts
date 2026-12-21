// Leituras do Estoque — sem diretiva: nada aqui é Server Action (quem chama é Server Component ou
// ação que já autorizou). Molde "consulta principal + agregado casados por `Map`" de
// `lib/precificacao/consultas.ts`/`lib/cadastros/consultas.ts`.
//
// EST-02: NÃO existe coluna de saldo nem view de saldos — o saldo e o valor em estoque são
// `SUM(quantidade_milesimos)` e `SUM(valor_centavos)` sobre `movimentacoes_estoque`, calculados
// AQUI, na hora da leitura. A lista, o banner, o bloco do Início, a contagem e o painel de Venda
// (planos seguintes) leem esta mesma função.
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";

import { db } from "@/db";
import {
  categorias,
  documentos,
  fichaTecnica,
  fichasPrecificacao,
  itensCatalogo,
  movimentacoesEstoque,
  ordensProducao,
  usuarios,
} from "@/db/schema";
import type { Unidade } from "@/lib/cadastros/catalogo";
import type { AreaFinanceira } from "@/lib/cadastros/categorias";
import { calcularPeca } from "@/lib/precificacao/calculo";
import { fotoIdDoCaminho } from "@/lib/indicacoes/regras";
import { parametrosVigentes } from "@/lib/precificacao/consultas";
import { quantasCabem } from "@/lib/precificacao/forno";

import type { TipoDoHistorico } from "./abas";
import { tiraDaPrimeiraContagem } from "./contagem";
import type { EntradaComPreco } from "./custo";
import {
  ordenarGastoPor,
  type MovimentacaoParaDescrever,
  type ProdutoQueGasta,
  type SaidaParaOndeFoi,
} from "./historico";
import { areaDoItemNoEstoque } from "./saldo";
import { categoriaDeMaterialDaChave, type CategoriaDeMaterial } from "./categoria-de-material";

export type SaldoDoItem = {
  id: string;
  nome: string;
  // Quick 261211-0fm (0033): o código curto (MA, B07) — nulo no item comum. Quick 261211-cj7 (0036): a
  // categoria de compra como categoria de material (Argila, Esmalte, Insumo — pela `chave_do_sistema`,
  // nunca pelo nome), nula nas outras categorias.
  codigo: string | null;
  categoriaDeMaterial: CategoriaDeMaterial | null;
  // Quick 261221-mri (0042): o id da foto opcional (o uuid do nome do arquivo, sem ".jpg") — a URL sai de
  // `urlDaFotoDoMaterial` (urls.ts). Nulo = sem foto.
  fotoId: string | null;
  unidade: Unidade;
  ativo: boolean;
  estoqueMinimoMilesimos: number;
  // Σ quantidade_milesimos — zero quando o item ainda não tem linha no livro.
  saldoMilesimos: number;
  // Σ valor_centavos — zero quando o item ainda não tem linha no livro.
  valorCentavos: number;
  // A área do material NO ESTOQUE: a da categoria de compra, na falta a de venda, por último
  // "geral" (`areaDoItemNoEstoque`, D-12/D-27) — nunca `areaDoItem` do Financeiro.
  area: AreaFinanceira;
  // O nome da categoria de compra (a linha de metadados do cartão e a busca).
  categoriaCompraNome: string | null;
  // Tem ficha de precificação ligada (`fichas_precificacao.item_catalogo_id`) — "peça pronta"
  // (D-29), sem depender de nome de categoria.
  ehPecaPronta: boolean;
  // A última entrada do livro com preço — a mesma leitura de `lerEstados` (gravacao.ts), aqui sem
  // trava e fora de transação. `null` = nunca houve entrada com preço > 0 (desde a quick 261008-pmi,
  // a entrada de R$ 0 não conta — auditoria 08/10, aviso 1).
  ultimaEntradaComPreco: EntradaComPreco | null;
  // Houve alguma entrada (não estorno), de QUALQUER valor — inclusive R$ 0 (quick 261008-pmi). É o que
  // separa “—” (nunca entrou nada, D-26) de “sem custo” (só doação, 06.5) em `custoMedioParaExibir`: o
  // significado que `ultimaEntradaComPreco !== null` tinha até a correção.
  teveEntrada: boolean;
};

// Todo item do catálogo com estoque próprio, com o saldo e o valor somados do livro. Ordem por nome
// (a ordem de alerta — negativo, acabando, resto — é de `ordenarSaldos`, em `saldo.ts`).
//
// Cinco consultas, casadas por `Map`/`Set` — nunca uma por item: (1) itens com as duas categorias por
// `alias`; depois, em paralelo, (2) as somas do livro, (3) a última entrada com preço > 0 de cada item,
// (4) quais itens têm ficha de precificação e (5) quais itens tiveram alguma entrada (quick 261008-pmi).
export async function listarSaldos(): Promise<SaldoDoItem[]> {
  return lerSaldos(undefined);
}

// O corpo de `listarSaldos`, com um filtro extra opcional (um item só, na folha do material — plano
// 06-09): a mesma regra de saldo, valor, área e custo em qualquer tela que mostre um material.
async function lerSaldos(filtroExtra: SQL | undefined): Promise<SaldoDoItem[]> {
  const categoriaCompra = alias(categorias, "categoria_compra_do_material");
  const categoriaVenda = alias(categorias, "categoria_venda_do_material");

  const itens = await db
    .select({
      id: itensCatalogo.id,
      nome: itensCatalogo.nome,
      codigo: itensCatalogo.codigo,
      fotoArquivo: itensCatalogo.fotoArquivo,
      unidade: itensCatalogo.unidade,
      ativo: itensCatalogo.ativo,
      estoqueMinimoMilesimos: itensCatalogo.estoqueMinimoMilesimos,
      categoriaCompraNome: categoriaCompra.nome,
      categoriaCompraArea: categoriaCompra.area,
      categoriaCompraChave: categoriaCompra.chaveDoSistema,
      categoriaVendaArea: categoriaVenda.area,
    })
    .from(itensCatalogo)
    .leftJoin(categoriaCompra, eq(itensCatalogo.categoriaCompraId, categoriaCompra.id))
    .leftJoin(categoriaVenda, eq(itensCatalogo.categoriaVendaId, categoriaVenda.id))
    .where(and(eq(itensCatalogo.controlaEstoque, true), filtroExtra))
    .orderBy(asc(itensCatalogo.nome));

  if (itens.length === 0) {
    return [];
  }

  const ids = itens.map((item) => item.id);

  const [somas, ultimasEntradas, fichas, comEntrada] = await Promise.all([
    db
      .select({
        itemId: movimentacoesEstoque.itemId,
        saldo: sql<string>`sum(${movimentacoesEstoque.quantidadeMilesimos})`,
        valor: sql<string>`sum(${movimentacoesEstoque.valorCentavos})`,
      })
      .from(movimentacoesEstoque)
      .where(inArray(movimentacoesEstoque.itemId, ids))
      .groupBy(movimentacoesEstoque.itemId),
    // A mesma regra de `lerEstados`: a última linha de tipo "entrada" que NÃO é estorno de venda
    // (WR-02, decidido pelo dono em 29/09/2026) e que custou mais que R$ 0 (quick 261008-pmi, auditoria
    // 08/10 — Estoque, aviso 1), pela ordem do livro (`numero`): a última entrada com preço.
    db
      .selectDistinctOn([movimentacoesEstoque.itemId], {
        itemId: movimentacoesEstoque.itemId,
        valorInformadoCentavos: movimentacoesEstoque.valorInformadoCentavos,
        quantidadeMilesimos: movimentacoesEstoque.quantidadeMilesimos,
      })
      .from(movimentacoesEstoque)
      .where(
        and(
          inArray(movimentacoesEstoque.itemId, ids),
          eq(movimentacoesEstoque.tipo, "entrada"),
          isNull(movimentacoesEstoque.estornoDeId),
          // A mesma regra de `valorarMovimento`: a entrada de R$ 0 não é referência de custo.
          gt(movimentacoesEstoque.valorInformadoCentavos, 0),
        ),
      )
      .orderBy(movimentacoesEstoque.itemId, desc(movimentacoesEstoque.numero)),
    db
      .selectDistinct({ itemId: fichasPrecificacao.itemCatalogoId })
      .from(fichasPrecificacao)
      .where(
        and(
          isNotNull(fichasPrecificacao.itemCatalogoId),
          inArray(fichasPrecificacao.itemCatalogoId, ids),
        ),
      ),
    // Quais itens tiveram alguma entrada que não é estorno, de qualquer valor (quick 261008-pmi): “—” ×
    // “sem custo” na tela.
    db
      .selectDistinct({ itemId: movimentacoesEstoque.itemId })
      .from(movimentacoesEstoque)
      .where(
        and(
          inArray(movimentacoesEstoque.itemId, ids),
          eq(movimentacoesEstoque.tipo, "entrada"),
          isNull(movimentacoesEstoque.estornoDeId),
        ),
      ),
  ]);

  const somaPorItem = new Map(somas.map((soma) => [soma.itemId, soma]));
  const ultimaPorItem = new Map(ultimasEntradas.map((linha) => [linha.itemId, linha]));
  const comFicha = new Set(fichas.map((linha) => linha.itemId));
  const teveEntrada = new Set(comEntrada.map((linha) => linha.itemId));

  // `controla_estoque` exige unidade no banco (check `itens_catalogo_controla_exige_unidade_e_
  // categoria_compra`) — o filtro abaixo só estreita o tipo; nenhuma linha real é descartada.
  return itens.flatMap((item) => {
    if (item.unidade === null) {
      return [];
    }
    const soma = somaPorItem.get(item.id);
    const ultima = ultimaPorItem.get(item.id);
    return [
      {
        id: item.id,
        nome: item.nome,
        codigo: item.codigo,
        categoriaDeMaterial: categoriaDeMaterialDaChave(item.categoriaCompraChave),
        fotoId: fotoIdDoCaminho(item.fotoArquivo),
        unidade: item.unidade,
        ativo: item.ativo,
        estoqueMinimoMilesimos: item.estoqueMinimoMilesimos,
        saldoMilesimos: soma ? Number(soma.saldo) : 0,
        valorCentavos: soma ? Number(soma.valor) : 0,
        area: areaDoItemNoEstoque({
          compra: item.categoriaCompraArea,
          venda: item.categoriaVendaArea,
        }),
        categoriaCompraNome: item.categoriaCompraNome,
        ehPecaPronta: comFicha.has(item.id),
        ultimaEntradaComPreco:
          ultima && ultima.valorInformadoCentavos !== null
            ? { valorCentavos: ultima.valorInformadoCentavos, milesimos: ultima.quantidadeMilesimos }
            : null,
        teveEntrada: teveEntrada.has(item.id),
      },
    ];
  });
}

// A mesma `listarSaldos`, memorizada POR REQUISIÇÃO (`cache` do React): a página, a folha e o
// seletor que a leem na mesma renderização fazem UMA consulta só. Fora de uma requisição (teste,
// script) se comporta como a função pura. Nunca guarda nada entre requisições.
export const listarSaldosDaRequisicao = cache(listarSaldos);

const FORMA_DE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// O nome do arquivo da foto de um material (quick 261221-mri) pelo id do ARQUIVO, ativo ou não — só a rota da
// gestão, atrás de sessão, chama. Foto trocada ou tirada: a linha não casa mais, e a URL antiga dá 404.
export async function obterFotoDoMaterialParaLeitura(fotoId: string): Promise<{ arquivo: string } | null> {
  if (!FORMA_DE_UUID.test(fotoId)) return null;
  const [linha] = await db
    .select({ arquivo: itensCatalogo.fotoArquivo })
    .from(itensCatalogo)
    .where(eq(itensCatalogo.fotoArquivo, `${fotoId.toLowerCase()}.jpg`))
    .limit(1);
  return linha?.arquivo ? { arquivo: linha.arquivo } : null;
}

// ---------------------------------------------------------------------------------------------
// A folha completa (plano 06-05): as ordens do vínculo e o custo da peça pronta.
// ---------------------------------------------------------------------------------------------

// Fase 06.1 (plano 02): "encomenda" nos nomes do Estoque (`EncomendaParaVinculo`, `encomendaId`,
// `listarEncomendasParaVinculo`, `encomendaEmAndamento`) é o destino "Consumo em encomenda" — o
// vínculo aponta para a ORDEM DE PRODUÇÃO (encomenda ou produção da casa), como a coluna
// `movimentacoes_estoque.encomenda_id` desde a 0024. Os nomes ficam pela mesma razão dos nomes de
// coluna do plano 06.1-01: o Estoque verificado não muda de campo.
export type EncomendaParaVinculo = {
  id: string;
  // O texto da opção: "{nome} · {cliente}" na encomenda, "{nome} · da casa" na produção da casa.
  rotulo: string;
};

// A opção de "Qual ordem?" (UI-SPEC, §Religamentos fora da Produção).
export function rotuloDaOrdemParaVinculo(nome: string, clienteNome: string | null): string {
  return `${nome} · ${clienteNome ?? "da casa"}`;
}

// As opções de "Qual ordem?" (UI-D12): as ordens EM ANDAMENTO ou AGUARDANDO O SINAL, pelo número
// (a mais antiga primeiro). A ação confere de novo, dentro da transação, que a escolhida continua
// num desses dois estados (`encomendaEmAndamento`, `lib/estoque/gravacao.ts`).
export async function listarEncomendasParaVinculo(): Promise<EncomendaParaVinculo[]> {
  const linhas = await db
    .select({
      id: ordensProducao.id,
      nome: ordensProducao.nome,
      clienteNome: ordensProducao.clienteNome,
    })
    .from(ordensProducao)
    .where(inArray(ordensProducao.status, ["aguardando_sinal", "ativa"]))
    .orderBy(asc(ordensProducao.numero));
  return linhas.map((linha) => ({
    id: linha.id,
    rotulo: rotuloDaOrdemParaVinculo(linha.nome, linha.clienteNome),
  }));
}

// EST-21/D-22 (e, desde a Fase 06.1, a conclusão da ordem — PRD-16): o custo de UMA peça pela
// ficha de precificação. `parametrosVigentes(hoje)` UMA vez; depois, por ficha, `quantasCabem` +
// `calcularPeca({ canal: "direto" }).custoCentavos` — o mesmo caminho e o mesmo número que a
// Precificação mostra (`lib/orcamentos/acoes.ts::precoInicialDaLinha`), com a perda embutida.
// Parâmetro faltando, peça que não cabe ou divisor inválido → a ficha fica FORA do mapa: o campo de
// custo vem vazio e obrigatório (D-22 da Fase 06, D-14 da 06.1), nunca um zero inventado. É a
// ÚNICA cópia desta conta: `custosDasPecasProntas` (Estoque) e `dadosDaConclusao` (Produção) leem
// daqui. `hoje` chega por argumento: este módulo não lê o relógio.
export async function custosDasFichas(
  fichaIds: readonly string[],
  hoje: string,
): Promise<Map<string, number>> {
  const custos = new Map<string, number>();
  const unicos = [...new Set(fichaIds)];
  if (unicos.length === 0) {
    return custos;
  }

  const fichas = await db
    .select({
      id: fichasPrecificacao.id,
      argilaMiligramas: fichasPrecificacao.argilaMiligramas,
      esmalteMiligramas: fichasPrecificacao.esmalteMiligramas,
      horasMilesimos: fichasPrecificacao.horasMilesimos,
      embalagemCentavos: fichasPrecificacao.embalagemCentavos,
      larguraMm: fichasPrecificacao.larguraMm,
      profundidadeMm: fichasPrecificacao.profundidadeMm,
      alturaMm: fichasPrecificacao.alturaMm,
      cabemBiscoitoInformado: fichasPrecificacao.cabemBiscoitoInformado,
      cabemEsmalteInformado: fichasPrecificacao.cabemEsmalteInformado,
    })
    .from(fichasPrecificacao)
    .where(inArray(fichasPrecificacao.id, unicos));
  if (fichas.length === 0) {
    return custos;
  }

  const parametros = await parametrosVigentes(hoje);
  if (!parametros.ok) {
    return custos;
  }

  for (const ficha of fichas) {
    const cabem = quantasCabem(
      { larguraMm: ficha.larguraMm, profundidadeMm: ficha.profundidadeMm, alturaMm: ficha.alturaMm },
      parametros.forno,
      { biscoito: ficha.cabemBiscoitoInformado, esmalte: ficha.cabemEsmalteInformado },
    );
    const resultado = calcularPeca({
      ficha: {
        argilaMiligramas: ficha.argilaMiligramas,
        esmalteMiligramas: ficha.esmalteMiligramas,
        horasMilesimos: ficha.horasMilesimos,
        embalagemCentavos: ficha.embalagemCentavos,
      },
      cabem,
      parametros: parametros.calculo,
      taxaCartaoPontosBase: parametros.taxaCartaoPontosBase,
      canal: "direto",
    });
    if (resultado.ok && resultado.custoCentavos > 0) {
      custos.set(ficha.id, resultado.custoCentavos);
    }
  }
  return custos;
}

// EST-21/D-22: o custo por peça de cada peça pronta, pela ficha de precificação LIGADA ao item (a
// exclusiva não tem item) — a conta é a de `custosDasFichas`, aqui só traduzida de ficha para
// item. Lido com a página ("parâmetros de hoje"); se a ficha mudar entre abrir a folha e gravar,
// grava-se o valor mostrado ou digitado — o servidor não recalcula por trás da pessoa.
export async function custosDasPecasProntas(
  itemIds: readonly string[],
  hoje: string,
): Promise<Map<string, number>> {
  const custos = new Map<string, number>();
  const unicos = [...new Set(itemIds)];
  if (unicos.length === 0) {
    return custos;
  }

  const fichas = await db
    .select({ id: fichasPrecificacao.id, itemId: fichasPrecificacao.itemCatalogoId })
    .from(fichasPrecificacao)
    .where(
      and(
        eq(fichasPrecificacao.exclusiva, false),
        inArray(fichasPrecificacao.itemCatalogoId, unicos),
      ),
    );
  if (fichas.length === 0) {
    return custos;
  }

  const porFicha = await custosDasFichas(
    fichas.map((ficha) => ficha.id),
    hoje,
  );
  for (const ficha of fichas) {
    const custo = porFicha.get(ficha.id);
    if (ficha.itemId !== null && custo !== undefined) {
      custos.set(ficha.itemId, custo);
    }
  }
  return custos;
}

// ---------------------------------------------------------------------------------------------
// O livro lido (plano 06-07): a aba Histórico e a aba Para onde foi. Leitura pura — nenhuma escrita.
// ---------------------------------------------------------------------------------------------

// Uma linha do Histórico: o que `descreverMovimentacao` (historico.ts) precisa, mais quem registrou,
// quando, e o material. `numero` é a ordem do livro (identity única — nunca empata).
export type LinhaDoHistorico = MovimentacaoParaDescrever & {
  id: string;
  numero: number;
  itemId: string;
  itemNome: string;
  registradoPorNome: string;
  criadoEm: Date;
};

function filtroDoTipo(tipo: TipoDoHistorico): SQL | undefined {
  return tipo === "tudo" ? undefined : eq(movimentacoesEstoque.tipo, tipo);
}

// As `limite` movimentações mais recentes, de todos os materiais, pela ORDEM DE GRAVAÇÃO (`numero`
// decrescente) — nunca `criado_em`, que empata dentro de uma transação (uma venda que baixa dois
// insumos grava as duas linhas no mesmo instante; EST-05 · ordering/adjacency). Lê `limite + 1` para
// saber se há mais sem uma segunda consulta.
//
// UMA consulta: o material (nome, unidade), quem registrou (`registrado_por` é `not null` — o autor
// nunca falta), o documento do Financeiro (número) e a marca `estornada` — a junção com o estorno
// que aponta para a linha; a restrição única `movimentacoes_estoque_estorno_de_uk` garante no máximo
// um, então a junção nunca duplica linha. `tipo` e `limite` chegam já normalizados por
// `lib/estoque/abas.ts` (T-06-28/T-06-29).
export async function listarHistorico({
  tipo,
  limite,
}: {
  tipo: TipoDoHistorico;
  limite: number;
}): Promise<{ linhas: LinhaDoHistorico[]; haMais: boolean }> {
  return lerLinhasDoLivro(filtroDoTipo(tipo), limite);
}

// O livro de UM material (plano 06-09, a folha do material): a MESMA consulta de
// `listarHistorico` — mesmas junções, mesma ordem por `numero` decrescente, `limite + 1` —, só
// filtrada pelo item. A folha e a aba Histórico desenham o mesmo `LinhaMovimentacao` a partir dela.
export async function historicoDoMaterial(
  itemId: string,
  limite: number,
): Promise<{ linhas: LinhaDoHistorico[]; haMais: boolean }> {
  return lerLinhasDoLivro(eq(movimentacoesEstoque.itemId, itemId), limite);
}

async function lerLinhasDoLivro(
  filtro: SQL | undefined,
  limite: number,
): Promise<{ linhas: LinhaDoHistorico[]; haMais: boolean }> {
  const estorno = alias(movimentacoesEstoque, "estorno_da_movimentacao");

  const linhas = await db
    .select({
      id: movimentacoesEstoque.id,
      numero: movimentacoesEstoque.numero,
      itemId: movimentacoesEstoque.itemId,
      itemNome: itensCatalogo.nome,
      unidade: itensCatalogo.unidade,
      origem: movimentacoesEstoque.origem,
      tipo: movimentacoesEstoque.tipo,
      motivo: movimentacoesEstoque.motivo,
      destino: movimentacoesEstoque.destino,
      area: movimentacoesEstoque.area,
      quantidadeMilesimos: movimentacoesEstoque.quantidadeMilesimos,
      valorCentavos: movimentacoesEstoque.valorCentavos,
      valorInformadoCentavos: movimentacoesEstoque.valorInformadoCentavos,
      saldoContadoMilesimos: movimentacoesEstoque.saldoContadoMilesimos,
      nota: movimentacoesEstoque.nota,
      estornoDeId: movimentacoesEstoque.estornoDeId,
      documentoNumero: documentos.numero,
      registradoPorNome: usuarios.nome,
      criadoEm: movimentacoesEstoque.criadoEm,
      estornoId: estorno.id,
    })
    .from(movimentacoesEstoque)
    .innerJoin(itensCatalogo, eq(movimentacoesEstoque.itemId, itensCatalogo.id))
    .innerJoin(usuarios, eq(movimentacoesEstoque.registradoPor, usuarios.id))
    .leftJoin(documentos, eq(movimentacoesEstoque.documentoId, documentos.id))
    .leftJoin(estorno, eq(estorno.estornoDeId, movimentacoesEstoque.id))
    .where(filtro)
    .orderBy(desc(movimentacoesEstoque.numero))
    .limit(limite + 1);

  const haMais = linhas.length > limite;
  // Item com movimentação tem unidade (o gatilho da 0023 trava a unidade e `controla_estoque`) — o
  // filtro só estreita o tipo; nenhuma linha real é descartada.
  const doLivro = linhas.slice(0, limite).flatMap((linha) => {
    if (linha.unidade === null) {
      return [];
    }
    return [
      {
        id: linha.id,
        numero: linha.numero,
        itemId: linha.itemId,
        itemNome: linha.itemNome,
        unidade: linha.unidade,
        origem: linha.origem,
        tipo: linha.tipo,
        motivo: linha.motivo,
        destino: linha.destino,
        area: linha.area,
        quantidadeMilesimos: linha.quantidadeMilesimos,
        valorCentavos: linha.valorCentavos,
        valorInformadoCentavos: linha.valorInformadoCentavos,
        saldoContadoMilesimos: linha.saldoContadoMilesimos,
        nota: linha.nota,
        documentoNumero: linha.documentoNumero,
        ehEstorno: linha.estornoDeId !== null,
        estornada: linha.estornoId !== null,
        registradoPorNome: linha.registradoPorNome,
        criadoEm: linha.criadoEm,
      },
    ];
  });

  return { linhas: doLivro, haMais };
}

// Quantas movimentações o livro tem, no tipo pedido — o "{N} movimentações" das pílulas.
export async function contarHistorico({ tipo }: { tipo: TipoDoHistorico }): Promise<number> {
  const [resultado] = await db
    .select({ quantas: count() })
    .from(movimentacoesEstoque)
    .where(filtroDoTipo(tipo));
  return resultado ? Number(resultado.quantas) : 0;
}

// As saídas do período para o "Para onde foi": de origem `manual` ou `venda`, que NÃO são estorno,
// com a marca `estornada` (a mesma junção de `listarHistorico`). Quem decide o que conta como
// consumo é `agregarParaOndeFoi` (historico.ts), por regra testada — este `where` só economiza
// linhas. `desde` é a data civil de início ("AAAA-MM-DD", de `inicioDoPeriodo`): o corte é a
// meia-noite desse dia EM BRASÍLIA, convertida no próprio Postgres (`at time zone`), nunca o fuso do
// banco nem o do processo; `null` = "Tudo". UMA consulta, nunca uma por destino.
export async function saidasParaOndeFoi({
  desde,
}: {
  desde: string | null;
}): Promise<SaidaParaOndeFoi[]> {
  const estorno = alias(movimentacoesEstoque, "estorno_da_saida");

  const condicoes: SQL[] = [
    eq(movimentacoesEstoque.tipo, "saida"),
    inArray(movimentacoesEstoque.origem, ["manual", "venda"]),
    isNull(movimentacoesEstoque.estornoDeId),
  ];
  if (desde !== null) {
    condicoes.push(
      sql`${movimentacoesEstoque.criadoEm} >= (${desde}::date)::timestamp at time zone 'America/Sao_Paulo'`,
    );
  }

  const linhas = await db
    .select({
      origem: movimentacoesEstoque.origem,
      tipo: movimentacoesEstoque.tipo,
      destino: movimentacoesEstoque.destino,
      area: movimentacoesEstoque.area,
      valorCentavos: movimentacoesEstoque.valorCentavos,
      estornoDeId: movimentacoesEstoque.estornoDeId,
      estornoId: estorno.id,
    })
    .from(movimentacoesEstoque)
    .leftJoin(estorno, eq(estorno.estornoDeId, movimentacoesEstoque.id))
    .where(and(...condicoes));

  return linhas.map((linha) => ({
    origem: linha.origem,
    tipo: linha.tipo,
    destino: linha.destino,
    area: linha.area,
    valorCentavos: linha.valorCentavos,
    ehEstorno: linha.estornoDeId !== null,
    estornada: linha.estornoId !== null,
  }));
}

// ---------------------------------------------------------------------------------------------
// A folha de um material (plano 06-09): o resumo e o "Gasto por". Leitura pura — nenhuma escrita.
// ---------------------------------------------------------------------------------------------

// O resumo da folha do material: a MESMA linha que `listarSaldos` dá para ele (saldo, valor, custo
// médio, mínimo, área, categoria, ativo), mais o que só a folha mostra — as observações e quantas
// movimentações o livro dele tem (o "{N} movimentações" da confirmação de desativar). `null` quando
// o item não existe ou não tem estoque próprio.
export type ResumoDoMaterial = SaldoDoItem & {
  observacoes: string | null;
  movimentacoes: number;
};

export async function resumoDoMaterial(itemId: string): Promise<ResumoDoMaterial | null> {
  const [saldos, extras, contagem] = await Promise.all([
    lerSaldos(eq(itensCatalogo.id, itemId)),
    db
      .select({ observacoes: itensCatalogo.observacoes })
      .from(itensCatalogo)
      .where(eq(itensCatalogo.id, itemId)),
    db
      .select({ quantas: count() })
      .from(movimentacoesEstoque)
      .where(eq(movimentacoesEstoque.itemId, itemId)),
  ]);
  const saldo = saldos[0];
  if (!saldo) {
    return null;
  }
  return {
    ...saldo,
    observacoes: extras[0]?.observacoes ?? null,
    movimentacoes: contagem[0] ? Number(contagem[0].quantas) : 0,
  };
}

// Onde o material é gasto (EST-20, D-08): os produtos ATIVOS cuja ficha técnica o usa como insumo,
// com a quantidade da ficha — o texto do `numeric`, sem passar por `number` — e a unidade do
// material. Produto desativado não vende, então não gasta: fica fora (a mesma leitura de
// `definirItemAtivo`, que só olha fichas de produto ativo). Cada produto aparece uma vez
// (`unique(item_id, insumo_id)`); a ordem por nome em pt-BR é de `ordenarGastoPor` (historico.ts).
export async function gastoPor(
  itemId: string,
  unidadeDoInsumo: Unidade,
): Promise<ProdutoQueGasta[]> {
  const linhas = await db
    .select({ produto: itensCatalogo.nome, quantidade: fichaTecnica.quantidade })
    .from(fichaTecnica)
    .innerJoin(itensCatalogo, eq(fichaTecnica.itemId, itensCatalogo.id))
    .where(and(eq(fichaTecnica.insumoId, itemId), eq(itensCatalogo.ativo, true)));
  return ordenarGastoPor(
    linhas.map((linha) => ({
      produto: linha.produto,
      quantidade: linha.quantidade,
      unidadeDoInsumo,
    })),
  );
}

// ---------------------------------------------------------------------------------------------
// "+ Novo material" e o estado da página (plano 06-09).
// ---------------------------------------------------------------------------------------------

export type EstadoDoEstoque = {
  // Existe pelo menos um item com estoque próprio (ativo ou desativado) — sem nenhum, a aba Saldos
  // mostra o vazio "Nada no estoque ainda.", e a página esconde a barra fixa e as ações do cabeçalho
  // (o único terracota é o "+ Novo material" do vazio). É a MESMA condição do vazio da seção de
  // saldos (`listarSaldos` sem linha), para as duas decisões nunca discordarem.
  temMaterial: boolean;
  // Já existe alguma movimentação de origem `manual` — a "primeira abertura" (UI-D3) é a falta
  // dela; quem decide o painel da contagem é o plano 06-10.
  temManual: boolean;
};

// Decidido no servidor ANTES de pintar (UI · loading · E12): a barra fixa nunca aparece para
// depois sumir. Dois `exists` baratos, em paralelo.
export async function estadoDoEstoque(): Promise<EstadoDoEstoque> {
  const [material, manual] = await Promise.all([
    db
      .select({ id: itensCatalogo.id })
      .from(itensCatalogo)
      .where(eq(itensCatalogo.controlaEstoque, true))
      .limit(1),
    db
      .select({ id: movimentacoesEstoque.id })
      .from(movimentacoesEstoque)
      .where(eq(movimentacoesEstoque.origem, "manual"))
      .limit(1),
  ]);
  return { temMaterial: material.length > 0, temManual: manual.length > 0 };
}

export type CategoriaDeCompraAtiva = {
  id: string;
  nome: string;
  area: AreaFinanceira;
  // Quick 261221-mri: argila, esmalte ou insumo pela chave da categoria (nulo nas outras) — o campo da foto só
  // existe com a categoria Esmalte.
  categoriaDeMaterial: CategoriaDeMaterial | null;
};

// As opções de "Categoria da compra" do "+ Novo material": as categorias ATIVAS dos grupos
// `custo` e `geral` — o mesmo critério de `listarCategoriasParaItem` (Cadastros), que a ação
// confere de novo por `categoriaDeCompraValida` com a categoria lida do banco (T-06-40). Com a
// área, para a opção "{categoria} · {área}" e a dica "diz a área — {área}".
export async function listarCategoriasDeCompraAtivas(): Promise<CategoriaDeCompraAtiva[]> {
  const linhas = await db
    .select({
      id: categorias.id,
      nome: categorias.nome,
      area: categorias.area,
      chave: categorias.chaveDoSistema,
    })
    .from(categorias)
    .where(and(eq(categorias.ativa, true), inArray(categorias.grupo, ["custo", "geral"])))
    .orderBy(asc(categorias.nome));
  return linhas.map(({ chave, ...categoria }) => ({
    ...categoria,
    categoriaDeMaterial: categoriaDeMaterialDaChave(chave),
  }));
}

// ---------------------------------------------------------------------------------------------
// A contagem (plano 06-10).
// ---------------------------------------------------------------------------------------------

export type MaterialDaContagem = {
  id: string;
  nome: string;
  unidade: Unidade;
  area: AreaFinanceira;
  categoriaCompraNome: string | null;
  ativo: boolean;
  // Alguma linha `manual` dá referência ao material (`tiraDaPrimeiraContagem`: uma contagem, um ajuste
  // ou uma entrada com custo > 0) → está em "Conferência"; senão em "Ainda sem contagem" (UI-D2). Até a
  // quick 261008-pmi (auditoria 08/10 — Estoque, aviso 2) bastava QUALQUER linha manual, e uma saída
  // antes de contar punha o material em conferência. A tela usa só para agrupar e para a prévia — quem
  // DECIDE o modo é `gravarContagem`, sob a trava, com a MESMA função pura.
  jaTemReferencia: boolean;
  // O saldo de agora. A tela só o mostra DEPOIS de a pessoa digitar (UI-D16, contagem às cegas).
  saldoMilesimos: number;
  // A contagem mais recente de HOJE (dia civil de Brasília): uma movimentação manual com motivo
  // `saldo_inicial` ou de tipo `ajuste`. `null` = não foi contado hoje. Instante em ISO.
  contadoHojeEm: string | null;
  contadoHojeMilesimos: number | null;
  // O custo de uma peça pela ficha (peça pronta, D-22): "Custou ao todo" vem preenchido.
  custoPorPecaCentavos: number | null;
};

// Os materiais ATIVOS com estoque próprio, para a tela de contagem — lidos da mesma `listarSaldos`
// (a mesma regra de saldo e de área de toda tela), mais duas consultas casadas por `Map`: as
// combinações (tipo, motivo, comCusto) das linhas manuais de cada um — que `tiraDaPrimeiraContagem`
// transforma em `jaTemReferencia`, como faz `gravarContagem` —, e a contagem de hoje de cada um. "Contado hoje" vem do banco, não de um
// rascunho (D-18): sobrevive a recarregar a página. `hoje` ("AAAA-MM-DD", de `hojeEmBrasilia`)
// chega por argumento — este módulo não lê o relógio; o corte do dia é a meia-noite de Brasília.
export async function listarParaContagem(hoje: string): Promise<MaterialDaContagem[]> {
  const saldos = (await listarSaldos()).filter((item) => item.ativo);
  if (saldos.length === 0) {
    return [];
  }
  const ids = saldos.map((item) => item.id);

  const [manuais, contagensDeHoje, custos] = await Promise.all([
    // A mesma leitura de `gravarContagem` (lá, de um item, sob a trava): no máximo 18 combinações por
    // item, uma consulta para a lista inteira (T-pmi-08).
    db
      .selectDistinct({
        itemId: movimentacoesEstoque.itemId,
        tipo: movimentacoesEstoque.tipo,
        motivo: movimentacoesEstoque.motivo,
        comCusto: sql<boolean>`coalesce(${movimentacoesEstoque.valorInformadoCentavos} > 0, false)`,
      })
      .from(movimentacoesEstoque)
      .where(
        and(
          inArray(movimentacoesEstoque.itemId, ids),
          eq(movimentacoesEstoque.origem, "manual"),
          isNull(movimentacoesEstoque.estornoDeId),
        ),
      ),
    db
      .selectDistinctOn([movimentacoesEstoque.itemId], {
        itemId: movimentacoesEstoque.itemId,
        // Milissegundos desde a época, como texto do `pg` — independe do analisador de data do
        // driver e do fuso do processo.
        instanteMs: sql<string>`(extract(epoch from ${movimentacoesEstoque.criadoEm}) * 1000)::bigint`,
        saldoContadoMilesimos: movimentacoesEstoque.saldoContadoMilesimos,
      })
      .from(movimentacoesEstoque)
      .where(
        and(
          inArray(movimentacoesEstoque.itemId, ids),
          eq(movimentacoesEstoque.origem, "manual"),
          sql`(${movimentacoesEstoque.motivo} = 'saldo_inicial' or ${movimentacoesEstoque.tipo} = 'ajuste')`,
          sql`${movimentacoesEstoque.criadoEm} >= (${hoje}::date)::timestamp at time zone 'America/Sao_Paulo'`,
        ),
      )
      .orderBy(movimentacoesEstoque.itemId, desc(movimentacoesEstoque.numero)),
    custosDasPecasProntas(
      saldos.filter((item) => item.ehPecaPronta).map((item) => item.id),
      hoje,
    ),
  ]);

  const comReferencia = new Set(
    manuais.filter((linha) => tiraDaPrimeiraContagem(linha)).map((linha) => linha.itemId),
  );
  const contagemPorItem = new Map(contagensDeHoje.map((linha) => [linha.itemId, linha]));

  return saldos.map((item) => {
    const contagem = contagemPorItem.get(item.id);
    return {
      id: item.id,
      nome: item.nome,
      unidade: item.unidade,
      area: item.area,
      categoriaCompraNome: item.categoriaCompraNome,
      ativo: item.ativo,
      jaTemReferencia: comReferencia.has(item.id),
      saldoMilesimos: item.saldoMilesimos,
      contadoHojeEm: contagem ? new Date(Number(contagem.instanteMs)).toISOString() : null,
      contadoHojeMilesimos:
        contagem && contagem.saldoContadoMilesimos !== null
          ? Number(contagem.saldoContadoMilesimos)
          : null,
      custoPorPecaCentavos: custos.get(item.id) ?? null,
    };
  });
}
