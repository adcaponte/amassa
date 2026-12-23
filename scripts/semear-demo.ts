// Dados de DEMONSTRAÇÃO no banco de desenvolvimento (quick 261210-we2, pedido do Theo de 10/12/2026:
// "uma versão local do sistema de gestão com bastante dado, como se o negócio estivesse funcionando,
// principalmente com produção"). Só para a máquina do desenvolvedor:
//
//   npm run semear-demo                (banco dev sem dado de uso: semeia)
//   npm run semear-demo -- --limpar    (apaga os dados de uso com a limpeza geral e semeia de novo)
//
// Guarda: antes de qualquer coisa, recusa se o host do `DATABASE_URL` não for `localhost`,
// `127.0.0.1` ou `::1` (`scripts/demo/banco-local.ts`, com teste). Nunca roda contra produção.
//
// Quick 261211-1tx: as fotos das combinações argila + esmalte (fichas MAB07, LOB07, MAA25…) são imagens
// SINTÉTICAS (um prato em degradê na cor de cada esmalte sobre a cor da argila, feito com o sharp), gravadas
// na pasta que o app usa (`lib/combinacoes/caminho-fotos.ts`, a mesma do `npm run dev`) só DEPOIS do commit,
// com nomes determinísticos — semear de novo regrava os mesmos arquivos. O `--limpar` apaga do disco as fotos
// das combinações que o banco tinha antes e que a demonstração nova não recria (nenhum arquivo vaza).
//
// Quick 261213-2vu: o portfólio — cinco álbuns (oficina no site ligada a uma avulsa passada, oficina só na
// gestão, a primeira turma com fotos em três meses, Pinturas e Peças), imagens sintéticas no mesmo molde, na
// pasta do portfólio (`lib/portfolio/caminho-fotos.ts`), gravadas depois do commit; o `--limpar` faz o mesmo.
//
// Quick 261215-0og: as indicações do site — seis inventadas (`exemplo-demo` em todo link), duas com foto
// sintética quadrada na pasta das indicações (`lib/indicacoes/caminho-fotos.ts`), gravada depois do commit, e
// cliques nos últimos 40 dias. As indicações FICAM na limpeza geral, então a semeadura apaga só as próprias (pelo
// link) antes de inserir de novo, com ou sem `--limpar`.
//
// Quick 261221-mri: a aba Esmaltes do Estoque (`/gestao/estoque?aba=esmaltes`) — nove dos catorze esmaltes ganham uma
// foto SINTÉTICA (a plaquinha redonda na cor do esmalte), na pasta das fotos dos materiais
// (`lib/estoque/caminho-fotos.ts`), gravada depois do commit; os outros cinco ficam sem, para a tela mostrar os dois
// casos. O `--limpar` apaga do disco as que não voltarem.
//
// Quick 261223-2bh: as Postagens (`/gestao/postagens`) — o calendário do Instagram com posts passados (postados e um
// que passou do dia), os próximos, quatro ideias sem data e a divulgação do próximo evento público da Agenda.
//
// `--limpar` roda `db/limpeza/limpeza-geral.sql` — a MESMA limpeza do Roteiro 24 — dentro da mesma
// transação da semeadura: apaga vendas, despesas, ordens, orçamentos, catálogo (menos os itens do
// sistema), fornos, agenda, clientes, fornecedores, estoque e lembretes; guarda usuários, categorias,
// parâmetros, Abertura e Comparador. Os logins avulsos ficam na limpeza; os da demonstração saem pelo
// nome antes de entrarem de novo. Tudo numa transação: se algo falha, nada muda.
//
// Tudo é inventado (o repositório é público): pessoas, clientes, fornecedores, telefones e sites. As
// datas são relativas a HOJE em Brasília (`hojeEmBrasilia`), então a demonstração "anda" com o
// calendário: rodar de novo outro dia refaz tudo em volta do novo hoje. Os valores derivados vêm dos
// módulos puros do sistema — etapas (`etapasIniciais`), custo do estoque (`valorarMovimento`),
// material da ordem (`materialPrevisto`), datas de turma (`datasDaTurma`), mensalidade
// (`valorProporcional`, `vencimentoDaMensalidade`).
//
// A conta de demonstração é criada (ou tem a senha redefinida) com o hash do próprio sistema; as
// outras contas do banco local não são tocadas.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Client } from "pg";
import sharp from "sharp";

import {
  copiaDaFicha,
  planejarCobrancaDoContratado,
  valorSugeridoDoContratado,
  type FichaParaCopia,
} from "../lib/agenda/evento-pela-ficha";
import { descricaoDaContaDoEvento, notaDaBaixa, sugestaoDaBaixa } from "../lib/agenda/baixa-do-evento";
import { paraFichaDeConta } from "../lib/agenda/ficha-evento";
import { descricaoDaVendaDoContratado } from "../lib/agenda/textos-fichas";
import { datasDaTurma, diaDaSemanaDe } from "../lib/agenda/turma";
import { valorProporcional, vencimentoDaMensalidade } from "../lib/agenda/mensalidade";
import { gerarHash } from "../lib/auth/senha";
import { ESTADO_VAZIO, valorarMovimento, type EstadoDoItem, type Movimento } from "../lib/estoque/custo";
import { areaDoDestino, type DestinoDeSaida } from "../lib/estoque/destinos";
import { hojeEmBrasilia } from "../lib/financeiro/formato";
import { chaveDoAssuntoDaDivulgacao, diaDaDivulgacao, tituloDaDivulgacao } from "../lib/postagens/regras";
import { somarDias } from "../lib/producao/calendario";
import {
  etapasIniciais,
  type CaminhoOrdem,
  type EtapaProducao,
  type StatusOrdem,
  type TipoOrdem,
} from "../lib/producao/etapas";
import { materialPrevisto, previstoComPlano } from "../lib/producao/material";
import { caminhoDaFotoDeCombinacao, diretorioDeFotosDeCombinacao } from "../lib/combinacoes/caminho-fotos";
import { caminhoDaFotoDoPortfolio, diretorioDeFotosDoPortfolio } from "../lib/portfolio/caminho-fotos";
import { caminhoDaFotoDaIndicacao, diretorioDeFotosDasIndicacoes } from "../lib/indicacoes/caminho-fotos";
import { caminhoDaFotoDoMaterial, diretorioDeFotosDosMateriais } from "../lib/estoque/caminho-fotos";
import { LADO_DA_FOTO_DA_INDICACAO } from "../lib/indicacoes/foto";

import { destinoSemCredenciais, ehBancoLocal } from "./demo/banco-local";

// ---------------------------------------------------------------------------------------------
// Guarda — antes de qualquer conexão
// ---------------------------------------------------------------------------------------------

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const URL_DO_BANCO = process.env.DATABASE_URL;
if (!ehBancoLocal(URL_DO_BANCO)) {
  console.error(
    `Recusado: o semeador de demonstração só roda contra um banco nesta máquina (localhost, 127.0.0.1 ou ::1).\n` +
      `  O DATABASE_URL aponta para ${destinoSemCredenciais(URL_DO_BANCO)}.\n` +
      `  Confira o .env.local (o banco do docker/compose.dev.yml fica em 127.0.0.1:5433). Nada foi feito.`,
  );
  process.exit(1);
}

// Credencial de TESTE LOCAL — só existe no banco de desenvolvimento desta máquina (a guarda acima
// recusa qualquer outro). Não é senha de ninguém nem de lugar nenhum.
const EMAIL_DEMO = "demo@amuleto.local";
const NOME_DEMO = "Demo";
const SENHA_DEMO = "amuleto-demo-2026";

// Taxa da maquininha usada nas vendas no cartão da demonstração (3,49%).
const TAXA_CARTAO_PONTOS_BASE = 349;

const USO =
  "Uso: npm run semear-demo                (banco dev sem dado de uso)\n" +
  "     npm run semear-demo -- --limpar    (apaga os dados de uso e semeia de novo)";

class Recusa extends Error {}

// ---------------------------------------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------------------------------------

// Sorteio com semente fixa (mulberry32): a mesma demonstração toda vez, relativa a hoje.
function criarSorteio(semente: number): () => number {
  let estado = semente >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sorteio = criarSorteio(20261210);
function inteiro(min: number, max: number): number {
  return min + Math.floor(sorteio() * (max - min + 1));
}
function chance(p: number): boolean {
  return sorteio() < p;
}
function escolher<T>(lista: readonly T[]): T {
  return lista[Math.floor(sorteio() * lista.length)];
}

const HOJE = hojeEmBrasilia(new Date());
function dia(deslocamento: number): string {
  return somarDias(HOJE, deslocamento);
}
// Um momento em Brasília (sem horário de verão desde 2019: sempre -03:00).
function momento(data: string, hora: string): string {
  return `${data}T${hora}:00-03:00`;
}
function mesDe(data: string): string {
  return data.slice(0, 7);
}
function primeiroDia(mes: string): string {
  return `${mes}-01`;
}
function mesVizinho(mes: string, delta: number): string {
  const [ano, m] = mes.split("-").map(Number);
  const data = new Date(Date.UTC(ano, m - 1 + delta, 1));
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}`;
}
function minimo(a: string, b: string): string {
  return a < b ? a : b;
}

type Forma = "dinheiro" | "pix" | "cartao";
function formaDoBalcao(): Forma {
  const sorte = sorteio();
  return sorte < 0.5 ? "pix" : sorte < 0.85 ? "cartao" : "dinheiro";
}

// ---------------------------------------------------------------------------------------------
// Conexão, linha do tempo e escritores
// ---------------------------------------------------------------------------------------------

let cliente: Client;
let usuarioId = "";

async function linhas<T>(texto: string, parametros: unknown[] = []): Promise<T[]> {
  const resultado = await cliente.query(texto, parametros);
  return resultado.rows as T[];
}
async function uma<T>(texto: string, parametros: unknown[] = []): Promise<T> {
  const resultado = await linhas<T>(texto, parametros);
  if (resultado.length === 0) {
    throw new Error(`Nenhuma linha devolvida por: ${texto.slice(0, 80)}`);
  }
  return resultado[0];
}
async function idDe(texto: string, parametros: unknown[] = []): Promise<string> {
  return (await uma<{ id: string }>(texto, parametros)).id;
}

// A linha do tempo: documentos, estoque e ordens entram na ordem do calendário, para a numeração
// (venda nº, ordem nº, movimentação nº) e o custo médio seguirem a história.
type Tarefa = { quando: string; sequencia: number; executar: () => Promise<void> };
const tarefas: Tarefa[] = [];
function agendar(data: string, hora: string, executar: () => Promise<void>): void {
  tarefas.push({ quando: `${data} ${hora}`, sequencia: tarefas.length, executar });
}
async function executarLinhaDoTempo(): Promise<void> {
  const ordenadas = [...tarefas].sort((a, b) =>
    a.quando === b.quando ? a.sequencia - b.sequencia : a.quando < b.quando ? -1 : 1,
  );
  for (const tarefa of ordenadas) {
    await tarefa.executar();
  }
}

const categorias = new Map<string, { id: string; area: string }>();
// As categorias com `chave_do_sistema` também entram como "@chave" — as três de material da 0036
// (quick 261211-cj7) são achadas assim, nunca pelo nome (que o dono pode trocar).
const CATEGORIA_ARGILA = "@argila";
const CATEGORIA_ESMALTE = "@esmalte";
const CATEGORIA_INSUMO = "@insumo_pecas";
async function carregarCategorias(): Promise<void> {
  const todas = await linhas<{ id: string; nome: string; area: string; chave: string | null }>(
    "select id, nome, area, chave_do_sistema as chave from categorias",
  );
  for (const categoria of todas) {
    categorias.set(categoria.nome, { id: categoria.id, area: categoria.area });
    if (categoria.chave) {
      categorias.set(`@${categoria.chave}`, { id: categoria.id, area: categoria.area });
    }
  }
}
function categoria(nome: string): { id: string; area: string } {
  const encontrada = categorias.get(nome);
  if (!encontrada) {
    throw new Error(`Categoria "${nome}" não existe — o banco está migrado (sementes da 0016 e da 0036)?`);
  }
  return encontrada;
}

type LinhaDoDocumento = {
  descricao: string;
  categoria: string;
  quantidade?: number;
  valorCentavos: number;
  itemId?: string | null;
  quantidadeEstoque?: string | null;
};
type ParcelaDoDocumento = {
  vencimento: string;
  valorCentavos: number;
  forma: Forma;
  pagoEm: string | null;
  rotulo?: string | null;
};
type Documento = {
  tipo: "venda" | "despesa";
  data: string;
  hora?: string;
  pessoaNome?: string | null;
  clienteId?: string | null;
  fornecedorId?: string | null;
  titulo?: string | null;
  contaFixaId?: string | null;
  mesReferencia?: string | null;
  linhas: LinhaDoDocumento[];
  parcelas: ParcelaDoDocumento[];
};

// Um documento com linhas e parcelas que somam igual (o gatilho adiado `conferir_soma_*` confere no
// commit). Venda paga no cartão leva a taxa da maquininha, como o `gravarVenda` grava.
async function lancarDocumento(doc: Documento): Promise<{ id: string; linhaIds: string[] }> {
  const somaLinhas = doc.linhas.reduce((soma, linha) => soma + linha.valorCentavos, 0);
  const somaParcelas = doc.parcelas.reduce((soma, parcela) => soma + parcela.valorCentavos, 0);
  if (somaLinhas !== somaParcelas || doc.linhas.length === 0 || doc.parcelas.length === 0) {
    throw new Error(
      `Documento de ${doc.data} com soma das linhas ${somaLinhas} ≠ parcelas ${somaParcelas}.`,
    );
  }
  const criadoEm = momento(doc.data, doc.hora ?? "10:00");
  const id = await idDe(
    `insert into documentos
       (tipo, data, pessoa_nome, cliente_id, fornecedor_id, titulo, conta_fixa_id, mes_referencia,
        criado_por, criado_em, atualizado_em)
     values ($1::tipo_documento, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10) returning id`,
    [
      doc.tipo,
      doc.data,
      doc.pessoaNome ?? null,
      doc.clienteId ?? null,
      doc.fornecedorId ?? null,
      doc.titulo ?? null,
      doc.contaFixaId ?? null,
      doc.mesReferencia ?? null,
      usuarioId,
      criadoEm,
    ],
  );
  const linhaIds: string[] = [];
  for (const [ordem, linha] of doc.linhas.entries()) {
    linhaIds.push(
      await idDe(
        `insert into documento_linhas
           (documento_id, ordem, item_id, descricao, categoria_id, quantidade, quantidade_estoque,
            valor_centavos, criado_em, atualizado_em)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9) returning id`,
        [
          id,
          ordem,
          linha.itemId ?? null,
          linha.descricao.slice(0, 160),
          categoria(linha.categoria).id,
          linha.quantidade ?? 1,
          linha.quantidadeEstoque ?? null,
          linha.valorCentavos,
          criadoEm,
        ],
      ),
    );
  }
  for (const [indice, parcela] of doc.parcelas.entries()) {
    const taxa =
      doc.tipo === "venda" && parcela.forma === "cartao" && parcela.pagoEm !== null
        ? TAXA_CARTAO_PONTOS_BASE
        : null;
    await cliente.query(
      `insert into parcelas
         (documento_id, numero, vencimento, valor_centavos, forma, pago_em, pago_por, taxa_pontos_base,
          rotulo, criado_em, atualizado_em)
       values ($1, $2, $3, $4, $5::forma_pagamento, $6, $7, $8, $9, $10, $10)`,
      [
        id,
        indice + 1,
        parcela.vencimento,
        parcela.valorCentavos,
        parcela.forma,
        parcela.pagoEm,
        parcela.pagoEm ? usuarioId : null,
        taxa,
        parcela.rotulo ?? null,
        criadoEm,
      ],
    );
  }
  contagem.documentos += 1;
  return { id, linhaIds };
}

// ---------------------------------------------------------------------------------------------
// Catálogo, estoque e o livro de movimentações
// ---------------------------------------------------------------------------------------------

type Item = {
  id: string;
  nome: string;
  precoCentavos: number | null;
  categoriaVenda: string | null;
  categoriaCompra: string | null;
  minimoMilesimos: number;
  // Material: o fornecedor e o pacote de compra (milésimos e preço).
  fornecedor?: string;
  pacoteMilesimos?: number;
  pacoteCentavos?: number;
  pacoteTexto?: string;
  acabando?: boolean;
};
const itens = new Map<string, Item>();
function item(chave: string): Item {
  const encontrado = itens.get(chave);
  if (!encontrado) {
    throw new Error(`Item "${chave}" não foi criado.`);
  }
  return encontrado;
}
const estados = new Map<string, EstadoDoItem>();
function saldo(chave: string): number {
  return (estados.get(item(chave).id) ?? ESTADO_VAZIO).saldoMilesimos;
}

// Os esmaltes e reagentes que a casa já usa (Theo, chat, 10/12/2026): código, nome, tipo e se começa
// acabando (para o banner do Estoque ter o que mostrar). Desde a quick 261211-cj7 todos vão na categoria
// Esmalte (reagente é esmalte); o "tipo" aqui só muda o mínimo e o pacote.
const ESMALTES_DA_CASA: readonly [string, string, "esmalte" | "reagente", boolean][] = [
  ["R25", "Maldivas", "reagente", false],
  ["R64", "Búzios", "reagente", false],
  ["R10", "Bahamas", "reagente", false],
  ["R28", "Olho de tigre", "reagente", false],
  ["R40", "Laguna", "reagente", true],
  ["B07", "Verde lago", "esmalte", false],
  ["B06", "Verde menta", "esmalte", true],
  ["B30", "Uva", "esmalte", false],
  ["B13", "Pitanga", "esmalte", false],
  ["B32", "Palha", "esmalte", false],
  ["B75", "Maiólica", "esmalte", false],
  ["A25", "Linho", "esmalte", false],
  ["A08", "Camurça", "esmalte", false],
  ["T00", "Transparente", "esmalte", false],
];

async function criarItem(
  chave: string,
  dados: {
    nome: string;
    categoriaVenda?: string;
    precoCentavos?: number | null;
    atalhoVenda?: boolean;
    controlaEstoque?: boolean;
    unidade?: "un" | "g" | "kg" | "ml" | "l" | "m";
    categoriaCompra?: string;
    atalhoCompra?: boolean;
    minimoMilesimos?: number;
    observacoes?: string;
    // Quick 261211-0fm (0033): o código do material.
    codigo?: string;
  } & Omit<Partial<Item>, "id" | "nome" | "precoCentavos" | "categoriaVenda" | "categoriaCompra">,
): Promise<Item> {
  const id = await idDe(
    `insert into itens_catalogo
       (nome, categoria_venda_id, preco_venda_centavos, aparece_na_venda, atalho_venda,
        controla_estoque, unidade, categoria_compra_id, atalho_compra, estoque_minimo_milesimos,
        observacoes, codigo)
     values ($1, $2, $3, $4, $5, $6, $7::unidade_estoque, $8, $9, $10, $11, $12) returning id`,
    [
      dados.nome,
      dados.categoriaVenda ? categoria(dados.categoriaVenda).id : null,
      dados.precoCentavos ?? null,
      Boolean(dados.categoriaVenda),
      dados.atalhoVenda ?? false,
      dados.controlaEstoque ?? false,
      dados.unidade ?? null,
      dados.categoriaCompra ? categoria(dados.categoriaCompra).id : null,
      dados.atalhoCompra ?? false,
      dados.minimoMilesimos ?? 0,
      dados.observacoes ?? null,
      dados.codigo ?? null,
    ],
  );
  const novo: Item = {
    id,
    nome: dados.nome,
    precoCentavos: dados.precoCentavos ?? null,
    categoriaVenda: dados.categoriaVenda ?? null,
    categoriaCompra: dados.categoriaCompra ?? null,
    minimoMilesimos: dados.minimoMilesimos ?? 0,
    fornecedor: dados.fornecedor,
    pacoteMilesimos: dados.pacoteMilesimos,
    pacoteCentavos: dados.pacoteCentavos,
    pacoteTexto: dados.pacoteTexto,
    acabando: dados.acabando,
  };
  itens.set(chave, novo);
  return novo;
}

type Movimentacao = {
  chave: string;
  origem: "venda" | "compra" | "producao" | "manual";
  tipo: "entrada" | "saida";
  movimento: Movimento;
  quando: string;
  motivo?: "peca_pronta" | null;
  destino?: DestinoDeSaida | null;
  area?: string | null;
  valorInformadoCentavos?: number;
  documentoId?: string | null;
  documentoLinhaId?: string | null;
  encomendaId?: string | null;
  materialDaOrdem?: "argila" | "esmalte" | null;
  nota?: string | null;
  // Quick 261211-jgz: a saída de uma baixa de evento (destino `aula`) leva o evento.
  eventoId?: string | null;
};

// A porta única do livro da demonstração: valora pelo módulo puro (`valorarMovimento`, o mesmo do
// `gravarMovimentacoes`) e grava com o momento da história.
async function movimentar(m: Movimentacao): Promise<void> {
  const alvo = item(m.chave);
  const estado = estados.get(alvo.id) ?? ESTADO_VAZIO;
  const valorado = valorarMovimento(estado, m.movimento);
  await cliente.query(
    `insert into movimentacoes_estoque
       (item_id, origem, tipo, motivo, destino, area, quantidade_milesimos, valor_centavos,
        valor_informado_centavos, documento_id, documento_linha_id, encomenda_id, material_da_ordem,
        nota, registrado_por, criado_em, evento_id)
     values ($1, $2::origem_movimentacao, $3::tipo_movimentacao, $4::motivo_movimentacao,
             $5::destino_saida, $6::area_financeira, $7, $8, $9, $10, $11, $12,
             $13::material_da_ordem, $14, $15, $16, $17)`,
    [
      alvo.id,
      m.origem,
      m.tipo,
      m.motivo ?? null,
      m.destino ?? null,
      m.destino ? areaDoDestino(m.destino) : (m.area ?? null),
      valorado.quantidadeMilesimos,
      valorado.valorCentavos,
      m.tipo === "entrada" ? (m.valorInformadoCentavos ?? 0) : null,
      m.documentoId ?? null,
      m.documentoLinhaId ?? null,
      m.encomendaId ?? null,
      m.materialDaOrdem ?? null,
      m.nota ? m.nota.slice(0, 160) : null,
      usuarioId,
      m.quando,
      m.destino === "aula" ? (m.eventoId ?? null) : null,
    ],
  );
  estados.set(alvo.id, valorado.estadoDepois);
  contagem.movimentacoes += 1;
}

const fornecedores = new Map<string, { id: string; nome: string }>();

// Uma compra de materiais a um fornecedor: a despesa (com as linhas do estoque) e as entradas.
// Paga no dia, ou no boleto (a pagar) quando `prazoDias` vem.
async function comprar(
  data: string,
  hora: string,
  chaveFornecedor: string,
  compras: { chave: string; pacotes: number }[],
  prazoDias: number | null = null,
): Promise<void> {
  const fornecedor = fornecedores.get(chaveFornecedor);
  if (!fornecedor) {
    throw new Error(`Fornecedor "${chaveFornecedor}" não existe.`);
  }
  const linhasDaCompra = compras.map((compra) => {
    const alvo = item(compra.chave);
    const milesimos = (alvo.pacoteMilesimos ?? 1000) * compra.pacotes;
    return {
      compra,
      alvo,
      milesimos,
      valor: (alvo.pacoteCentavos ?? 1000) * compra.pacotes,
    };
  });
  const total = linhasDaCompra.reduce((soma, linha) => soma + linha.valor, 0);
  const documento = await lancarDocumento({
    tipo: "despesa",
    data,
    hora,
    pessoaNome: fornecedor.nome,
    fornecedorId: fornecedor.id,
    linhas: linhasDaCompra.map((linha) => ({
      descricao: linha.alvo.nome,
      categoria: linha.alvo.categoriaCompra ?? CATEGORIA_INSUMO,
      quantidade: 1,
      quantidadeEstoque: String(linha.milesimos / 1000),
      valorCentavos: linha.valor,
      itemId: linha.alvo.id,
    })),
    parcelas:
      prazoDias === null
        ? [{ vencimento: data, valorCentavos: total, forma: "pix", pagoEm: data }]
        : [
            {
              vencimento: somarDias(data, prazoDias),
              valorCentavos: total,
              forma: "pix",
              pagoEm: somarDias(data, prazoDias) <= HOJE ? somarDias(data, prazoDias) : null,
              rotulo: "boleto",
            },
          ],
  });
  for (const [indice, linha] of linhasDaCompra.entries()) {
    await movimentar({
      chave: linha.compra.chave,
      origem: "compra",
      tipo: "entrada",
      movimento: { tipo: "entrada_com_preco", milesimos: linha.milesimos, pagoCentavos: linha.valor },
      valorInformadoCentavos: linha.valor,
      documentoId: documento.id,
      documentoLinhaId: documento.linhaIds[indice],
      quando: momento(data, hora),
    });
  }
}

// Antes de uma baixa: se o saldo ficaria abaixo do mínimo, a casa compra (um pacote por vez). Os
// itens "acabando" param de ser repostos nos últimos 12 dias — é o que os deixa abaixo do mínimo hoje.
async function garantirSaldo(chave: string, precisa: number, data: string): Promise<void> {
  const alvo = item(chave);
  if (!alvo.fornecedor || !alvo.pacoteMilesimos) {
    return;
  }
  if (alvo.acabando && data >= dia(-12)) {
    return;
  }
  let pacotes = 0;
  while (saldo(chave) - precisa + pacotes * alvo.pacoteMilesimos < alvo.minimoMilesimos * 1.2) {
    pacotes += 1;
  }
  if (pacotes > 0) {
    const prazo = data >= dia(-20) && chance(0.5) ? 28 : null;
    await comprar(data, "08:30", alvo.fornecedor, [{ chave, pacotes }], prazo);
  }
}

async function baixar(
  chave: string,
  milesimos: number,
  data: string,
  hora: string,
  destino: DestinoDeSaida,
  extra: { nota?: string; encomendaId?: string; materialDaOrdem?: "argila" | "esmalte"; eventoId?: string } = {},
): Promise<void> {
  if (milesimos <= 0) {
    return;
  }
  await garantirSaldo(chave, milesimos, data);
  await movimentar({
    chave,
    origem: "manual",
    tipo: "saida",
    movimento: { tipo: "saida", milesimos },
    destino,
    quando: momento(data, hora),
    nota: extra.nota ?? null,
    encomendaId: destino === "encomenda" ? (extra.encomendaId ?? null) : null,
    materialDaOrdem: destino === "encomenda" ? (extra.materialDaOrdem ?? null) : null,
    eventoId: destino === "aula" ? (extra.eventoId ?? null) : null,
  });
}

// ---------------------------------------------------------------------------------------------
// Contagem do que foi semeado (o resumo final confere no banco)
// ---------------------------------------------------------------------------------------------

const contagem = { documentos: 0, movimentacoes: 0 };

// ---------------------------------------------------------------------------------------------
// 1. Conta, configuração e catálogo
// ---------------------------------------------------------------------------------------------

async function prepararConta(): Promise<void> {
  const senhaHash = await gerarHash(SENHA_DEMO);
  const existente = await linhas<{ id: string }>(
    "select id from usuarios where lower(email) = lower($1)",
    [EMAIL_DEMO],
  );
  if (existente[0]) {
    usuarioId = existente[0].id;
    await cliente.query(
      "update usuarios set nome = $2, senha_hash = $3, ativo = true where id = $1",
      [usuarioId, NOME_DEMO, senhaHash],
    );
  } else {
    usuarioId = await idDe(
      "insert into usuarios (nome, email, senha_hash) values ($1, $2, $3) returning id",
      [NOME_DEMO, EMAIL_DEMO, senhaHash],
    );
  }
}

async function prepararConfiguracao(): Promise<void> {
  await cliente.query(
    `insert into configuracao_financeira (linha_unica, taxa_cartao_pontos_base, saldo_inicial_centavos, data_saldo_inicial)
     values (true, $1, $2, $3)
     on conflict (linha_unica) do update
       set taxa_cartao_pontos_base = excluded.taxa_cartao_pontos_base,
           saldo_inicial_centavos = excluded.saldo_inicial_centavos,
           data_saldo_inicial = excluded.data_saldo_inicial`,
    [TAXA_CARTAO_PONTOS_BASE, 1_500_000, dia(-100)],
  );
  // Os itens do sistema que a demonstração cobra precisam de preço (no banco novo nascem sem).
  const precos: [string, number][] = [
    ["uso_livre_hora", 3000],
    ["queima_externa_p", 1500],
    ["queima_externa_m", 2500],
    ["queima_externa_g", 4000],
  ];
  for (const [chave, centavos] of precos) {
    await cliente.query(
      `update itens_catalogo set preco_venda_centavos = $2
        where chave_do_sistema = $1 and preco_venda_centavos is null`,
      [chave, centavos],
    );
  }
  const sistema = await linhas<{ chave_do_sistema: string; id: string; nome: string; preco: number | null; categoria: string }>(
    `select i.chave_do_sistema, i.id, i.nome, i.preco_venda_centavos as preco, c.nome as categoria
       from itens_catalogo i join categorias c on c.id = i.categoria_venda_id
      where i.chave_do_sistema is not null`,
  );
  for (const linha of sistema) {
    itens.set(`sistema:${linha.chave_do_sistema}`, {
      id: linha.id,
      nome: linha.nome,
      precoCentavos: linha.preco,
      categoriaVenda: linha.categoria,
      categoriaCompra: null,
      minimoMilesimos: 0,
    });
  }
}

type ChavePeca =
  | "caneca"
  | "xicara"
  | "prato_raso"
  | "prato_sobremesa"
  | "cumbuca"
  | "vaso"
  | "bowl"
  | "copo"
  | "acucareiro"
  | "travessa"
  | "moringa"
  | "incensario"
  | "biscoito";

type Peca = {
  nome: string;
  precoCentavos: number;
  argilaG: number;
  esmalteG: number;
  horas: number;
  medidas: [number, number, number];
  custoCentavos: number;
  categoriaVenda: string;
  fichaId: string;
};
const pecas = new Map<ChavePeca, Peca>();
function peca(chave: ChavePeca): Peca {
  const encontrada = pecas.get(chave);
  if (!encontrada) {
    throw new Error(`Peça "${chave}" não foi criada.`);
  }
  return encontrada;
}

async function criarFicha(dados: {
  nome: string;
  argilaG: number;
  esmalteG: number;
  horas: number;
  medidas: [number, number, number];
  itemId: string | null;
  precoPraticadoCentavos: number | null;
  embalagemCentavos?: number;
}): Promise<string> {
  return idDe(
    `insert into fichas_precificacao
       (nome, argila_miligramas, esmalte_miligramas, horas_milesimos, largura_mm, profundidade_mm,
        altura_mm, embalagem_centavos, preco_praticado_centavos, exclusiva, item_catalogo_id, criado_por)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning id`,
    [
      dados.nome.slice(0, 120),
      dados.argilaG * 1000,
      dados.esmalteG * 1000,
      Math.round(dados.horas * 1000),
      dados.medidas[0],
      dados.medidas[1],
      dados.medidas[2],
      dados.embalagemCentavos ?? 150,
      dados.itemId ? null : dados.precoPraticadoCentavos,
      dados.itemId === null,
      dados.itemId,
      usuarioId,
    ],
  );
}

async function criarCatalogo(): Promise<void> {
  // Peças da casa: aparecem na venda, guardam estoque (1 peça = 1 un) e têm a ficha de linha.
  const definicoes: [ChavePeca, Omit<Peca, "fichaId">][] = [
    ["caneca", { nome: "Caneca Cerrado 300 ml", precoCentavos: 9500, argilaG: 420, esmalteG: 55, horas: 0.6, medidas: [90, 90, 105], custoCentavos: 2600, categoriaVenda: "Peças prontas" }],
    ["xicara", { nome: "Xícara de café com pires", precoCentavos: 8500, argilaG: 380, esmalteG: 50, horas: 0.7, medidas: [120, 120, 70], custoCentavos: 2300, categoriaVenda: "Peças prontas" }],
    ["prato_raso", { nome: "Prato raso 27 cm", precoCentavos: 12000, argilaG: 900, esmalteG: 90, horas: 0.8, medidas: [270, 270, 30], custoCentavos: 3400, categoriaVenda: "Peças prontas" }],
    ["prato_sobremesa", { nome: "Prato de sobremesa 20 cm", precoCentavos: 8000, argilaG: 550, esmalteG: 60, horas: 0.5, medidas: [200, 200, 25], custoCentavos: 2100, categoriaVenda: "Peças prontas" }],
    ["cumbuca", { nome: "Cumbuca 600 ml", precoCentavos: 9000, argilaG: 600, esmalteG: 70, horas: 0.6, medidas: [150, 150, 80], custoCentavos: 2500, categoriaVenda: "Peças prontas" }],
    ["vaso", { nome: "Vaso Pireneus médio", precoCentavos: 18000, argilaG: 1600, esmalteG: 140, horas: 1.5, medidas: [160, 160, 260], custoCentavos: 5200, categoriaVenda: "Peças prontas" }],
    ["bowl", { nome: "Bowl grande de servir", precoCentavos: 22000, argilaG: 1800, esmalteG: 160, horas: 1.4, medidas: [300, 300, 110], custoCentavos: 6100, categoriaVenda: "Peças prontas" }],
    ["copo", { nome: "Copo de cerâmica 250 ml", precoCentavos: 6000, argilaG: 300, esmalteG: 40, horas: 0.4, medidas: [80, 80, 110], custoCentavos: 1600, categoriaVenda: "Peças prontas" }],
    ["acucareiro", { nome: "Açucareiro com tampa", precoCentavos: 11000, argilaG: 650, esmalteG: 70, horas: 0.9, medidas: [110, 110, 120], custoCentavos: 3000, categoriaVenda: "Peças prontas" }],
    ["travessa", { nome: "Travessa oval 35 cm", precoCentavos: 19000, argilaG: 1700, esmalteG: 150, horas: 1.2, medidas: [350, 240, 60], custoCentavos: 5600, categoriaVenda: "Peças prontas" }],
    ["moringa", { nome: "Moringa com copo", precoCentavos: 26000, argilaG: 2400, esmalteG: 200, horas: 2, medidas: [180, 180, 300], custoCentavos: 7800, categoriaVenda: "Peças prontas" }],
    ["incensario", { nome: "Incensário Folha", precoCentavos: 4500, argilaG: 150, esmalteG: 0, horas: 0.3, medidas: [120, 60, 20], custoCentavos: 900, categoriaVenda: "Peças prontas" }],
    ["biscoito", { nome: "Peça para pintar (biscoito)", precoCentavos: 3500, argilaG: 350, esmalteG: 0, horas: 0.4, medidas: [120, 120, 60], custoCentavos: 1100, categoriaVenda: "Peças para pintar" }],
  ];
  for (const [chave, definicao] of definicoes) {
    const novo = await criarItem(`peca:${chave}`, {
      nome: definicao.nome,
      categoriaVenda: definicao.categoriaVenda,
      precoCentavos: definicao.precoCentavos,
      atalhoVenda: chave === "caneca" || chave === "biscoito",
      controlaEstoque: true,
      unidade: "un",
      categoriaCompra: "Produção da casa",
      minimoMilesimos: chave === "caneca" ? 10000 : chave === "biscoito" ? 15000 : 0,
    });
    const fichaId = await criarFicha({
      nome: definicao.nome,
      argilaG: definicao.argilaG,
      esmalteG: definicao.esmalteG,
      horas: definicao.horas,
      medidas: definicao.medidas,
      itemId: novo.id,
      precoPraticadoCentavos: null,
    });
    pecas.set(chave, { ...definicao, fichaId });
  }

  // Cafeteria: vendidos no balcão, sem estoque.
  const cafe: [string, string, number][] = [
    ["cafe_coado", "Café coado", 900],
    ["espresso", "Espresso", 700],
    ["cappuccino", "Cappuccino", 1400],
    ["pao_de_queijo", "Pão de queijo (porção)", 1200],
    ["bolo_mandioca", "Bolo de mandioca (fatia)", 1200],
    ["suco_caja", "Suco de cajá", 1100],
    ["cha_capim", "Chá de capim-santo", 900],
    ["empadao", "Empadão goiano (fatia)", 1800],
    ["agua", "Água com gás", 600],
  ];
  for (const [chave, nome, preco] of cafe) {
    await criarItem(`cafe:${chave}`, {
      nome,
      categoriaVenda: "Bebidas e comidas",
      precoCentavos: preco,
      atalhoVenda: ["cafe_coado", "espresso", "cappuccino", "pao_de_queijo"].includes(chave),
    });
  }

  // Loja: revenda com estoque.
  await criarItem("loja:caderno", {
    nome: "Caderno de croqui A5", categoriaVenda: "Materiais e papelaria", precoCentavos: 4500,
    controlaEstoque: true, unidade: "un", categoriaCompra: "Mercadoria para revenda", minimoMilesimos: 5000,
    fornecedor: "embalagens", pacoteMilesimos: 20000, pacoteCentavos: 42000,
  });
  await criarItem("loja:avental", {
    nome: "Avental de lona", categoriaVenda: "Materiais e papelaria", precoCentavos: 8900,
    controlaEstoque: true, unidade: "un", categoriaCompra: "Mercadoria para revenda", minimoMilesimos: 3000,
    fornecedor: "ferramentas", pacoteMilesimos: 10000, pacoteCentavos: 39000,
  });
  await criarItem("loja:kit_pinceis", {
    nome: "Kit de pincéis para cerâmica", categoriaVenda: "Materiais e papelaria", precoCentavos: 6500,
    controlaEstoque: true, unidade: "un", categoriaCompra: "Mercadoria para revenda", minimoMilesimos: 4000,
    fornecedor: "ferramentas", pacoteMilesimos: 12000, pacoteCentavos: 38400,
  });

  // Materiais: só estoque. Argilas e esmaltes com o código da casa (quick 261211-0fm, decisões do Theo
  // em 10–11/12/2026): argilas MA, LO, BE; esmaltes B (brilhante), A (acetinado), T (transparente);
  // reagentes R. Quick 261211-cj7: as argilas na categoria Argila, os 14 esmaltes e reagentes na Esmalte,
  // e o resto da produção (óxido, cone, papel de seda) na Insumo — o planejador lista só Argila e Esmalte. As chaves `mat:argila` (Marfim) e `mat:argila_be` (Branco everest, a
  // das xícaras) substituem a antiga "Argila de alta temperatura (grês)" e a "Massa de porcelana".
  const materiais: [string, Parameters<typeof criarItem>[1]][] = [
    ["argila", { nome: "Marfim", codigo: "MA", unidade: "kg", categoriaCompra: CATEGORIA_ARGILA, minimoMilesimos: 60000, fornecedor: "ceramica", pacoteMilesimos: 100000, pacoteCentavos: 52000, atalhoCompra: true }],
    ["argila_lo", { nome: "Londres", codigo: "LO", unidade: "kg", categoriaCompra: CATEGORIA_ARGILA, minimoMilesimos: 25000, fornecedor: "ceramica", pacoteMilesimos: 50000, pacoteCentavos: 31000 }],
    ["argila_be", { nome: "Branco everest", codigo: "BE", unidade: "kg", categoriaCompra: CATEGORIA_ARGILA, minimoMilesimos: 20000, fornecedor: "ceramica", pacoteMilesimos: 40000, pacoteCentavos: 38000 }],
    ...ESMALTES_DA_CASA.map(([codigo, nome, tipo, acabando]): [string, Parameters<typeof criarItem>[1]] => [
      `esm_${codigo.toLowerCase()}`,
      {
        nome,
        codigo,
        unidade: "kg",
        categoriaCompra: CATEGORIA_ESMALTE,
        minimoMilesimos: tipo === "reagente" ? 300 : 1000,
        fornecedor: "esmaltes",
        pacoteMilesimos: tipo === "reagente" ? 1000 : 5000,
        pacoteCentavos: tipo === "reagente" ? 18000 : 36000,
        acabando,
      },
    ]),
    ["oxido", { nome: "Óxido de ferro vermelho", unidade: "g", categoriaCompra: CATEGORIA_INSUMO, minimoMilesimos: 500000, fornecedor: "esmaltes", pacoteMilesimos: 1000000, pacoteCentavos: 8500 }],
    ["cone", { nome: "Cone pirométrico 6", unidade: "un", categoriaCompra: CATEGORIA_INSUMO, minimoMilesimos: 20000, fornecedor: "ferramentas", pacoteMilesimos: 50000, pacoteCentavos: 21000, acabando: true }],
    ["embalagem", { nome: "Papel de seda para embalar peças", unidade: "un", categoriaCompra: CATEGORIA_INSUMO, minimoMilesimos: 100000, fornecedor: "embalagens", pacoteMilesimos: 500000, pacoteCentavos: 9500 }],
    ["pincel_aula", { nome: "Pincel para aula", unidade: "un", categoriaCompra: "Material de aula", minimoMilesimos: 10000, fornecedor: "ferramentas", pacoteMilesimos: 20000, pacoteCentavos: 24000 }],
    // Quick 261211-fa2: o material das fichas de evento (aquarela e aniversário).
    ["papel_aquarela", { nome: "Papel para aquarela A4 300 g", unidade: "un", categoriaCompra: "Material de aula", minimoMilesimos: 20000, fornecedor: "ferramentas", pacoteMilesimos: 50000, pacoteCentavos: 15000 }],
    ["aquarela", { nome: "Tinta aquarela (mistura de cores)", unidade: "ml", categoriaCompra: "Material de aula", minimoMilesimos: 100000, fornecedor: "ferramentas", pacoteMilesimos: 500000, pacoteCentavos: 9000 }],
    ["avental_aula", { nome: "Avental de aula infantil", unidade: "un", categoriaCompra: "Material de aula", minimoMilesimos: 5000, fornecedor: "ferramentas", pacoteMilesimos: 10000, pacoteCentavos: 25000 }],
    ["cafe_grao", { nome: "Café em grão (torra média)", unidade: "kg", categoriaCompra: "Insumos da cafeteria", minimoMilesimos: 3000, fornecedor: "torrefacao", pacoteMilesimos: 5000, pacoteCentavos: 42000, atalhoCompra: true }],
    ["leite", { nome: "Leite integral", unidade: "l", categoriaCompra: "Insumos da cafeteria", minimoMilesimos: 12000, fornecedor: "laticinio", pacoteMilesimos: 24000, pacoteCentavos: 13000, acabando: true }],
    ["polvilho", { nome: "Polvilho azedo", unidade: "kg", categoriaCompra: "Insumos da cafeteria", minimoMilesimos: 5000, fornecedor: "laticinio", pacoteMilesimos: 10000, pacoteCentavos: 12000 }],
    ["queijo", { nome: "Queijo meia-cura", unidade: "kg", categoriaCompra: "Insumos da cafeteria", minimoMilesimos: 2000, fornecedor: "laticinio", pacoteMilesimos: 4000, pacoteCentavos: 22000 }],
  ];
  for (const [chave, dados] of materiais) {
    await criarItem(`mat:${chave}`, { ...dados, controlaEstoque: true });
  }
}

// ---------------------------------------------------------------------------------------------
// 2. Fornecedores e logins (sem senha nenhuma — só onde entrar e com quê)
// ---------------------------------------------------------------------------------------------

async function criarFornecedores(): Promise<void> {
  const lista: [string, Record<string, string | null> & { nome: string; area: string }][] = [
    ["ceramica", { nome: "Cerâmica Brasil Insumos", vende: "Argilas, massas de porcelana e engobes", area: "pecas", cidade: "Entrega em Pirenópolis às quintas", whatsapp: "(62) 9 0000-1101", contato: "Rose (vendas)", site: "https://loja.ceramicabrasil.exemplo.com.br", login: "cnpj da casa", prazo: "Boleto 28 dias; pix com 3% de desconto", obs: "Pedido mínimo de 100 kg para frete grátis.\nArgila grês chega em sacos de 25 kg." }],
    ["esmaltes", { nome: "Esmaltes Minas Cores", vende: "Esmaltes de alta temperatura, óxidos e corantes", area: "pecas", cidade: "Envia por transportadora (5 a 7 dias)", whatsapp: "(31) 9 0000-2202", contato: "Gustavo", site: "https://minascores.exemplo.com.br/loja", login: "email da casa", prazo: "Pix ou cartão em até 3x", obs: "Tabela nova todo mês de março." }],
    ["torrefacao", { nome: "Torrefação Serra dos Pireneus", vende: "Café especial em grão, torra média e clara", area: "cafeteria", cidade: "Entrega em mãos às terças", whatsapp: "(62) 9 0000-3303", contato: "Seu Antônio", site: null, login: null, prazo: "Pix na entrega", obs: "Pedir até segunda à noite." }],
    ["laticinio", { nome: "Laticínio Vale das Almas", vende: "Leite, queijo meia-cura, polvilho e manteiga", area: "cafeteria", cidade: "Entrega diária até 9h", whatsapp: "(62) 9 0000-4404", contato: "Dona Cida", site: null, login: null, prazo: "Acerto quinzenal", obs: null }],
    ["embalagens", { nome: "Embalagens Goiânia Papel", vende: "Papel de seda, caixas, sacolas e papelaria", area: "loja", cidade: "Retirada em Anápolis ou frete", whatsapp: "(62) 9 0000-5505", contato: "Marcos", site: "https://goianiapapel.exemplo.com.br", login: "cnpj da casa", prazo: "Boleto 21 dias", obs: null }],
    ["ferramentas", { nome: "Ferramentas do Ceramista", vende: "Ferramentas, pincéis, cones e placas de forno", area: "pecas", cidade: "Correios", whatsapp: "(11) 9 0000-6606", contato: null, site: "https://ferramentasdoceramista.exemplo.com.br", login: "email do ateliê", prazo: "Cartão ou pix", obs: "Cupom de frete para pedidos acima de R$ 300." }],
    ["manutencao", { nome: "Elétrica Pirenópolis — fornos", vende: "Manutenção de forno elétrico, resistências e termopares", area: "geral", cidade: "Atende na cidade", whatsapp: "(62) 9 0000-7707", contato: "Júnior", site: null, login: null, prazo: "Pix depois do serviço", obs: "Troca de resistência leva um dia." }],
  ];
  for (const [chave, dados] of lista) {
    const id = await idDe(
      `insert into fornecedores
         (nome, vende, area, cidade_entrega, whatsapp, pessoa_contato, site, login, pagamento_prazo,
          observacoes, criado_por, atualizado_por)
       values ($1, $2, $3::area_financeira, $4, $5, $6, $7, $8, $9, $10, $11, $11) returning id`,
      [dados.nome, dados.vende, dados.area, dados.cidade, dados.whatsapp, dados.contato, dados.site, dados.login, dados.prazo, dados.obs, usuarioId],
    );
    fornecedores.set(chave, { id, nome: dados.nome });
  }
}

const LOGINS_DEMO: [string, string | null, string | null][] = [
  ["Nota fiscal de serviço (prefeitura)", "https://nfse.exemplo.gov.br", "cnpj da casa"],
  ["Banco — conta da empresa", "https://banco.exemplo.com.br/empresas", "agência e conta"],
  ["Maquininha de cartão", "https://portal.maquininha.exemplo.com.br", "email da casa"],
  ["Contabilidade online", "https://contabil.exemplo.com.br", "email do Theo"],
  ["Domínio e e-mail", "https://registro.exemplo.br", "cpf do titular"],
];

// ---------------------------------------------------------------------------------------------
// Quick 261215-0og — indicações do site (seis inventadas, duas com foto, cliques de 40 dias)
// ---------------------------------------------------------------------------------------------

type IndicacaoDemo = {
  titulo: string;
  nota: string;
  url: string;
  tipo: string;
  afiliado: boolean;
  fixada: boolean;
  cupom: string | null;
  mostrarNoSite: boolean;
  // Cor da foto sintética, ou null (sem foto: o site mostra a inicial).
  corDaFoto: string | null;
};

const INDICACOES_DEMO: IndicacaoDemo[] = [
  { titulo: "Papel aquarela 300 g, bloco A5", nota: "O papel das oficinas: aguenta bastante água sem ondular.", url: "https://www.mercadolivre.com.br/exemplo-demo-papel", tipo: "Aquarela", afiliado: true, fixada: true, cupom: null, mostrarNoSite: true, corDaFoto: "#3f7f78" },
  { titulo: "Estojo de aquarela 12 cores", nota: "Bom para começar: cores firmes e pastilhas grandes.", url: "https://shopee.com.br/exemplo-demo-estojo", tipo: "Aquarela", afiliado: true, fixada: false, cupom: "DEMO10", mostrarNoSite: true, corDaFoto: null },
  { titulo: "Kit de pincéis redondos", nota: "Os três tamanhos que mais usamos na mesa.", url: "https://www.amazon.com.br/exemplo-demo-pinceis", tipo: "Aquarela", afiliado: true, fixada: false, cupom: null, mostrarNoSite: true, corDaFoto: null },
  { titulo: "Esmaltes de alta temperatura", nota: "Os esmaltes das peças da casa, testados na nossa argila.", url: "https://esmaltes.exemplo-demo.example", tipo: "Cerâmica", afiliado: false, fixada: true, cupom: "ATELIEDEMO", mostrarNoSite: true, corDaFoto: "#c9472f" },
  { titulo: "Peças em biscoito para pintar", nota: "Fornecedora das peças que pintamos nas oficinas.", url: "https://pecas.exemplo-demo.example", tipo: "Fornecedores", afiliado: false, fixada: false, cupom: null, mostrarNoSite: true, corDaFoto: null },
  { titulo: "Moedor manual de café", nota: "Para quem quer começar a moer em casa.", url: "https://www.magazineluiza.com.br/exemplo-demo-moedor", tipo: "Café", afiliado: true, fixada: false, cupom: null, mostrarNoSite: false, corDaFoto: null },
];

// Um nome uuid.jpg determinístico (o mesmo a cada semeadura) para as fotos das indicações.
function arquivoDaIndicacao(indice: number): string {
  const h = createHash("sha256").update(`amuleto-demo-indicacoes:${indice}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}.jpg`;
}

// Uma foto quadrada: fundo de papel, uma mancha na cor da indicação e um traço — só para parecer uma foto.
async function imagemDaIndicacao(cor: string): Promise<Buffer> {
  const lado = LADO_DA_FOTO_DA_INDICACAO;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}">
  <rect width="100%" height="100%" fill="#efe6d8"/>
  <circle cx="${lado * 0.45}" cy="${lado * 0.5}" r="${lado * 0.3}" fill="${cor}" opacity="0.85"/>
  <rect x="${lado * 0.62}" y="${lado * 0.2}" width="${lado * 0.08}" height="${lado * 0.62}" rx="${lado * 0.03}" fill="#5e4634" transform="rotate(18 ${lado * 0.66} ${lado * 0.5})"/>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer();
}

const fotosDasIndicacoesParaGravar: { arquivo: string; buffer: Buffer }[] = [];

// Apaga as indicações da demonstração (pelo link — o cascade leva os cliques) e insere as seis de novo, na ordem
// 0..5, com cliques determinísticos nos últimos 40 dias para as visíveis. Devolve os arquivos de foto que as
// antigas tinham (os que não voltarem saem do disco depois do commit).
async function criarIndicacoesDemo(): Promise<string[]> {
  const antigas = await linhas<{ foto_caminho: string | null }>(
    "delete from indicacoes where url like '%exemplo-demo%' returning foto_caminho",
  );
  for (const [indice, indicacao] of INDICACOES_DEMO.entries()) {
    let fotoCaminho: string | null = null;
    if (indicacao.corDaFoto) {
      fotoCaminho = arquivoDaIndicacao(indice);
      fotosDasIndicacoesParaGravar.push({ arquivo: fotoCaminho, buffer: await imagemDaIndicacao(indicacao.corDaFoto) });
    }
    const { id } = await uma<{ id: string }>(
      `insert into indicacoes (titulo, nota, url, tipo, cupom, foto_caminho, afiliado, fixada, mostrar_no_site, ordem)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
      [indicacao.titulo, indicacao.nota, indicacao.url, indicacao.tipo, indicacao.cupom, fotoCaminho, indicacao.afiliado, indicacao.fixada, indicacao.mostrarNoSite, indice],
    );
    if (!indicacao.mostrarNoSite) continue;
    for (let diasAtras = 0; diasAtras < 40; diasAtras += 1) {
      const total = (indice * 7 + diasAtras * 3) % 5;
      if (total === 0) continue;
      await cliente.query(
        "insert into indicacao_cliques (indicacao_id, dia, total) values ($1, hoje_brasilia() - $2::integer, $3)",
        [id, diasAtras, total],
      );
    }
  }
  return antigas.map((linha) => linha.foto_caminho).filter((arquivo): arquivo is string => arquivo !== null);
}

// Depois do commit: grava as fotos das indicações e apaga as antigas que não voltaram (molde de
// `gravarFotosDoPortfolioNoDisco`).
function gravarFotosDasIndicacoesNoDisco(arquivosAntigos: readonly string[]): void {
  mkdirSync(diretorioDeFotosDasIndicacoes(), { recursive: true });
  for (const foto of fotosDasIndicacoesParaGravar) {
    writeFileSync(caminhoDaFotoDaIndicacao(foto.arquivo), foto.buffer);
  }
  const novos = new Set(fotosDasIndicacoesParaGravar.map((foto) => foto.arquivo));
  for (const arquivo of arquivosAntigos) {
    if (novos.has(arquivo)) continue;
    try {
      unlinkSync(caminhoDaFotoDaIndicacao(arquivo));
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    }
  }
  console.log(`Fotos das indicações: ${fotosDasIndicacoesParaGravar.length} gravadas em ${diretorioDeFotosDasIndicacoes()}.`);
}

async function criarLogins(): Promise<void> {
  await cliente.query("delete from logins_avulsos where nome = any($1::text[])", [
    LOGINS_DEMO.map(([nome]) => nome),
  ]);
  for (const [nome, site, login] of LOGINS_DEMO) {
    await cliente.query(
      `insert into logins_avulsos (nome, site, login, criado_por, atualizado_por)
       values ($1, $2, $3, $4, $4)`,
      [nome, site, login, usuarioId],
    );
  }
}

// ---------------------------------------------------------------------------------------------
// 3. Estoque de partida (antes da janela de três meses)
// ---------------------------------------------------------------------------------------------

function estoqueDePartida(): void {
  agendar(dia(-95), "09:00", async () => {
    const prontas: [ChavePeca, number][] = [
      ["caneca", 14], ["xicara", 6], ["prato_raso", 8], ["prato_sobremesa", 8], ["cumbuca", 10],
      ["vaso", 4], ["bowl", 3], ["copo", 12], ["incensario", 20], ["biscoito", 25], ["acucareiro", 3],
    ];
    for (const [chave, quantidade] of prontas) {
      await movimentar({
        chave: `peca:${chave}`,
        origem: "manual",
        tipo: "entrada",
        motivo: "peca_pronta",
        movimento: { tipo: "entrada_com_preco", milesimos: quantidade * 1000, pagoCentavos: peca(chave).custoCentavos * quantidade },
        valorInformadoCentavos: peca(chave).custoCentavos * quantidade,
        nota: "Peças feitas antes do sistema",
        quando: momento(dia(-95), "09:00"),
      });
    }
  });
  agendar(dia(-93), "09:00", () => comprar(dia(-93), "09:00", "ceramica", [{ chave: "mat:argila", pacotes: 2 }, { chave: "mat:argila_lo", pacotes: 1 }, { chave: "mat:argila_be", pacotes: 1 }]));
  agendar(dia(-93), "09:30", () =>
    comprar(dia(-93), "09:30", "esmaltes", [
      ...ESMALTES_DA_CASA.map(([codigo]) => ({ chave: `mat:esm_${codigo.toLowerCase()}`, pacotes: 1 })),
      { chave: "mat:oxido", pacotes: 1 },
    ]),
  );
  agendar(dia(-92), "09:00", () =>
    comprar(dia(-92), "09:00", "ferramentas", [
      { chave: "mat:cone", pacotes: 1 }, { chave: "mat:pincel_aula", pacotes: 1 },
      { chave: "mat:papel_aquarela", pacotes: 1 }, { chave: "mat:aquarela", pacotes: 1 }, { chave: "mat:avental_aula", pacotes: 1 },
      { chave: "loja:avental", pacotes: 1 }, { chave: "loja:kit_pinceis", pacotes: 1 },
    ]),
  );
  agendar(dia(-92), "10:00", () => comprar(dia(-92), "10:00", "embalagens", [{ chave: "mat:embalagem", pacotes: 1 }, { chave: "loja:caderno", pacotes: 1 }]));
  agendar(dia(-92), "11:00", () => comprar(dia(-92), "11:00", "torrefacao", [{ chave: "mat:cafe_grao", pacotes: 1 }]));
  agendar(dia(-92), "11:30", () =>
    comprar(dia(-92), "11:30", "laticinio", [{ chave: "mat:leite", pacotes: 1 }, { chave: "mat:polvilho", pacotes: 1 }, { chave: "mat:queijo", pacotes: 1 }]),
  );
}

// ---------------------------------------------------------------------------------------------
// 4. PRODUÇÃO — ordens, etapas, peças, material e o que foi para o estoque
// ---------------------------------------------------------------------------------------------

// A cor da linha de peça é o nome do esmalte da casa (quick 261211-0fm); o item sai pelo nome.
const ESMALTE_DA_COR: Record<string, string> = Object.fromEntries(
  ESMALTES_DA_CASA.map(([codigo, nome]) => [nome, `mat:esm_${codigo.toLowerCase()}`]),
);

// Uma linha do plano da peça (quick 261211-0zn): [quantidade, argila, esmalte, pintada?]. A quantidade
// da PRIMEIRA linha é ignorada — ela fica com o resto (pedido + a mais − as outras), como na tela.
type CodigoArgila = "MA" | "LO" | "BE";
type LinhaDemo = [number, CodigoArgila | null, string | null, boolean?];

type PecaDaOrdem = {
  peca: ChavePeca;
  quantidade: number;
  aMais?: number;
  cor?: string;
  personalizacao?: string;
  perdidas?: number;
  precoCentavos?: number;
  plano?: LinhaDemo[];
};

const ARGILA_DO_CODIGO: Record<CodigoArgila, string> = { MA: "mat:argila", LO: "mat:argila_lo", BE: "mat:argila_be" };
function chaveDoEsmalte(codigo: string): string {
  return `mat:esm_${codigo.toLowerCase()}`;
}

// As linhas do plano com a primeira já com o resto e as chaves dos itens.
function linhasDoPlano(linha: PecaDaOrdem): { quantidade: number; argila: string | null; esmalte: string | null; pintada: boolean }[] {
  if (!linha.plano || linha.plano.length === 0) {
    return [];
  }
  const feitas = linha.quantidade + (linha.aMais ?? 0);
  const outras = linha.plano.slice(1).reduce((soma, [q]) => soma + q, 0);
  if (feitas - outras < 1) {
    throw new Error(`Plano da demo inválido em ${linha.peca}: as outras linhas somam ${outras} de ${feitas}.`);
  }
  return linha.plano.map(([q, argila, esmalte, pintada], indice) => ({
    quantidade: indice === 0 ? feitas - outras : q,
    argila: argila ? ARGILA_DO_CODIGO[argila] : null,
    esmalte: esmalte ? chaveDoEsmalte(esmalte) : null,
    pintada: pintada === true,
  }));
}

type OrdemDemo = {
  nome: string;
  tipo: TipoOrdem;
  caminho?: CaminhoOrdem;
  status: StatusOrdem;
  // Ativa/cancelada liberada: o dia do início (deslocamento). Concluída: calculado de `concluida`.
  inicio?: number;
  feitas?: number;
  atraso?: number;
  passaram?: number;
  concluida?: number;
  cancelada?: number;
  cliente?: string;
  entrega?: number;
  pecas: PecaDaOrdem[];
  // A ordem veio de um orçamento aprovado: data do orçamento, aprovação e plano de pagamento.
  orcamento?: { data: number; aprovado: number; plano: "sinal" | "avista" | "3x"; frete?: number; observacoes?: string };
  // Quick 261211-0zn: baixas de esmalte da esmaltação EM ANDAMENTO — [código, fração do previsto do item].
  baixasDeEsmalte?: [string, number][];
  // Baixas de "outro material" (reagente por cima) — [chave do item, gramas].
  baixasDeOutro?: [string, number][];
  // Quick 261211-1tx: fotos das peças prontas, por linha do plano — vão para a ficha da combinação.
  fotos?: FotoDemo[];
};

// Uma foto de uma linha do plano: a peça (posição) e a linha (posição) da ordem, quantos dias antes da
// conclusão, a hora, a observação e a variante da imagem sintética.
type FotoDemo = { peca: number; linha: number; diasAntes: number; hora: string; observacao?: string; variante: number };

const ORDENS: OrdemDemo[] = [
  // --- Aguardando o sinal (orçamento aprovado, cliente ainda não pagou) ---
  { nome: "Jogo de jantar — Pousada Flor do Ipê", tipo: "encomenda", status: "aguardando_sinal", cliente: "Pousada Flor do Ipê", entrega: 45,
    orcamento: { data: -10, aprovado: -7, plano: "sinal", frete: 8000, observacoes: "Entrega na pousada, Rua do Bonfim. Embalar cada prato em papel de seda." },
    pecas: [{ peca: "prato_raso", quantidade: 24, aMais: 3, cor: "Pitanga" }, { peca: "prato_sobremesa", quantidade: 24, aMais: 3, cor: "Pitanga" }, { peca: "cumbuca", quantidade: 24, aMais: 2, cor: "Linho" }] },
  { nome: "Canecas do casamento — Lúcia e Rafael", tipo: "encomenda", status: "aguardando_sinal", cliente: "Lúcia Andrade", entrega: 50,
    orcamento: { data: -6, aprovado: -4, plano: "sinal" },
    pecas: [{ peca: "caneca", quantidade: 60, aMais: 6, cor: "Verde menta", personalizacao: "Iniciais L & R e a data no fundo" }] },
  { nome: "Xícaras — Café da Cavalhada", tipo: "encomenda", status: "aguardando_sinal", cliente: "Café da Cavalhada", entrega: 40,
    orcamento: { data: -3, aprovado: -1, plano: "avista" },
    pecas: [{ peca: "xicara", quantidade: 30, aMais: 3, cor: "Uva", personalizacao: "Logo do café carimbado no pires" }] },

  // --- Encomendas em andamento ---
  { nome: "Pratos do Restaurante Pireneus", tipo: "encomenda", status: "ativa", inicio: -34, feitas: 4, atraso: 2, cliente: "Restaurante Pireneus", entrega: -2,
    orcamento: { data: -40, aprovado: -35, plano: "sinal" },
    pecas: [
      { peca: "prato_raso", quantidade: 40, aMais: 4, cor: "Transparente", plano: [[0, "MA", "T00"], [14, "LO", "T00"]] },
      { peca: "prato_sobremesa", quantidade: 20, aMais: 2, cor: "Transparente", plano: [[0, "MA", "T00"], [6, "BE", "T00", true]] },
    ] },
  { nome: "Vasos da recepção — Hotel Casa Grande", tipo: "encomenda", status: "ativa", inicio: -22, feitas: 2, cliente: "Hotel Casa Grande", entrega: 12,
    orcamento: { data: -27, aprovado: -23, plano: "sinal", frete: 5000 },
    pecas: [{ peca: "vaso", quantidade: 6, aMais: 1, cor: "Maiólica" }] },
  { nome: "Bowls para o Empório Goiano", tipo: "encomenda", status: "ativa", inicio: -8, feitas: 1, cliente: "Empório Goiano", entrega: 26,
    pecas: [{ peca: "bowl", quantidade: 15, aMais: 2, cor: "Palha" }] },
  { nome: "Moringas de presente — Dra. Helena", tipo: "encomenda", status: "ativa", inicio: -28, feitas: 3, atraso: 1, cliente: "Helena Vasconcelos", entrega: 3,
    orcamento: { data: -33, aprovado: -29, plano: "avista" },
    pecas: [{ peca: "moringa", quantidade: 4, aMais: 1, cor: "Verde lago", personalizacao: "Nome de cada filha no copo" }] },
  { nome: "Kit café da manhã — Ana Beatriz", tipo: "encomenda", status: "ativa", inicio: -3, feitas: 0, cliente: "Ana Beatriz Moura", entrega: 30,
    pecas: [
      { peca: "caneca", quantidade: 2, cor: "Verde menta", plano: [[0, "MA", "B06"]] },
      { peca: "prato_sobremesa", quantidade: 2, cor: "Verde menta", plano: [[0, "LO", "B06"]] },
      { peca: "acucareiro", quantidade: 1, cor: "Verde menta" },
    ] },
  { nome: "Travessas — Buffet Sabor do Cerrado", tipo: "encomenda", status: "ativa", inicio: -40, feitas: 5, atraso: 3, cliente: "Buffet Sabor do Cerrado", entrega: -5,
    orcamento: { data: -48, aprovado: -42, plano: "3x", frete: 6000 },
    pecas: [{ peca: "travessa", quantidade: 8, aMais: 1, cor: "Linho" }] },
  { nome: "Incensários — Loja Alma Zen", tipo: "encomenda", caminho: "biscoito", status: "ativa", inicio: -23, feitas: 3, cliente: "Loja Alma Zen", entrega: 4,
    pecas: [{ peca: "incensario", quantidade: 50, aMais: 5 }] },
  { nome: "Copos do Bar do Largo", tipo: "encomenda", status: "ativa", inicio: -15, feitas: 1, passaram: 20, cliente: "Bar do Largo da Matriz", entrega: 20,
    pecas: [{ peca: "copo", quantidade: 36, aMais: 4, cor: "Camurça", personalizacao: "Carimbo do bar na lateral", plano: [[0, "LO", "A08"], [10, "MA", "A08"]] }] },
  { nome: "Cumbucas de açaí — Point da Matriz", tipo: "encomenda", status: "ativa", inicio: -45, feitas: 2, atraso: 4, cliente: "Point da Matriz", entrega: -10,
    pecas: [{ peca: "cumbuca", quantidade: 20, aMais: 2, cor: "Maiólica" }] },

  // --- Produção da casa em andamento ---
  { nome: "Fornada de canecas Cerrado — dezembro", tipo: "casa", status: "ativa", inicio: -6, feitas: 1,
    pecas: [{ peca: "caneca", quantidade: 40, aMais: 4, cor: "Verde menta", plano: [[0, "MA", "B06"], [10, "MA", "B07"], [8, "BE", "T00", true]] }] },
  { nome: "Pratos de sobremesa para a loja", tipo: "casa", status: "ativa", inicio: -23, feitas: 2, pecas: [{ peca: "prato_sobremesa", quantidade: 24, aMais: 2, cor: "Palha" }] },
  { nome: "Xícaras com pires — estoque de verão", tipo: "casa", status: "ativa", inicio: -24, feitas: 3, passaram: 12, pecas: [{ peca: "xicara", quantidade: 30, aMais: 3, cor: "Linho" }] },
  { nome: "Vasos Pireneus — coleção de Natal", tipo: "casa", status: "ativa", inicio: -30, feitas: 4, pecas: [{ peca: "vaso", quantidade: 10, aMais: 1, cor: "Maiólica" }, { peca: "vaso", quantidade: 6, cor: "Camurça" }] },
  { nome: "Incensários Folha — fornada de biscoito", tipo: "casa", caminho: "biscoito", status: "ativa", inicio: -2, feitas: 0, pecas: [{ peca: "incensario", quantidade: 60, aMais: 6 }] },
  { nome: "Copos para o café da casa", tipo: "casa", status: "ativa", inicio: -50, feitas: 2, atraso: 5, pecas: [{ peca: "copo", quantidade: 24, aMais: 2, cor: "Pitanga" }] },
  { nome: "Açucareiros com tampa", tipo: "casa", status: "ativa", inicio: -27, feitas: 4, pecas: [{ peca: "acucareiro", quantidade: 12, aMais: 2, cor: "Verde menta" }] },
  { nome: "Peças para pintar — oficinas de dezembro", tipo: "casa", caminho: "biscoito", status: "ativa", inicio: -22, feitas: 3, pecas: [{ peca: "biscoito", quantidade: 30, aMais: 3 }] },
  // Quick 261211-0fm: peças compradas já em biscoito (o lote de 73 do Theo) — só esmaltação, queima de
  // esmalte e entrega. Uma recém-começada, na esmaltação; uma encomenda já na queima de esmalte.
  // Quick 261211-0zn: o lote refeito como o do Theo (pratos, pires, tigelas, xícaras, copos) e planejado
  // em MA/LO/BE com os 9 esmaltes, algumas linhas pintadas; baixas de alguns esmaltes e de reagente.
  { nome: "Biscoito comprado — 73 peças para esmaltar", tipo: "casa", caminho: "comeca_no_biscoito", status: "ativa", inicio: -2, feitas: 0, passaram: 20,
    pecas: [
      { peca: "prato_raso", quantidade: 20, cor: "Verde lago", plano: [[0, "MA", "B07"], [6, "LO", "A25"], [4, "BE", "T00", true]] },
      { peca: "prato_sobremesa", quantidade: 15, cor: "Pitanga", plano: [[0, "MA", "B13"], [5, "LO", "B32"], [3, "BE", "B75"]] },
      { peca: "cumbuca", quantidade: 14, cor: "Uva", plano: [[0, "LO", "B30"], [5, "MA", "B06"], [4, "BE", "A08"]] },
      { peca: "xicara", quantidade: 12, cor: "Verde lago", plano: [[0, "BE", "B07"], [4, "BE", "T00", true], [3, "MA", "A25"]] },
      { peca: "copo", quantidade: 12, cor: "Maiólica", plano: [[0, "MA", "B75"], [4, "LO", "B13"], [3, "LO", "T00", true]] },
    ],
    baixasDeEsmalte: [["B07", 0.6], ["A25", 1], ["T00", 1.25], ["B13", 0.4]],
    baixasDeOutro: [["mat:esm_r40", 150], ["mat:esm_r25", 80]] },
  { nome: "Pratos em biscoito — Pousada Vila do Sol", tipo: "encomenda", caminho: "comeca_no_biscoito", status: "ativa", inicio: -6, feitas: 1, cliente: "Pousada Vila do Sol", entrega: 6,
    pecas: [{ peca: "prato_raso", quantidade: 12, aMais: 1, cor: "Pitanga", plano: [[0, null, "B13"], [3, null, "T00", true]] }] },
  { nome: "Travessas e bowls — vitrine de verão", tipo: "casa", status: "ativa", inicio: -12, feitas: 1, passaram: 5, pecas: [{ peca: "travessa", quantidade: 4, cor: "Palha" }, { peca: "bowl", quantidade: 6, aMais: 1, cor: "Verde lago" }] },

  // --- Concluídas ---
  // Quick 261211-1tx: as concluídas com plano ganharam fotos das peças prontas (fichas das combinações).
  { nome: "Canecas Cerrado — novembro", tipo: "casa", status: "concluida", concluida: -12, atraso: 2,
    pecas: [{ peca: "caneca", quantidade: 36, aMais: 4, perdidas: 3, cor: "Verde lago", plano: [[0, "MA", "B07"], [12, "LO", "B07"], [10, "MA", "B13"]] }],
    fotos: [
      { peca: 0, linha: 0, diasAntes: 2, hora: "16:10", observacao: "Duas demãos por imersão. Saiu escuro no fundo e claro nas bordas.", variante: 0 },
      { peca: 0, linha: 0, diasAntes: 2, hora: "16:12", observacao: "Com Laguna R40 pincelado na borda: ficou azulado.", variante: 1 },
      { peca: 0, linha: 1, diasAntes: 2, hora: "16:15", observacao: "Na Londres o verde fica mais fechado.", variante: 0 },
      { peca: 0, linha: 2, diasAntes: 2, hora: "16:20", observacao: "Duas demãos; uma bolha numa caneca.", variante: 0 },
    ] },
  { nome: "Pratos rasos — reposição da loja", tipo: "casa", status: "concluida", concluida: -30,
    pecas: [{ peca: "prato_raso", quantidade: 20, aMais: 2, perdidas: 1, cor: "Transparente", plano: [[0, "BE", "T00"], [8, "MA", "A25"]] }],
    fotos: [
      { peca: 0, linha: 0, diasAntes: 1, hora: "15:00", observacao: "Transparente fino, a argila aparece toda.", variante: 0 },
      { peca: 0, linha: 1, diasAntes: 1, hora: "15:05", variante: 0 },
    ] },
  { nome: "Bowls grandes — feira de Pirenópolis", tipo: "casa", status: "concluida", concluida: -55, atraso: 3, pecas: [{ peca: "bowl", quantidade: 12, perdidas: 2, cor: "Palha" }, { peca: "cumbuca", quantidade: 16, aMais: 2, perdidas: 1, cor: "Maiólica" }] },
  { nome: "Canecas — Café da Cavalhada (1º pedido)", tipo: "encomenda", status: "concluida", concluida: -20, atraso: 3, cliente: "Café da Cavalhada", entrega: -18,
    orcamento: { data: -62, aprovado: -57, plano: "sinal" },
    pecas: [{ peca: "caneca", quantidade: 24, aMais: 2, perdidas: 1, cor: "Uva", personalizacao: "Logo do café", plano: [[0, "LO", "B30"]] }],
    fotos: [{ peca: 0, linha: 0, diasAntes: 3, hora: "17:00", observacao: "Três demãos. O uva escorreu um pouco perto do pé.", variante: 0 }] },
  { nome: "Jogo de mesa — Família Siqueira", tipo: "encomenda", status: "concluida", concluida: -8, atraso: 2, cliente: "Marta Siqueira", entrega: -6,
    orcamento: { data: -50, aprovado: -45, plano: "avista" },
    pecas: [
      { peca: "prato_raso", quantidade: 6, aMais: 1, perdidas: 0, cor: "Verde lago", plano: [[0, "MA", "B07"]] },
      { peca: "cumbuca", quantidade: 6, perdidas: 1, cor: "Verde lago", plano: [[0, "LO", "B07"]] },
    ],
    fotos: [
      { peca: 0, linha: 0, diasAntes: 2, hora: "10:30", observacao: "O mais bonito até agora: verde uniforme.", variante: 2 },
      { peca: 1, linha: 0, diasAntes: 2, hora: "10:35", variante: 1 },
    ] },
  { nome: "Peças para pintar — oficinas de outubro", tipo: "casa", caminho: "biscoito", status: "concluida", concluida: -60, atraso: 1, pecas: [{ peca: "biscoito", quantidade: 40, perdidas: 2 }] },
  { nome: "Xícaras — reposição de outubro", tipo: "casa", status: "concluida", concluida: -40, atraso: 1,
    pecas: [{ peca: "xicara", quantidade: 18, aMais: 2, perdidas: 2, cor: "Linho", plano: [[0, "MA", "A25"]] }],
    fotos: [{ peca: 0, linha: 0, diasAntes: 1, hora: "09:40", observacao: "Acetinado, toque de pedra.", variante: 1 }] },

  // --- Canceladas ---
  { nome: "Luminárias — Arquiteta Paula", tipo: "encomenda", status: "cancelada", cancelada: -15, cliente: "Paula Rezende Arquitetura", entrega: 20,
    pecas: [{ peca: "vaso", quantidade: 5, cor: "Linho", personalizacao: "Furo lateral para o fio" }] },
  { nome: "Teste de esmalte ferrugem", tipo: "casa", status: "cancelada", inicio: -35, feitas: 2, cancelada: -12, pecas: [{ peca: "cumbuca", quantidade: 8, cor: "Camurça" }] },
];

// As datas reais em que as etapas foram marcadas: a soma dos previstos a partir do início, com o
// atraso espalhado pelas etapas — nunca depois de hoje e nunca decrescendo.
function datasDasFeitas(inicio: string, caminho: CaminhoOrdem, feitas: number, atraso: number): { etapa: EtapaProducao; feitaEm: string }[] {
  const etapas = etapasIniciais(caminho);
  const resultado: { etapa: EtapaProducao; feitaEm: string }[] = [];
  let corrente = inicio;
  for (let indice = 0; indice < feitas; indice += 1) {
    const extra = Math.round((atraso * (indice + 1)) / feitas) - Math.round((atraso * indice) / feitas);
    corrente = minimo(somarDias(corrente, etapas[indice].diasPrevistos + extra), HOJE);
    resultado.push({ etapa: etapas[indice].etapa, feitaEm: corrente });
  }
  return resultado;
}

function totalPrevisto(caminho: CaminhoOrdem): number {
  return etapasIniciais(caminho).reduce((soma, etapa) => soma + etapa.diasPrevistos, 0);
}

let contadorOrcamento = { ano: 0, ultimo: 0 };
async function proximoSequencial(ano: number): Promise<number> {
  const linha = await uma<{ ultimo_numero: number }>(
    `insert into contadores_orcamento (ano, ultimo_numero) values ($1, 1)
     on conflict (ano) do update set ultimo_numero = contadores_orcamento.ultimo_numero + 1
     returning ultimo_numero`,
    [ano],
  );
  contadorOrcamento = { ano, ultimo: linha.ultimo_numero };
  return linha.ultimo_numero;
}

function snapshotDe(linhasDoOrcamento: { nome: string; preco: number; horas: number }[], congeladoEm: string): string {
  return JSON.stringify({
    linhas: linhasDoOrcamento.map((linha) => ({
      nome: linha.nome,
      custoCentavos: Math.round(linha.preco * 0.38),
      minimoCentavos: Math.round(linha.preco * 0.8),
      zeroCentavos: Math.round(linha.preco * 0.55),
      horasMilesimos: Math.round(linha.horas * 1000),
      quantasCabem: { biscoito: 30, esmalte: 22 },
    })),
    impostoETaxaPontosBase: 949,
    parametrosEstimados: 0,
    congeladoEm,
  });
}

async function criarOrcamento(dados: {
  status: "rascunho" | "enviado" | "aprovado" | "recusado";
  cliente: string;
  titulo: string;
  data: string;
  entrega: string;
  plano: "sinal" | "avista" | "3x";
  frete?: number;
  observacoes?: string;
  linhas: { fichaId: string; nome: string; quantidade: number; preco: number; horas: number; cor?: string; personalizacao?: string }[];
  documentoId?: string | null;
  ordemId?: string | null;
}): Promise<string> {
  const ano = Number(dados.data.slice(0, 4));
  const sequencial = await proximoSequencial(ano);
  const congelado = dados.status === "rascunho" ? null : momento(dados.data, "17:00");
  const id = await idDe(
    `insert into orcamentos
       (ano, sequencial, status, cliente_nome, titulo, data, entrega_prevista, plano, frete_centavos,
        observacoes, congelado_em, snapshot, documento_id, encomenda_id, criado_por, criado_em, atualizado_em)
     values ($1, $2, $3::status_orcamento, $4, $5, $6, $7, $8::plano_pagamento_orcamento, $9, $10, $11,
             $12::jsonb, $13, $14, $15, $16, $16) returning id`,
    [
      ano,
      sequencial,
      dados.status,
      dados.cliente,
      dados.titulo.slice(0, 160),
      dados.data,
      dados.entrega,
      dados.plano,
      dados.frete ?? 0,
      dados.observacoes ?? null,
      congelado,
      congelado ? snapshotDe(dados.linhas, new Date(congelado).toISOString()) : null,
      dados.documentoId ?? null,
      dados.ordemId ?? null,
      usuarioId,
      momento(dados.data, "15:00"),
    ],
  );
  for (const [ordem, linha] of dados.linhas.entries()) {
    await cliente.query(
      `insert into orcamento_linhas (orcamento_id, ficha_id, quantidade, preco_unitario_centavos, cor, personalizacao, ordem)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [id, linha.fichaId, linha.quantidade, linha.preco, linha.cor ?? null, linha.personalizacao ?? null, ordem],
    );
  }
  return id;
}

// As parcelas da venda de uma encomenda pelo plano do orçamento: o sinal (ou a 1ª) vence na
// aprovação e é pago no dia do início; o resto vence na entrega (no 3x, a cada 30 dias).
function parcelasDoPlano(
  plano: "sinal" | "avista" | "3x",
  total: number,
  aprovado: string,
  entrega: string,
  pagamentos: { sinal: string | null; resto: string | null },
): ParcelaDoDocumento[] {
  if (plano === "avista") {
    return [{ vencimento: aprovado, valorCentavos: total, forma: "pix", pagoEm: pagamentos.sinal }];
  }
  if (plano === "sinal") {
    const sinal = Math.round(total / 2);
    return [
      { vencimento: aprovado, valorCentavos: sinal, forma: "pix", pagoEm: pagamentos.sinal, rotulo: "sinal" },
      { vencimento: entrega, valorCentavos: total - sinal, forma: "pix", pagoEm: pagamentos.resto },
    ];
  }
  const terco = Math.floor(total / 3);
  const vencimentos = [aprovado, somarDias(aprovado, 30), somarDias(aprovado, 60)];
  return vencimentos.map((vencimento, indice) => ({
    vencimento,
    valorCentavos: indice === 2 ? total - 2 * terco : terco,
    forma: "cartao" as Forma,
    pagoEm:
      indice === 0
        ? pagamentos.sinal
        : pagamentos.resto ?? (pagamentos.sinal && vencimento <= HOJE ? vencimento : null),
  }));
}

type OrdemCriada = { id: string; nome: string; spec: OrdemDemo; inicio: string | null; feitas: { etapa: EtapaProducao; feitaEm: string }[]; caminho: CaminhoOrdem; fichas: string[] };

async function inserirOrdem(spec: OrdemDemo, inicio: string | null, feitas: { etapa: EtapaProducao; feitaEm: string }[], fichas: string[], criadaEm: string): Promise<string> {
  const caminho = spec.caminho ?? "completo";
  const concluidaEm = spec.status === "concluida" ? feitas[feitas.length - 1].feitaEm : null;
  const canceladaEm = spec.status === "cancelada" && spec.cancelada !== undefined ? momento(dia(spec.cancelada), "16:00") : null;
  const faltou = spec.pecas.some((p) => (p.perdidas ?? 0) > (p.aMais ?? 0));
  const id = await idDe(
    `insert into ordens_producao
       (tipo, caminho, status, nome, cliente_nome, entrega_prometida, inicio, concluida_em, entrega_parcial,
        cancelada_em, cancelada_por, criado_por, criado_em, atualizado_em)
     values ($1::tipo_ordem, $2::caminho_ordem, $3::status_ordem, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $13)
     returning id`,
    [
      spec.tipo,
      caminho,
      spec.status,
      spec.nome,
      spec.tipo === "encomenda" ? (spec.cliente ?? null) : null,
      spec.entrega !== undefined ? dia(spec.entrega) : null,
      inicio,
      concluidaEm,
      spec.status === "concluida" && spec.tipo === "encomenda" && faltou,
      canceladaEm,
      canceladaEm ? usuarioId : null,
      usuarioId,
      criadaEm,
    ],
  );
  const mapaFeitas = new Map(feitas.map((feita) => [feita.etapa, feita.feitaEm]));
  const atual = etapasIniciais(caminho).find((etapa) => !mapaFeitas.has(etapa.etapa));
  for (const etapa of etapasIniciais(caminho)) {
    await cliente.query(
      `insert into ordem_etapas (ordem_id, etapa, posicao, dias_previstos, feita_em, passaram)
       values ($1, $2::etapa_producao, $3, $4, $5, $6)`,
      [
        id,
        etapa.etapa,
        etapa.posicao,
        etapa.diasPrevistos,
        mapaFeitas.get(etapa.etapa) ?? null,
        spec.status === "ativa" && etapa.etapa === atual?.etapa ? (spec.passaram ?? null) : null,
      ],
    );
  }
  for (const [posicao, linha] of spec.pecas.entries()) {
    const feitasDaPeca = linha.quantidade + (linha.aMais ?? 0);
    let conclusao: { perdidas: number; destino: "estoque" | "sem_destino" | null; paraEstoque: number; semDestino: number } | null = null;
    if (spec.status === "concluida") {
      const perdidas = linha.perdidas ?? 0;
      const sobra = spec.tipo === "casa" ? feitasDaPeca - perdidas : Math.max(0, (linha.aMais ?? 0) - perdidas);
      conclusao = { perdidas, destino: sobra > 0 ? "estoque" : null, paraEstoque: sobra, semDestino: 0 };
    }
    const pecaId = await idDe(
      `insert into ordem_pecas
         (ordem_id, posicao, ficha_id, descricao, quantidade, a_mais, cor, personalizacao, perdidas,
          destino_extras, para_estoque, sem_destino)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::destino_extras, $11, $12)
       returning id`,
      [
        id,
        posicao,
        fichas[posicao],
        peca(linha.peca).nome,
        linha.quantidade,
        linha.aMais ?? 0,
        linha.cor ?? null,
        linha.personalizacao ?? null,
        conclusao?.perdidas ?? null,
        conclusao?.destino ?? null,
        conclusao?.paraEstoque ?? null,
        conclusao?.semDestino ?? null,
      ],
    );
    // Quick 261211-0zn: o plano da peça (argila e esmalte por linha; a primeira fica com o resto).
    for (const [posicaoDaLinha, planejada] of linhasDoPlano(linha).entries()) {
      await cliente.query(
        `insert into ordem_peca_linhas (ordem_peca_id, posicao, quantidade, argila_item_id, esmalte_item_id, pintada, criado_em, atualizado_em)
         values ($1, $2, $3, $4, $5, $6, $7, $7)`,
        [
          pecaId,
          posicaoDaLinha,
          planejada.quantidade,
          planejada.argila ? item(planejada.argila).id : null,
          planejada.esmalte ? item(planejada.esmalte).id : null,
          planejada.pintada,
          criadaEm,
        ],
      );
    }
  }
  return id;
}

// O material da ordem sai do estoque pela ordem (destino "encomenda", com a ordem e qual material):
// a argila quando a produção começa/termina, o esmalte quando a esmaltação termina.
function agendarMaterialDaOrdem(criada: OrdemCriada): void {
  const { spec, caminho, feitas, inicio } = criada;
  if (!inicio) {
    return;
  }
  if (spec.pecas.some((linha) => linha.plano)) {
    agendarMaterialDoPlano(criada, inicio);
    return;
  }
  const previsto = materialPrevisto(
    spec.pecas.map((linha) => ({
      quantidade: linha.quantidade,
      aMais: linha.aMais ?? 0,
      ficha: { argilaMiligramas: peca(linha.peca).argilaG * 1000, esmalteMiligramas: peca(linha.peca).esmalteG * 1000 },
    })),
    caminho,
  );
  const usaPorcelana = spec.pecas.some((linha) => linha.peca === "xicara");
  const argila = usaPorcelana ? "mat:argila_be" : "mat:argila";
  const fimDaProducao = feitas.find((feita) => feita.etapa === "producao")?.feitaEm;
  // Em produção ainda: baixou ~60% no dia seguinte ao início. Produção feita: baixou tudo.
  const diaArgila = minimo(somarDias(inicio, 1), HOJE);
  const parteArgila = fimDaProducao ? 1 : 0.6;
  agendar(diaArgila, "08:00", async () => {
    if (spec.status === "cancelada" && spec.cancelada !== undefined && diaArgila > dia(spec.cancelada)) {
      return;
    }
    // "Começa no biscoito" (quick 261211-0fm): a peça chegou queimada — nenhuma argila sai.
    if (previsto.argilaMg <= 0) {
      return;
    }
    await baixar(argila, Math.round((previsto.argilaMg * parteArgila) / 1000), diaArgila, "08:00", "encomenda", {
      encomendaId: criada.id, materialDaOrdem: "argila", nota: criada.nome,
    });
  });
  const fimDaEsmaltacao = feitas.find((feita) => feita.etapa === "esmaltacao")?.feitaEm;
  if (fimDaEsmaltacao && previsto.esmalteMg > 0) {
    // Um esmalte por cor das peças, na proporção das gramas de cada peça.
    for (const linha of spec.pecas) {
      const esmalte = ESMALTE_DA_COR[linha.cor ?? "Transparente"] ?? "mat:esm_t00";
      const mg = peca(linha.peca).esmalteG * 1000 * (linha.quantidade + (linha.aMais ?? 0));
      agendar(fimDaEsmaltacao, "11:00", () =>
        baixar(esmalte, Math.round(mg / 1000), fimDaEsmaltacao, "11:00", "encomenda", {
          encomendaId: criada.id, materialDaOrdem: "esmalte", nota: criada.nome,
        }),
      );
    }
  }
}

// Quick 261211-0zn: a ordem com plano dá baixa POR ITEM — cada argila e cada esmalte das linhas, na
// proporção do previsto daquele item (as chaves dos itens servem de id na conta pura). O que não tem item
// escolhido sai como antes (argila Marfim; esmalte Transparente).
function agendarMaterialDoPlano(criada: OrdemCriada, inicio: string): void {
  const { spec, caminho, feitas } = criada;
  const previsto = previstoComPlano(
    spec.pecas.map((linha) => ({
      quantidade: linha.quantidade,
      aMais: linha.aMais ?? 0,
      ficha: { argilaMiligramas: peca(linha.peca).argilaG * 1000, esmalteMiligramas: peca(linha.peca).esmalteG * 1000 },
      linhas: linhasDoPlano(linha).map((planejada) => ({
        quantidade: planejada.quantidade,
        argilaItemId: planejada.argila,
        esmalteItemId: planejada.esmalte,
      })),
    })),
    caminho,
  );
  const fimDaProducao = feitas.find((feita) => feita.etapa === "producao")?.feitaEm;
  const diaArgila = minimo(somarDias(inicio, 1), HOJE);
  const parteArgila = fimDaProducao ? 1 : 0.6;
  const argilas: [string, number][] = [
    ...previsto.itens.filter((i) => i.material === "argila").map((i): [string, number] => [i.itemId, i.previstoMg]),
    ["mat:argila", previsto.geral.argila],
  ];
  for (const [chave, mg] of argilas) {
    if (mg <= 0) {
      continue;
    }
    agendar(diaArgila, "08:00", () =>
      baixar(chave, Math.round((mg * parteArgila) / 1000), diaArgila, "08:00", "encomenda", {
        encomendaId: criada.id, materialDaOrdem: "argila", nota: criada.nome,
      }),
    );
  }
  const esmaltes: [string, number][] = [
    ...previsto.itens.filter((i) => i.material === "esmalte").map((i): [string, number] => [i.itemId, i.previstoMg]),
    ["mat:esm_t00", previsto.geral.esmalte],
  ];
  const fimDaEsmaltacao = feitas.find((feita) => feita.etapa === "esmaltacao")?.feitaEm;
  if (fimDaEsmaltacao) {
    for (const [chave, mg] of esmaltes) {
      if (mg > 0) {
        agendar(fimDaEsmaltacao, "11:00", () =>
          baixar(chave, Math.round(mg / 1000), fimDaEsmaltacao, "11:00", "encomenda", {
            encomendaId: criada.id, materialDaOrdem: "esmalte", nota: criada.nome,
          }),
        );
      }
    }
  }
  // A esmaltação em andamento: só alguns esmaltes já pesados (fração do previsto de cada um).
  const diaDeHoje = minimo(somarDias(inicio, 1), HOJE);
  for (const [codigo, fracao] of spec.baixasDeEsmalte ?? []) {
    const chave = chaveDoEsmalte(codigo);
    const mg = esmaltes.find(([c]) => c === chave)?.[1] ?? 0;
    if (mg > 0) {
      agendar(diaDeHoje, "14:00", () =>
        baixar(chave, Math.round((mg * fracao) / 1000), diaDeHoje, "14:00", "encomenda", {
          encomendaId: criada.id, materialDaOrdem: "esmalte", nota: criada.nome,
        }),
      );
    }
  }
  for (const [chave, gramas] of spec.baixasDeOutro ?? []) {
    agendar(diaDeHoje, "15:00", () =>
      baixar(chave, gramas, diaDeHoje, "15:00", "encomenda", { encomendaId: criada.id, nota: criada.nome }),
    );
  }
}

async function criarOrdens(): Promise<void> {
  const criadas: OrdemCriada[] = [];
  for (const spec of ORDENS) {
    const caminho = spec.caminho ?? "completo";
    let inicio: string | null = null;
    let feitas: { etapa: EtapaProducao; feitaEm: string }[] = [];
    if (spec.status === "concluida") {
      const concluida = dia(spec.concluida ?? -10);
      inicio = somarDias(concluida, -(totalPrevisto(caminho) + (spec.atraso ?? 0)));
      feitas = datasDasFeitas(inicio, caminho, etapasIniciais(caminho).length, spec.atraso ?? 0);
    } else if (spec.inicio !== undefined) {
      inicio = dia(spec.inicio);
      feitas = datasDasFeitas(inicio, caminho, spec.feitas ?? 0, spec.atraso ?? 0);
    }
    const criadaNoDia = spec.orcamento ? dia(spec.orcamento.aprovado) : (inicio ?? dia((spec.cancelada ?? -1) - 10));
    const criada: OrdemCriada = { id: "", nome: spec.nome, spec, inicio, feitas, caminho, fichas: [] };
    criadas.push(criada);

    agendar(criadaNoDia, "10:00", async () => {
      // Encomenda vinda de orçamento: uma ficha exclusiva por peça (com o preço combinado).
      const fichas: string[] = [];
      for (const linha of spec.pecas) {
        const base = peca(linha.peca);
        if (spec.orcamento) {
          fichas.push(
            await criarFicha({
              nome: `${base.nome} — ${spec.cliente ?? spec.nome}`,
              argilaG: base.argilaG,
              esmalteG: base.esmalteG,
              horas: base.horas + (linha.personalizacao ? 0.2 : 0),
              medidas: base.medidas,
              itemId: null,
              precoPraticadoCentavos: linha.precoCentavos ?? base.precoCentavos + (linha.personalizacao ? 1500 : 0),
            }),
          );
        } else {
          fichas.push(base.fichaId);
        }
      }
      criada.fichas = fichas;
      criada.id = await inserirOrdem(spec, inicio, feitas, fichas, momento(criadaNoDia, "10:00"));

      if (spec.orcamento) {
        const orc = spec.orcamento;
        const aprovado = dia(orc.aprovado);
        const entrega = dia(spec.entrega ?? 30);
        const linhasDoOrc = spec.pecas.map((linha, indice) => {
          const base = peca(linha.peca);
          return {
            fichaId: fichas[indice],
            nome: `${base.nome} — ${spec.cliente ?? spec.nome}`,
            quantidade: linha.quantidade,
            preco: linha.precoCentavos ?? base.precoCentavos + (linha.personalizacao ? 1500 : 0),
            horas: base.horas,
            cor: linha.cor,
            personalizacao: linha.personalizacao,
          };
        });
        const total = linhasDoOrc.reduce((soma, linha) => soma + linha.quantidade * linha.preco, 0) + (orc.frete ?? 0);
        const pagouSinal = spec.status !== "aguardando_sinal" ? inicio : null;
        const pagouResto = spec.status === "concluida" ? feitas[feitas.length - 1].feitaEm : null;
        const venda = await lancarDocumento({
          tipo: "venda",
          data: aprovado,
          hora: "10:05",
          pessoaNome: spec.cliente ?? null,
          linhas: [
            ...linhasDoOrc.map((linha) => ({
              descricao: linha.nome,
              categoria: "Encomendas",
              quantidade: linha.quantidade,
              valorCentavos: linha.quantidade * linha.preco,
            })),
            ...(orc.frete ? [{ descricao: "Frete e entrega", categoria: "Encomendas", valorCentavos: orc.frete }] : []),
          ],
          parcelas: parcelasDoPlano(orc.plano, total, aprovado, entrega, { sinal: pagouSinal, resto: pagouResto }),
        });
        await criarOrcamento({
          status: "aprovado",
          cliente: spec.cliente ?? spec.nome,
          titulo: spec.nome,
          data: dia(orc.data),
          entrega,
          plano: orc.plano,
          frete: orc.frete,
          observacoes: orc.observacoes,
          linhas: linhasDoOrc,
          documentoId: venda.id,
          ordemId: criada.id,
        });
      }
    });

    // Concluída: o que sobrou para o estoque entra pela Produção, no dia da conclusão.
    if (spec.status === "concluida") {
      const concluidaEm = feitas[feitas.length - 1].feitaEm;
      agendar(concluidaEm, "17:30", async () => {
        for (const linha of spec.pecas) {
          const feitasDaPeca = linha.quantidade + (linha.aMais ?? 0);
          const perdidas = linha.perdidas ?? 0;
          const paraEstoque = spec.tipo === "casa" ? feitasDaPeca - perdidas : Math.max(0, (linha.aMais ?? 0) - perdidas);
          if (paraEstoque <= 0) {
            continue;
          }
          const custo = peca(linha.peca).custoCentavos * paraEstoque;
          await movimentar({
            chave: `peca:${linha.peca}`,
            origem: "producao",
            tipo: "entrada",
            movimento: { tipo: "entrada_com_preco", milesimos: paraEstoque * 1000, pagoCentavos: custo },
            valorInformadoCentavos: custo,
            encomendaId: criada.id,
            nota: spec.nome,
            quando: momento(concluidaEm, "17:30"),
          });
        }
      });
    }
  }
  for (const criada of criadas) {
    agendarMaterialDaOrdem(criada);
  }
  agendarFotosDasCombinacoes(criadas);
}

// ---------------------------------------------------------------------------------------------
// Quick 261211-1tx — fichas das combinações e fotos sintéticas
// ---------------------------------------------------------------------------------------------

// A cor da argila crua (o fundo e a borda que o esmalte deixa aparecer) e a de cada esmalte. Só para a
// imagem sintética parecer o que é — nada disso vai para o banco.
const COR_DA_ARGILA: Record<CodigoArgila, string> = { MA: "#efe4cc", LO: "#b8b0a6", BE: "#f6f5f0" };
const COR_DO_ESMALTE: Record<string, string> = {
  B07: "#3f7f78", B06: "#8fcab2", B13: "#c9472f", B30: "#5c3a60", B32: "#d8c38c", B75: "#2f5e8e",
  A25: "#d9cfbc", A08: "#a8825c",
  // Quick 261221-mri: os dois reagentes que ganham foto na aba Esmaltes.
  R25: "#4aa3b5", R10: "#2e8c9a",
};

// Observação geral e capa escolhida de algumas fichas (a capa é a variante da foto, pela ordem de envio).
const OBSERVACOES_DAS_FICHAS: Record<string, string> = {
  MAB07: "Com Laguna R40 por cima fica azulado nas bordas. Duas demãos bastam.",
  LOB30: "Na Londres o uva fica quase preto — bom para peça de presente.",
};
// MAB07: a capa escolhida é a 1ª foto enviada (não a mais recente, que seria o padrão).
const CAPA_ESCOLHIDA: Record<string, number> = { MAB07: 0 };

// Um nome uuid.jpg determinístico (o mesmo a cada semeadura): sha256 de uma chave, no formato v4.
function arquivoDeterministico(chave: string): string {
  const h = createHash("sha256").update(`amuleto-demo-combinacao:${chave}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}.jpg`;
}

// O prato visto de cima: fundo na cor da argila, o prato em degradê do esmalte (centro mais claro, borda mais
// escura), um aro fino da argila onde o esmalte "quebra" e um brilho. A variante muda luz, ângulo e forma.
async function imagemDaCombinacao(argila: CodigoArgila, esmalte: string, variante: number): Promise<{ buffer: Buffer; largura: number; altura: number }> {
  const fundo = COR_DA_ARGILA[argila];
  const cor = esmalte === "T00" ? fundo : (COR_DO_ESMALTE[esmalte] ?? "#888888");
  const largura = 960;
  const altura = 960;
  const luzX = [38, 62, 45][variante % 3];
  const luzY = [35, 40, 60][variante % 3];
  const ry = [330, 300, 340][variante % 3];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}">
  <defs>
    <radialGradient id="esmalte" cx="${luzX}%" cy="${luzY}%" r="70%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.35"/>
      <stop offset="35%" stop-color="${cor}"/>
      <stop offset="100%" stop-color="${cor}" stop-opacity="0.75"/>
    </radialGradient>
    <linearGradient id="mesa" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8a6a4f"/><stop offset="100%" stop-color="#5e4634"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#mesa)"/>
  <ellipse cx="480" cy="${490 + variante * 6}" rx="360" ry="${ry + 10}" fill="#000000" opacity="0.18"/>
  <ellipse cx="480" cy="480" rx="360" ry="${ry + 10}" fill="${fundo}"/>
  <ellipse cx="480" cy="480" rx="345" ry="${ry - 4}" fill="url(#esmalte)"/>
  <ellipse cx="480" cy="480" rx="220" ry="${Math.round((ry - 4) * 0.62)}" fill="none" stroke="#000000" stroke-opacity="0.08" stroke-width="10"/>
  <ellipse cx="${luzX * 9.6}" cy="${luzY * 9.6}" rx="70" ry="28" fill="#ffffff" opacity="0.28" transform="rotate(-25 ${luzX * 9.6} ${luzY * 9.6})"/>
</svg>`;
  const buffer = await sharp(Buffer.from(svg)).jpeg({ quality: 78 }).toBuffer();
  return { buffer, largura, altura };
}

// As fotos que a semeadura gravou no banco e que vão para o disco depois do commit.
const fotosParaGravar: { arquivo: string; buffer: Buffer }[] = [];

function agendarFotosDasCombinacoes(criadas: OrdemCriada[]): void {
  let sequencia = 0;
  for (const criada of criadas) {
    const { spec, feitas } = criada;
    if (!spec.fotos || spec.status !== "concluida") continue;
    const concluidaEm = feitas[feitas.length - 1].feitaEm;
    for (const foto of spec.fotos) {
      const plano = spec.pecas[foto.peca]?.plano?.[foto.linha];
      if (!plano || !plano[1] || !plano[2]) {
        throw new Error(`Foto da demo sem argila e esmalte em ${spec.nome} (peça ${foto.peca}, linha ${foto.linha}).`);
      }
      const argila = plano[1];
      const esmalte = plano[2];
      const data = somarDias(concluidaEm, -foto.diasAntes);
      const ordemDaFoto = sequencia;
      sequencia += 1;
      agendar(data, foto.hora, async () => {
        const linha = await uma<{ id: string; argila: string; esmalte: string; descricao: string }>(
          `select l.id, l.argila_item_id as argila, l.esmalte_item_id as esmalte, p.descricao
             from ordem_peca_linhas l join ordem_pecas p on p.id = l.ordem_peca_id
            where p.ordem_id = $1 and p.posicao = $2 and l.posicao = $3`,
          [criada.id, foto.peca, foto.linha],
        );
        await cliente.query(
          "insert into combinacoes (argila_item_id, esmalte_item_id, criado_em, atualizado_em) values ($1, $2, $3, $3) on conflict (argila_item_id, esmalte_item_id) do nothing",
          [linha.argila, linha.esmalte, momento(data, foto.hora)],
        );
        const fichaId = await idDe("select id from combinacoes where argila_item_id = $1 and esmalte_item_id = $2", [linha.argila, linha.esmalte]);
        const imagem = await imagemDaCombinacao(argila, esmalte, foto.variante);
        const arquivo = arquivoDeterministico(`${ordemDaFoto}:${argila}${esmalte}:${foto.variante}`);
        await cliente.query(
          `insert into combinacao_fotos (combinacao_id, ordem_id, ordem_peca_linha_id, descricao_peca, arquivo, bytes, largura_px, altura_px, observacao, anexado_por, criado_em, atualizado_em)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)`,
          [fichaId, criada.id, linha.id, linha.descricao, arquivo, imagem.buffer.length, imagem.largura, imagem.altura, foto.observacao ?? null, usuarioId, momento(data, foto.hora)],
        );
        fotosParaGravar.push({ arquivo, buffer: imagem.buffer });
      });
    }
  }
}

// Depois da linha do tempo: a observação geral e a capa escolhida de algumas fichas (pelo código).
async function ajustarFichasDaDemo(): Promise<void> {
  const fichas = await linhas<{ id: string; codigo: string }>(
    `select c.id, a.codigo || e.codigo as codigo from combinacoes c
       join itens_catalogo a on a.id = c.argila_item_id join itens_catalogo e on e.id = c.esmalte_item_id`,
  );
  for (const ficha of fichas) {
    const observacoes = OBSERVACOES_DAS_FICHAS[ficha.codigo];
    if (observacoes) {
      await cliente.query("update combinacoes set observacoes = $2 where id = $1", [ficha.id, observacoes]);
    }
    const indiceDaCapa = CAPA_ESCOLHIDA[ficha.codigo];
    if (indiceDaCapa !== undefined) {
      await cliente.query(
        `update combinacoes set capa_foto_id = (
           select id from combinacao_fotos where combinacao_id = $1 order by criado_em, id offset $2 limit 1)
         where id = $1`,
        [ficha.id, indiceDaCapa],
      );
    }
  }
}

// Depois do commit: grava as imagens e apaga as fotos de combinação que existiam antes e não voltaram.
function gravarFotosNoDisco(arquivosAntigos: readonly string[]): void {
  mkdirSync(diretorioDeFotosDeCombinacao(), { recursive: true });
  for (const foto of fotosParaGravar) {
    writeFileSync(caminhoDaFotoDeCombinacao(foto.arquivo), foto.buffer);
  }
  const novos = new Set(fotosParaGravar.map((foto) => foto.arquivo));
  let apagados = 0;
  for (const arquivo of arquivosAntigos) {
    if (novos.has(arquivo)) continue;
    try {
      unlinkSync(caminhoDaFotoDeCombinacao(arquivo));
      apagados += 1;
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    }
  }
  console.log(`Fotos das combinações: ${fotosParaGravar.length} gravadas em ${diretorioDeFotosDeCombinacao()}${apagados > 0 ? `, ${apagados} antigas apagadas` : ""}.`);
}

// ---------------------------------------------------------------------------------------------
// Quick 261221-mri — as fotos sintéticas dos esmaltes (a aba Esmaltes do Estoque)
// ---------------------------------------------------------------------------------------------

// Nove dos catorze: R64, R28, R40, B32 e T00 ficam sem foto, de propósito (o círculo "+ foto (opcional)").
const ESMALTES_COM_FOTO = ["R25", "R10", "B07", "B06", "B13", "B30", "B75", "A08", "A25"] as const;

function arquivoDoEsmalte(codigo: string): string {
  const h = createHash("sha256").update(`amuleto-demo-esmalte:${codigo}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}.jpg`;
}

// A plaquinha de amostra: um disco na cor do esmalte sobre a mesa, com o furo do barbante e o brilho.
async function imagemDoEsmalte(codigo: string): Promise<Buffer> {
  const cor = COR_DO_ESMALTE[codigo];
  if (!cor) {
    throw new Error(`Esmalte ${codigo} da demo sem cor para a foto.`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="960">
  <defs>
    <radialGradient id="esmalte" cx="40%" cy="35%" r="75%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.4"/>
      <stop offset="40%" stop-color="${cor}"/>
      <stop offset="100%" stop-color="${cor}" stop-opacity="0.8"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="#d9cdbf"/>
  <circle cx="480" cy="492" r="430" fill="#000000" opacity="0.15"/>
  <circle cx="480" cy="480" r="430" fill="${COR_DA_ARGILA.MA}"/>
  <circle cx="480" cy="480" r="412" fill="url(#esmalte)"/>
  <circle cx="480" cy="130" r="26" fill="#d9cdbf"/>
  <ellipse cx="350" cy="320" rx="95" ry="38" fill="#ffffff" opacity="0.3" transform="rotate(-28 350 320)"/>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 78 }).toBuffer();
}

const fotosDosEsmaltesParaGravar: { arquivo: string; buffer: Buffer }[] = [];

// Dentro da transação, depois do catálogo: a coluna `foto_arquivo` dos nove.
async function porFotosNosEsmaltes(): Promise<void> {
  for (const codigo of ESMALTES_COM_FOTO) {
    const arquivo = arquivoDoEsmalte(codigo);
    fotosDosEsmaltesParaGravar.push({ arquivo, buffer: await imagemDoEsmalte(codigo) });
    await cliente.query("update itens_catalogo set foto_arquivo = $2 where id = $1", [item(chaveDoEsmalte(codigo)).id, arquivo]);
  }
}

// Depois do commit: grava as fotos e apaga as antigas que não voltaram (molde de `gravarFotosNoDisco`).
function gravarFotosDosEsmaltesNoDisco(arquivosAntigos: readonly string[]): void {
  mkdirSync(diretorioDeFotosDosMateriais(), { recursive: true });
  for (const foto of fotosDosEsmaltesParaGravar) {
    writeFileSync(caminhoDaFotoDoMaterial(foto.arquivo), foto.buffer);
  }
  const novos = new Set(fotosDosEsmaltesParaGravar.map((foto) => foto.arquivo));
  let apagados = 0;
  for (const arquivo of arquivosAntigos) {
    if (novos.has(arquivo)) continue;
    try {
      unlinkSync(caminhoDaFotoDoMaterial(arquivo));
      apagados += 1;
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    }
  }
  console.log(`Fotos dos esmaltes: ${fotosDosEsmaltesParaGravar.length} gravadas em ${diretorioDeFotosDosMateriais()}${apagados > 0 ? `, ${apagados} antigas apagadas` : ""}.`);
}

// Orçamentos que não viraram ordem: rascunhos, enviados esperando resposta e recusados.
function agendarOrcamentosSoltos(): void {
  const soltos: { status: "rascunho" | "enviado" | "recusado"; cliente: string; titulo: string; data: number; entrega: number; plano: "sinal" | "avista" | "3x"; pecas: PecaDaOrdem[]; observacoes?: string }[] = [
    { status: "enviado", cliente: "Restaurante Santa Dica", titulo: "Pratos e cumbucas — Restaurante Santa Dica", data: -5, entrega: 40, plano: "sinal", pecas: [{ peca: "prato_raso", quantidade: 30, cor: "Camurça" }, { peca: "cumbuca", quantidade: 30, cor: "Camurça" }] },
    { status: "enviado", cliente: "Camila Torres", titulo: "Lembrancinhas de batizado", data: -2, entrega: 35, plano: "avista", pecas: [{ peca: "incensario", quantidade: 40, personalizacao: "Nome do bebê e a data" }] },
    { status: "enviado", cliente: "Pousada Recanto do Rio", titulo: "Canecas para os quartos", data: -9, entrega: 45, plano: "3x", pecas: [{ peca: "caneca", quantidade: 24, cor: "Verde lago" }, { peca: "acucareiro", quantidade: 12, cor: "Verde lago" }], observacoes: "Cliente pediu para ver amostra da cor antes." },
    { status: "rascunho", cliente: "Coletivo Arte no Cerrado", titulo: "Vasos para exposição", data: -1, entrega: 60, plano: "sinal", pecas: [{ peca: "vaso", quantidade: 12, cor: "Uva" }] },
    { status: "rascunho", cliente: "Rodrigo Prado", titulo: "Jogo de café para presente", data: 0, entrega: 30, plano: "avista", pecas: [{ peca: "xicara", quantidade: 6, cor: "Maiólica" }, { peca: "acucareiro", quantidade: 1, cor: "Maiólica" }] },
    { status: "recusado", cliente: "Hamburgueria do Lago", titulo: "Pratos rasos personalizados", data: -30, entrega: 15, plano: "sinal", pecas: [{ peca: "prato_raso", quantidade: 50, personalizacao: "Logo em relevo" }] },
    { status: "recusado", cliente: "Fernanda Lopes", titulo: "Moringa sob medida", data: -18, entrega: 25, plano: "avista", pecas: [{ peca: "moringa", quantidade: 1, cor: "Verde menta" }] },
  ];
  for (const solto of soltos) {
    agendar(dia(solto.data), "15:00", async () => {
      await criarOrcamento({
        status: solto.status,
        cliente: solto.cliente,
        titulo: solto.titulo,
        data: dia(solto.data),
        entrega: dia(solto.entrega),
        plano: solto.plano,
        observacoes: solto.observacoes,
        linhas: solto.pecas.map((linha) => {
          const base = peca(linha.peca);
          return {
            fichaId: base.fichaId,
            nome: base.nome,
            quantidade: linha.quantidade,
            preco: base.precoCentavos + (linha.personalizacao ? 1500 : 0),
            horas: base.horas,
            cor: linha.cor,
            personalizacao: linha.personalizacao,
          };
        }),
      });
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Quick 261213-2vu — portfólio (cinco álbuns, fotos sintéticas)
// ---------------------------------------------------------------------------------------------

type ComposicaoDoPortfolio = "oficina" | "aula" | "pintura" | "peca";

// Paletas inventadas por variante — só para as imagens parecerem o que são.
const CORES_DO_PORTFOLIO = ["#3f7f78", "#c9472f", "#d8a13a", "#5c3a60", "#2f5e8e", "#8fcab2"];

// Um nome uuid.jpg determinístico (o mesmo a cada semeadura) para as fotos do portfólio.
function arquivoDoPortfolio(chave: string): string {
  const h = createHash("sha256").update(`amuleto-demo-portfolio:${chave}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}.jpg`;
}

// Uma composição por tipo: mesa com papéis e pincéis (oficina), mesa com peças cruas (aula), retângulo
// aquarelado (pintura), prato e caneca vistos de lado (peça). A variante muda a cor e a luz.
async function imagemDoPortfolio(
  composicao: ComposicaoDoPortfolio,
  variante: number,
): Promise<{ buffer: Buffer; largura: number; altura: number }> {
  const largura = 1200;
  const altura = 900;
  const cor = CORES_DO_PORTFOLIO[variante % CORES_DO_PORTFOLIO.length];
  const outra = CORES_DO_PORTFOLIO[(variante + 2) % CORES_DO_PORTFOLIO.length];
  const luz = [30, 55, 70][variante % 3];
  const mesa = `<defs>
    <linearGradient id="mesa" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#9a7756"/><stop offset="100%" stop-color="#5e4634"/>
    </linearGradient>
    <radialGradient id="luz" cx="${luz}%" cy="30%" r="80%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.25"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#mesa)"/>`;
  let corpo = "";
  if (composicao === "oficina") {
    corpo = `
  <rect x="140" y="150" width="380" height="500" fill="#fbf8f1" transform="rotate(-6 330 400)"/>
  <rect x="640" y="210" width="400" height="480" fill="#f6f1e6" transform="rotate(4 840 450)"/>
  <circle cx="330" cy="380" r="110" fill="${cor}" opacity="0.55"/>
  <rect x="720" y="300" width="230" height="230" fill="${outra}" opacity="0.5"/>
  <rect x="200" y="720" width="520" height="22" rx="10" fill="#c9a36b" transform="rotate(-8 460 730)"/>
  <rect x="180" y="715" width="70" height="30" rx="8" fill="#2b2b2b" transform="rotate(-8 460 730)"/>
  <circle cx="1040" cy="760" r="70" fill="#e9e4da"/><circle cx="1040" cy="760" r="48" fill="${cor}" opacity="0.4"/>`;
  } else if (composicao === "aula") {
    corpo = `
  <ellipse cx="330" cy="560" rx="170" ry="60" fill="#000000" opacity="0.18"/>
  <path d="M190 330 Q200 560 330 570 Q460 560 470 330 Z" fill="#d9c4a3"/>
  <ellipse cx="330" cy="330" rx="140" ry="38" fill="#c8b08a"/>
  <ellipse cx="800" cy="610" rx="230" ry="70" fill="#000000" opacity="0.18"/>
  <ellipse cx="800" cy="580" rx="230" ry="70" fill="#e4d4b8"/>
  <ellipse cx="800" cy="575" rx="170" ry="48" fill="${cor}" opacity="0.35"/>
  <rect x="930" y="200" width="120" height="200" rx="40" fill="#cdb592"/>`;
  } else if (composicao === "pintura") {
    corpo = `
  <rect x="160" y="120" width="880" height="660" fill="#fbf8f1"/>
  <rect x="200" y="160" width="800" height="580" fill="${cor}" opacity="0.18"/>
  <ellipse cx="${380 + variante * 60}" cy="380" rx="260" ry="150" fill="${cor}" opacity="0.45"/>
  <ellipse cx="760" cy="${520 - variante * 30}" rx="220" ry="120" fill="${outra}" opacity="0.4"/>
  <path d="M200 620 Q450 520 700 600 T1000 560 L1000 740 L200 740 Z" fill="${outra}" opacity="0.3"/>`;
  } else {
    corpo = `
  <ellipse cx="420" cy="640" rx="280" ry="60" fill="#000000" opacity="0.2"/>
  <ellipse cx="420" cy="600" rx="280" ry="70" fill="#efe4cc"/>
  <ellipse cx="420" cy="592" rx="240" ry="54" fill="${cor}" opacity="0.85"/>
  <rect x="740" y="330" width="230" height="290" rx="30" fill="${outra}"/>
  <ellipse cx="855" cy="330" rx="115" ry="26" fill="#efe4cc"/>
  <path d="M970 400 Q1060 420 1050 500 Q1040 570 970 560" fill="none" stroke="${outra}" stroke-width="26"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}">
  ${mesa}${corpo}
  <rect width="100%" height="100%" fill="url(#luz)"/>
</svg>`;
  const buffer = await sharp(Buffer.from(svg)).jpeg({ quality: 78 }).toBuffer();
  return { buffer, largura, altura };
}

// As fotos do portfólio que a semeadura gravou no banco e que vão para o disco depois do commit.
const fotosDoPortfolioParaGravar: { arquivo: string; buffer: Buffer }[] = [];

type FotoDoPortfolioDemo = { data: string; hora: string; legenda?: string };

async function albumDoPortfolio(dados: {
  chave: string;
  tipo: "oficina" | "aula" | "pinturas" | "pecas";
  titulo: string;
  data?: string | null;
  eventoId?: string | null;
  turmaId?: string | null;
  noSite: boolean;
  composicao: ComposicaoDoPortfolio;
  fotos: FotoDoPortfolioDemo[];
  capaPelaOrdemDeEnvio?: number;
}): Promise<void> {
  const criadoEm = momento(dados.fotos[0]?.data ?? HOJE, "09:00");
  const albumId = await idDe(
    `insert into portfolio_albuns (tipo, titulo, data, evento_id, turma_id, no_site, criado_por, criado_em, atualizado_em)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $8) returning id`,
    [dados.tipo, dados.titulo, dados.data ?? null, dados.eventoId ?? null, dados.turmaId ?? null, dados.noSite, usuarioId, criadoEm],
  );
  const ids: string[] = [];
  for (const [indice, foto] of dados.fotos.entries()) {
    const imagem = await imagemDoPortfolio(dados.composicao, indice);
    const arquivo = arquivoDoPortfolio(`${dados.chave}:${indice}`);
    ids.push(
      await idDe(
        `insert into portfolio_fotos (album_id, arquivo, bytes, largura_px, altura_px, legenda, data_da_foto, anexado_por, criado_em, atualizado_em)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9) returning id`,
        [albumId, arquivo, imagem.buffer.length, imagem.largura, imagem.altura, foto.legenda ?? null, foto.data, usuarioId, momento(foto.data, foto.hora)],
      ),
    );
    fotosDoPortfolioParaGravar.push({ arquivo, buffer: imagem.buffer });
  }
  if (dados.capaPelaOrdemDeEnvio !== undefined) {
    await cliente.query("update portfolio_albuns set capa_foto_id = $2 where id = $1", [albumId, ids[dados.capaPelaOrdemDeEnvio]]);
  }
}

// Os cinco álbuns da demonstração (D-13; dados inventados, só local): uma oficina no site ligada a uma avulsa
// passada da Agenda, outra só na gestão, o álbum da primeira turma com fotos em três meses, Pinturas e Peças
// (Peças com a 1ª foto enviada marcada como capa). Roda depois da Agenda (precisa da turma e do evento).
async function criarPortfolioDemo(): Promise<void> {
  const avulsas = await linhas<{ id: string; data: string }>(
    `select id, to_char(data, 'YYYY-MM-DD') as data from eventos
      where tipo = 'avulsa' and cancelado_em is null and data < $1::date
      order by data desc limit 1`,
    [HOJE],
  );
  const avulsa = avulsas[0] ?? null;
  const dataDaOficina = avulsa?.data ?? dia(-20);
  await albumDoPortfolio({
    chave: "oficina-azulejo",
    tipo: "oficina",
    titulo: "Oficina de pintura em azulejo",
    data: dataDaOficina,
    eventoId: avulsa?.id ?? null,
    noSite: true,
    composicao: "oficina",
    fotos: [
      { data: dataDaOficina, hora: "15:10", legenda: "A mesa antes de começar" },
      { data: dataDaOficina, hora: "15:40" },
      { data: dataDaOficina, hora: "16:20", legenda: "Primeiras pinceladas de azul" },
      { data: dataDaOficina, hora: "17:05", legenda: "Azulejos secando" },
    ],
  });

  const dataDaAquarela = dia(-9);
  await albumDoPortfolio({
    chave: "oficina-aquarela",
    tipo: "oficina",
    titulo: "Oficina de aquarela",
    data: dataDaAquarela,
    noSite: false,
    composicao: "oficina",
    fotos: [
      { data: dataDaAquarela, hora: "10:15" },
      { data: dataDaAquarela, hora: "11:30", legenda: "Papel, água e pigmento" },
    ],
  });

  const turmas = await linhas<{ id: string; nome: string }>("select id, nome from turmas order by criado_em, nome limit 1");
  if (turmas[0]) {
    const mes = mesDe(HOJE);
    const anterior = mesVizinho(mes, -1);
    const retrasado = mesVizinho(mes, -2);
    await albumDoPortfolio({
      chave: "aula-primeira-turma",
      tipo: "aula",
      titulo: turmas[0].nome,
      turmaId: turmas[0].id,
      noSite: true,
      composicao: "aula",
      fotos: [
        { data: somarDias(primeiroDia(retrasado), 4), hora: "19:20", legenda: "Primeira aula do mês: centralizar o barro" },
        { data: somarDias(primeiroDia(retrasado), 18), hora: "19:45" },
        { data: somarDias(primeiroDia(anterior), 6), hora: "19:30", legenda: "Tigelas no couro" },
        { data: somarDias(primeiroDia(anterior), 20), hora: "20:10" },
        { data: primeiroDia(mes), hora: "19:15", legenda: "Peças saindo do biscoito" },
        { data: HOJE, hora: "08:30" },
      ],
    });
  }

  await albumDoPortfolio({
    chave: "pinturas",
    tipo: "pinturas",
    titulo: "Pinturas",
    noSite: true,
    composicao: "pintura",
    fotos: [
      { data: dia(-40), hora: "14:00", legenda: "Aquarela do cerrado em papel algodão" },
      { data: dia(-25), hora: "14:00" },
      { data: dia(-6), hora: "14:00", legenda: "Estudo de azuis" },
    ],
  });

  await albumDoPortfolio({
    chave: "pecas",
    tipo: "pecas",
    titulo: "Peças",
    noSite: true,
    composicao: "peca",
    capaPelaOrdemDeEnvio: 0,
    fotos: [
      { data: dia(-30), hora: "11:00", legenda: "Prato raso e caneca em verde lago" },
      { data: dia(-15), hora: "11:00" },
      { data: dia(-3), hora: "11:00", legenda: "Jogo de café pintado à mão" },
    ],
  });
}

// Depois do commit: grava as imagens do portfólio e apaga as antigas que não voltaram (molde de
// `gravarFotosNoDisco`).
function gravarFotosDoPortfolioNoDisco(arquivosAntigos: readonly string[]): void {
  mkdirSync(diretorioDeFotosDoPortfolio(), { recursive: true });
  for (const foto of fotosDoPortfolioParaGravar) {
    writeFileSync(caminhoDaFotoDoPortfolio(foto.arquivo), foto.buffer);
  }
  const novos = new Set(fotosDoPortfolioParaGravar.map((foto) => foto.arquivo));
  let apagados = 0;
  for (const arquivo of arquivosAntigos) {
    if (novos.has(arquivo)) continue;
    try {
      unlinkSync(caminhoDaFotoDoPortfolio(arquivo));
      apagados += 1;
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    }
  }
  console.log(`Fotos do portfólio: ${fotosDoPortfolioParaGravar.length} gravadas em ${diretorioDeFotosDoPortfolio()}${apagados > 0 ? `, ${apagados} antigas apagadas` : ""}.`);
}

// ---------------------------------------------------------------------------------------------
// 5. Fornos e queimas
// ---------------------------------------------------------------------------------------------

async function criarQueimas(): Promise<void> {
  const grande = await idDe(
    "insert into fornos (nome, descricao, limite) values ($1, $2, 100) returning id",
    ["Forno elétrico grande", "Elétrico 200 litros, 1280 °C — queimas de biscoito e esmalte da casa"],
  );
  const raku = await idDe(
    "insert into fornos (nome, descricao, limite) values ($1, $2, 40) returning id",
    ["Forno a gás (raku)", "Raku e queimas de esmalte ao ar livre, no quintal"],
  );
  const pequeno = await idDe(
    "insert into fornos (nome, descricao, limite) values ($1, $2, 60) returning id",
    ["Forno pequeno de testes", "Elétrico 50 litros — provas de esmalte e ouro"],
  );

  const inserir = async (fornoId: string, tipo: "biscoito" | "esmalte" | "ouro", data: string, hora: string, observacoes: string | null = null) =>
    idDe(
      `insert into queimas (forno_id, tipo, ocorrida_em, registrado_por, observacoes, criado_em, atualizado_em)
       values ($1, $2::tipo_queima, $3, $4, $5, $3, $3) returning id`,
      [fornoId, tipo, momento(data, hora), usuarioId, observacoes],
    );

  // Forno grande: segundas e quintas, biscoito e esmalte alternados, desde ~6 meses; manutenção há 75 dias.
  let antesDaManutencao = 0;
  let alterna = 0;
  const grandes: { id: string; data: string; tipo: "biscoito" | "esmalte" }[] = [];
  for (let deslocamento = -180; deslocamento <= 0; deslocamento += 1) {
    const data = dia(deslocamento);
    const semana = diaDaSemanaDe(data);
    if (semana !== 1 && semana !== 4) {
      continue;
    }
    if (deslocamento === 0) {
      continue;
    }
    const tipo = alterna % 2 === 0 ? "biscoito" : "esmalte";
    alterna += 1;
    const observacao = chance(0.12) ? escolher(["Subiu devagar até 600 °C por causa da umidade.", "Duas peças coladas na placa — passar mais alumina.", "Cone 6 dobrou certinho.", "Queimou com peças de alunas."]) : null;
    const id = await inserir(grande, tipo, data, "07:30", observacao);
    grandes.push({ id, data, tipo });
    if (deslocamento < -75) {
      antesDaManutencao += 1;
    }
    // O livro do estoque começa com a janela de três meses (antes disso não havia sistema).
    if (deslocamento >= -90) {
      agendar(data, "07:20", () => baixar("mat:cone", 1000, data, "07:20", "atelie", { nota: `Queima de ${tipo} — forno grande` }));
    }
  }
  await cliente.query(
    `insert into manutencoes (forno_id, ocorrida_em, responsavel, observacoes, queimas_acumuladas, registrado_por)
     values ($1, $2, $3, $4, $5, $6)`,
    [grande, momento(dia(-75), "14:00"), "Júnior (Elétrica Pirenópolis)", "Troca das resistências do fundo e do termopar.", antesDaManutencao, usuarioId],
  );
  agendar(dia(-75), "15:00", async () => {
    const fornecedor = fornecedores.get("manutencao");
    await lancarDocumento({
      tipo: "despesa", data: dia(-75), hora: "15:00", pessoaNome: fornecedor?.nome ?? null, fornecedorId: fornecedor?.id ?? null,
      linhas: [{ descricao: "Manutenção do forno grande (resistências e termopar)", categoria: "Ferramentas e utensílios", valorCentavos: 145000 }],
      parcelas: [{ vencimento: dia(-75), valorCentavos: 145000, forma: "pix", pagoEm: dia(-75) }],
    });
  });

  // Raku: sábados, desde ~8 meses, sem manutenção — perto do limite de 40.
  for (let deslocamento = -240; deslocamento < 0; deslocamento += 7) {
    const data = dia(deslocamento);
    const sabado = somarDias(data, (6 - diaDaSemanaDe(data) + 7) % 7);
    if (sabado >= HOJE) {
      break;
    }
    await inserir(raku, "esmalte", sabado, "15:00", chance(0.2) ? "Raku com a turma de sábado." : null);
  }

  // Pequeno: provas a cada ~10 dias, com algumas de ouro.
  for (let deslocamento = -90; deslocamento < 0; deslocamento += 10) {
    const data = dia(deslocamento);
    await inserir(pequeno, chance(0.35) ? "ouro" : "esmalte", data, "16:00", chance(0.3) ? "Prova do esmalte ferrugem novo." : null);
  }

  // Contagens das queimas do forno grande dos últimos ~60 dias (P/M/G da casa e de fora).
  const clientesDeFora = await linhas<{ id: string; nome: string }>("select id, nome from clientes order by nome limit 6");
  const recentes = grandes.filter((queima) => queima.data >= dia(-60));
  for (const [indice, queima] of recentes.entries()) {
    if (indice === recentes.length - 1) {
      continue; // a última ainda não foi contada
    }
    const externasP = chance(0.6) ? inteiro(2, 12) : 0;
    const externasM = chance(0.5) ? inteiro(1, 6) : 0;
    const externasG = chance(0.25) ? inteiro(1, 3) : 0;
    await cliente.query(
      `insert into queima_contagens
         (queima_id, internas_p, internas_m, internas_g, externas_p, externas_m, externas_g, saiu_cheio, contado_por, criado_em, atualizado_em)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)`,
      [queima.id, inteiro(20, 60), inteiro(8, 25), inteiro(0, 6), externasP, externasM, externasG, chance(0.8), usuarioId, momento(somarDias(queima.data, 1), "09:00")],
    );
    const temExterna = externasP + externasM + externasG > 0;
    // A maioria das externas já foi cobrada; as das duas últimas semanas ficam "a cobrar".
    if (temExterna && queima.data < dia(-14) && clientesDeFora.length > 0) {
      const pessoa = escolher(clientesDeFora);
      const dataVenda = somarDias(queima.data, 2);
      agendar(dataVenda, "10:30", async () => {
        const tamanhos: [string, number][] = [["sistema:queima_externa_p", externasP], ["sistema:queima_externa_m", externasM], ["sistema:queima_externa_g", externasG]];
        const linhasDaVenda = tamanhos
          .filter(([, quantidade]) => quantidade > 0)
          .map(([chave, quantidade]) => ({
            descricao: item(chave).nome,
            categoria: item(chave).categoriaVenda ?? "Queima externa",
            itemId: item(chave).id,
            quantidade,
            valorCentavos: quantidade * (item(chave).precoCentavos ?? 1500),
          }));
        const total = linhasDaVenda.reduce((soma, linha) => soma + linha.valorCentavos, 0);
        const venda = await lancarDocumento({
          tipo: "venda", data: dataVenda, hora: "10:30", pessoaNome: pessoa.nome, clienteId: pessoa.id,
          linhas: linhasDaVenda,
          parcelas: [{ vencimento: dataVenda, valorCentavos: total, forma: formaDoBalcao(), pagoEm: dataVenda }],
        });
        await cliente.query(
          `insert into queima_vendas (documento_id, queima_id, quantidade_p, quantidade_m, quantidade_g, lancado_por)
           values ($1, $2, $3, $4, $5, $6)`,
          [venda.id, queima.id, externasP, externasM, externasG, usuarioId],
        );
      });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 6. Agenda — turmas, alunas, presenças, oficinas, uso livre e mensalidades
// ---------------------------------------------------------------------------------------------

const NOMES_DE_CLIENTES = [
  "Beatriz Fontes", "Clara Medeiros", "Daniela Rocha", "Eduarda Pires", "Flávia Nogueira", "Gabriela Sá",
  "Heloísa Campos", "Isabela Duarte", "Joana Prates", "Karina Leal", "Larissa Monteiro", "Mariana Vilela",
  "Natália Brandão", "Olívia Teles", "Patrícia Amaral", "Renata Quintão", "Sofia Bittencourt", "Tatiana Reis",
  "Valéria Mota", "Pedro Henrique Lacerda", "Tiago Sardinha", "Luana Cerqueira", "Aurora Belém", "Cecília Paranhos",
];

type TurmaDemo = { id: string; nome: string; diaSemana: number; inicio: string; fim: string; vagas: number; mensalidade: number; vencimento: number; datas: { id: string; data: string; cancelada: boolean }[]; alunos: { clienteId: string; nome: string; entrou: string; saiu: string | null }[] };

async function criarAgenda(): Promise<void> {
  const clientes: { id: string; nome: string }[] = [];
  for (const [indice, nome] of NOMES_DE_CLIENTES.entries()) {
    const id = await idDe(
      "insert into clientes (nome, telefone, criado_por) values ($1, $2, $3) returning id",
      [nome, chance(0.85) ? `(62) 9 0000-${String(2000 + indice * 37).padStart(4, "0")}` : null, usuarioId],
    );
    clientes.push({ id, nome });
  }

  const definicoes = [
    { nome: "Torno — iniciantes", diaSemana: 2, inicio: "19:00", fim: "21:00", vagas: 8, mensalidade: 38000, vencimento: 10, alunos: [0, 1, 2, 3, 4, 5, 6] },
    { nome: "Modelagem manual", diaSemana: 4, inicio: "14:00", fim: "16:30", vagas: 10, mensalidade: 32000, vencimento: 5, alunos: [7, 8, 9, 10, 11, 12] },
    { nome: "Torno — intermediário", diaSemana: 6, inicio: "09:00", fim: "12:00", vagas: 6, mensalidade: 45000, vencimento: 10, alunos: [13, 14, 15, 16, 19] },
  ];
  const turmas: TurmaDemo[] = [];
  for (const definicao of definicoes) {
    const id = await idDe(
      `insert into turmas (nome, dia_semana, inicio, fim, vagas, mensalidade_centavos, dia_vencimento, publica, criado_por)
       values ($1, $2, $3, $4, $5, $6, $7, true, $8) returning id`,
      [definicao.nome, definicao.diaSemana, definicao.inicio, definicao.fim, definicao.vagas, definicao.mensalidade, definicao.vencimento, usuarioId],
    );
    const datas = datasDaTurma({ diaDaSemana: definicao.diaSemana, aPartirDe: dia(-84), semanas: 16 });
    const turma: TurmaDemo = { id, nome: definicao.nome, diaSemana: definicao.diaSemana, inicio: definicao.inicio, fim: definicao.fim, vagas: definicao.vagas, mensalidade: definicao.mensalidade, vencimento: definicao.vencimento, datas: [], alunos: [] };
    for (const data of datas) {
      // Uma aula da modelagem foi cancelada (falta de energia) há duas semanas.
      const cancelada = definicao.diaSemana === 4 && data >= dia(-17) && data < dia(-10);
      const eventoId = await idDe(
        `insert into eventos (tipo, data, inicio, fim, turma_id, vagas, publico, cancelado_em, cancelado_por, criado_por)
         values ('turma', $1, $2, $3, $4, $5, true, $6, $7, $8) returning id`,
        [data, definicao.inicio, definicao.fim, id, definicao.vagas, cancelada ? momento(somarDias(data, -1), "18:00") : null, cancelada ? usuarioId : null, usuarioId],
      );
      turma.datas.push({ id: eventoId, data, cancelada });
    }
    for (const [posicao, indice] of definicao.alunos.entries()) {
      // A maioria entrou antes da janela; uma entrou no meio do mês passado; uma saiu há três semanas.
      const entrou = posicao === definicao.alunos.length - 1 ? dia(-40) : dia(-120);
      const saiu = posicao === 1 && definicao.diaSemana === 2 ? dia(-21) : null;
      await cliente.query(
        "insert into turma_alunos (turma_id, cliente_id, entrou_em, saiu_em) values ($1, $2, $3, $4)",
        [id, clientes[indice].id, entrou, saiu],
      );
      turma.alunos.push({ clienteId: clientes[indice].id, nome: clientes[indice].nome, entrou, saiu });
    }
    turmas.push(turma);
  }

  // Inscrições de aluno em cada data (do dia em que entrou até sair), com presença nas que passaram.
  const comDireito: { clienteId: string; turma: TurmaDemo }[] = [];
  for (const turma of turmas) {
    for (const data of turma.datas) {
      if (data.cancelada) {
        continue;
      }
      for (const aluno of turma.alunos) {
        if (data.data < aluno.entrou || (aluno.saiu && data.data > aluno.saiu)) {
          continue;
        }
        let presenca: "veio" | "faltou" | null = null;
        let direito = false;
        if (data.data < HOJE) {
          presenca = chance(0.86) ? "veio" : "faltou";
          direito = presenca === "faltou" && chance(0.6);
          if (direito) {
            comDireito.push({ clienteId: aluno.clienteId, turma });
          }
        }
        await cliente.query(
          `insert into inscricoes (evento_id, cliente_id, tipo, presenca, direito_a_repor, criado_por)
           values ($1, $2, 'aluno', $3::presenca, $4, $5)`,
          [data.id, aluno.clienteId, presenca, direito, usuarioId],
        );
      }
    }
  }
  // Duas reposições marcadas em datas futuras de outra turma.
  for (const reposicao of comDireito.slice(0, 2)) {
    const outra = turmas.find((turma) => turma.id !== reposicao.turma.id && !turma.alunos.some((aluno) => aluno.clienteId === reposicao.clienteId));
    const data = outra?.datas.find((candidata) => candidata.data > HOJE && !candidata.cancelada);
    if (data) {
      await cliente.query(
        `insert into inscricoes (evento_id, cliente_id, tipo, criado_por) values ($1, $2, 'reposicao', $3)
         on conflict (evento_id, cliente_id) do nothing`,
        [data.id, reposicao.clienteId, usuarioId],
      );
    }
  }
  // Aulas experimentais: uma paga semana passada, uma marcada para a próxima.
  const torno = turmas[0];
  const experimentalPassada = torno.datas.filter((data) => data.data < HOJE).at(-1);
  const experimentalFutura = torno.datas.find((data) => data.data > HOJE);
  if (experimentalPassada) {
    const pessoa = clientes[20];
    const inscricaoId = await idDe(
      `insert into inscricoes (evento_id, cliente_id, tipo, presenca, cobrar, valor_centavos, criado_por)
       values ($1, $2, 'experimental', 'veio', true, 8000, $3) returning id`,
      [experimentalPassada.id, pessoa.id, usuarioId],
    );
    agendar(experimentalPassada.data, "21:00", async () => {
      const venda = await lancarDocumento({
        tipo: "venda", data: experimentalPassada.data, hora: "21:00", pessoaNome: pessoa.nome, clienteId: pessoa.id,
        linhas: [{ descricao: "Aula experimental — Torno", categoria: "Aulas e oficinas", valorCentavos: 8000 }],
        parcelas: [{ vencimento: experimentalPassada.data, valorCentavos: 8000, forma: "pix", pagoEm: experimentalPassada.data }],
      });
      await cliente.query("update inscricoes set documento_id = $1 where id = $2", [venda.id, inscricaoId]);
    });
  }
  if (experimentalFutura) {
    await cliente.query(
      `insert into inscricoes (evento_id, cliente_id, tipo, criado_por) values ($1, $2, 'experimental', $3)`,
      [experimentalFutura.id, clientes[21].id, usuarioId],
    );
  }

  // Oficinas avulsas: uma que já aconteceu (paga), duas por vir (parte paga).
  const oficinas = [
    { titulo: "Oficina de pintura em peças de biscoito", data: dia(-13), inicio: "14:00", fim: "17:00", vagas: 10, preco: 12000, inscritas: [3, 8, 10, 17, 18, 21, 22, 23], pagas: 8, presencas: true },
    { titulo: "Oficina de Natal: enfeites de cerâmica", data: dia(3), inicio: "15:00", fim: "18:00", vagas: 8, preco: 15000, inscritas: [0, 5, 9, 12, 17, 22], pagas: 4, presencas: false },
    { titulo: "Raku ao ar livre", data: dia(10), inicio: "09:00", fim: "13:00", vagas: 6, preco: 22000, inscritas: [13, 14, 23, 19], pagas: 1, presencas: false },
  ];
  for (const oficina of oficinas) {
    const eventoId = await idDe(
      `insert into eventos (tipo, data, inicio, fim, titulo, vagas, preco_centavos, publico, criado_por)
       values ('avulsa', $1, $2, $3, $4, $5, $6, true, $7) returning id`,
      [oficina.data, oficina.inicio, oficina.fim, oficina.titulo, oficina.vagas, oficina.preco, usuarioId],
    );
    for (const [posicao, indice] of oficina.inscritas.entries()) {
      const pessoa = clientes[indice];
      const inscricaoId = await idDe(
        `insert into inscricoes (evento_id, cliente_id, tipo, presenca, cobrar, valor_centavos, criado_por)
         values ($1, $2, 'oficina', $3::presenca, true, $4, $5) returning id`,
        [eventoId, pessoa.id, oficina.presencas ? (chance(0.9) ? "veio" : "faltou") : null, oficina.preco, usuarioId],
      );
      if (posicao < oficina.pagas) {
        const pagoEm = minimo(somarDias(oficina.data, -inteiro(1, 9)), HOJE);
        agendar(pagoEm, "12:00", async () => {
          const venda = await lancarDocumento({
            tipo: "venda", data: pagoEm, hora: "12:00", pessoaNome: pessoa.nome, clienteId: pessoa.id,
            linhas: [{ descricao: `${oficina.titulo}`, categoria: item("sistema:inscricao_oficina").categoriaVenda ?? "Aulas e oficinas", itemId: item("sistema:inscricao_oficina").id, valorCentavos: oficina.preco }],
            parcelas: [{ vencimento: pagoEm, valorCentavos: oficina.preco, forma: formaDoBalcao(), pagoEm }],
          });
          await cliente.query("update inscricoes set documento_id = $1 where id = $2", [venda.id, inscricaoId]);
        });
      }
    }
    if (oficina.presencas) {
      // As peças de biscoito pintadas saíram do estoque para a oficina.
      agendar(oficina.data, "13:30", () => baixar("peca:biscoito", oficina.inscritas.length * 1000, oficina.data, "13:30", "aula", { nota: oficina.titulo }));
    }
  }

  // Dia fechado: Natal.
  await cliente.query(
    `insert into eventos (tipo, data, titulo, publico, criado_por) values ('fechado', $1, $2, false, $3)`,
    [`${HOJE.slice(0, 4)}-12-25`, "Natal — ateliê e café fechados", usuarioId],
  );

  // Uso livre do ateliê: três encerrados (cobrados), uma reserva por vir.
  const precoHora = item("sistema:uso_livre_hora").precoCentavos ?? 3000;
  const usos = [
    { pessoa: clientes[2], data: dia(-20), chegada: "14:00", saida: "17:10", horas: 3 },
    { pessoa: clientes[14], data: dia(-9), chegada: "09:30", saida: "11:20", horas: 2 },
    { pessoa: clientes[8], data: dia(-4), chegada: "15:00", saida: "18:00", horas: 3 },
  ];
  for (const uso of usos) {
    const valor = uso.horas * precoHora;
    const usoId = await idDe(
      `insert into usos_livres
         (cliente_id, data, chegada_prevista, horas_previstas, pessoas, estado, chegada, saida, horas_cheias,
          preco_hora_centavos, valor_centavos, criado_por)
       values ($1, $2, $3, $4, 1, 'encerrado', $3, $5, $4, $6, $7, $8) returning id`,
      [uso.pessoa.id, uso.data, uso.chegada, uso.horas, uso.saida, precoHora, valor, usuarioId],
    );
    agendar(uso.data, "18:30", async () => {
      const venda = await lancarDocumento({
        tipo: "venda", data: uso.data, hora: "18:30", pessoaNome: uso.pessoa.nome, clienteId: uso.pessoa.id,
        linhas: [{ descricao: item("sistema:uso_livre_hora").nome, categoria: item("sistema:uso_livre_hora").categoriaVenda ?? "Uso do espaço", itemId: item("sistema:uso_livre_hora").id, quantidade: uso.horas, valorCentavos: valor }],
        parcelas: [{ vencimento: uso.data, valorCentavos: valor, forma: formaDoBalcao(), pagoEm: uso.data }],
      });
      await cliente.query("update usos_livres set documento_id = $1 where id = $2", [venda.id, usoId]);
    });
  }
  await cliente.query(
    `insert into usos_livres (cliente_id, data, chegada_prevista, horas_previstas, pessoas, criado_por)
     values ($1, $2, '15:00', 2, 2, $3)`,
    [clientes[16].id, dia(2), usuarioId],
  );

  // Mensalidades dos últimos dois meses e do mês corrente; as antigas pagas, as do mês em parte.
  const mesAtual = mesDe(HOJE);
  for (const turma of turmas) {
    for (const delta of [-2, -1, 0]) {
      const mes = mesVizinho(mesAtual, delta);
      const datasDoMes = turma.datas.filter((data) => mesDe(data.data) === mes && !data.cancelada).map((data) => data.data);
      for (const aluno of turma.alunos) {
        if (aluno.saiu && aluno.saiu < primeiroDia(mes)) {
          continue;
        }
        if (aluno.entrou > `${mes}-31`) {
          continue;
        }
        const valor = valorProporcional({ valorCentavos: turma.mensalidade, datasDoMes, entrouEm: aluno.entrou });
        if (valor.tipo === "nenhuma") {
          continue;
        }
        const vencimento = vencimentoDaMensalidade(turma.vencimento, mes);
        const mensalidadeId = await idDe(
          `insert into mensalidades (turma_id, cliente_id, mes, valor_centavos, aulas_restantes, aulas_no_mes, vencimento)
           values ($1, $2, $3, $4, $5, $6, $7) returning id`,
          [turma.id, aluno.clienteId, primeiroDia(mes), valor.valorCentavos, valor.tipo === "proporcional" ? valor.restantes : null, valor.tipo === "proporcional" ? valor.noMes : null, vencimento],
        );
        const paga = delta === -2 ? true : delta === -1 ? chance(0.88) : vencimento <= HOJE ? chance(0.7) : chance(0.3);
        if (!paga) {
          continue;
        }
        const pagoEm = minimo(somarDias(vencimento, inteiro(-3, 3)), HOJE);
        agendar(pagoEm, "19:00", async () => {
          const venda = await lancarDocumento({
            tipo: "venda", data: pagoEm, hora: "19:00", pessoaNome: aluno.nome, clienteId: aluno.clienteId,
            linhas: [{ descricao: `Mensalidade — ${turma.nome}`, categoria: item("sistema:mensalidade").categoriaVenda ?? "Aulas e oficinas", itemId: item("sistema:mensalidade").id, valorCentavos: valor.valorCentavos }],
            parcelas: [{ vencimento, valorCentavos: valor.valorCentavos, forma: chance(0.7) ? "pix" : "cartao", pagoEm }],
          });
          await cliente.query("update mensalidades set documento_id = $1 where id = $2", [venda.id, mensalidadeId]);
        });
      }
    }
    // Material das aulas que aconteceram: argila e um pouco de esmalte por aula.
    for (const data of turma.datas) {
      if (data.cancelada || data.data >= HOJE) {
        continue;
      }
      const argila = turma.nome.startsWith("Torno") ? 6000 : 4000;
      agendar(data.data, turma.inicio, () => baixar("mat:argila", argila, data.data, turma.inicio, "aula", { nota: turma.nome }));
      if (chance(0.5)) {
        agendar(data.data, turma.inicio, () => baixar("mat:esm_t00", 300, data.data, turma.inicio, "aula", { nota: turma.nome }));
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 7. Caixa — o balcão do café e da loja, despesas, contas fixas, a pagar e a receber
// ---------------------------------------------------------------------------------------------

const ITENS_DO_CAFE = ["cafe_coado", "espresso", "cappuccino", "pao_de_queijo", "bolo_mandioca", "suco_caja", "cha_capim", "empadao", "agua"];
const PECAS_DO_BALCAO: ChavePeca[] = ["caneca", "xicara", "prato_raso", "prato_sobremesa", "cumbuca", "vaso", "bowl", "copo", "incensario", "acucareiro", "biscoito"];
const NOMES_DO_BALCAO = ["Turista de Brasília", "Turista de Goiânia", "Seu Joaquim", "Dona Lurdes", "Carla (pousada vizinha)", "Grupo da excursão"];

async function vendaDoBalcao(data: string, hora: string): Promise<void> {
  const linhasDaVenda: LinhaDoDocumento[] = [];
  const saidas: { chave: string; quantidade: number; indice: number; area: string }[] = [];
  const quantos = inteiro(1, 3);
  for (let n = 0; n < quantos; n += 1) {
    const sorte = sorteio();
    if (sorte < 0.62) {
      const chave = `cafe:${escolher(ITENS_DO_CAFE)}`;
      const quantidade = inteiro(1, 3);
      linhasDaVenda.push({ descricao: item(chave).nome, categoria: "Bebidas e comidas", itemId: item(chave).id, quantidade, valorCentavos: quantidade * (item(chave).precoCentavos ?? 900) });
    } else if (sorte < 0.92) {
      const chavePeca = escolher(PECAS_DO_BALCAO);
      const chave = `peca:${chavePeca}`;
      const quantidade = chance(0.8) ? 1 : 2;
      if (saldo(chave) < quantidade * 1000 || linhasDaVenda.some((linha) => linha.itemId === item(chave).id)) {
        continue;
      }
      saidas.push({ chave, quantidade, indice: linhasDaVenda.length, area: categoria(peca(chavePeca).categoriaVenda).area });
      linhasDaVenda.push({ descricao: item(chave).nome, categoria: peca(chavePeca).categoriaVenda, itemId: item(chave).id, quantidade, valorCentavos: quantidade * peca(chavePeca).precoCentavos });
    } else {
      const chave = escolher(["loja:caderno", "loja:avental", "loja:kit_pinceis"]);
      // A revenda é reposta pelo fornecedor quando chega ao mínimo (as peças da casa vêm da Produção).
      await garantirSaldo(chave, 1000, data);
      if (saldo(chave) < 1000 || linhasDaVenda.some((linha) => linha.itemId === item(chave).id)) {
        continue;
      }
      saidas.push({ chave, quantidade: 1, indice: linhasDaVenda.length, area: "loja" });
      linhasDaVenda.push({ descricao: item(chave).nome, categoria: "Materiais e papelaria", itemId: item(chave).id, quantidade: 1, valorCentavos: item(chave).precoCentavos ?? 4500 });
    }
  }
  if (linhasDaVenda.length === 0) {
    return;
  }
  const total = linhasDaVenda.reduce((soma, linha) => soma + linha.valorCentavos, 0);
  const venda = await lancarDocumento({
    tipo: "venda", data, hora, pessoaNome: chance(0.15) ? escolher(NOMES_DO_BALCAO) : null,
    linhas: linhasDaVenda,
    parcelas: [{ vencimento: data, valorCentavos: total, forma: formaDoBalcao(), pagoEm: data }],
  });
  for (const saida of saidas) {
    await movimentar({
      chave: saida.chave, origem: "venda", tipo: "saida", movimento: { tipo: "saida", milesimos: saida.quantidade * 1000 },
      area: saida.area, documentoId: venda.id, documentoLinhaId: venda.linhaIds[saida.indice], quando: momento(data, hora),
    });
  }
}

async function criarCaixa(): Promise<void> {
  // Balcão: o café abre de quarta a domingo; de 2 a 6 vendas por dia aberto, mais no fim de semana.
  for (let deslocamento = -90; deslocamento <= 0; deslocamento += 1) {
    const data = dia(deslocamento);
    const semana = diaDaSemanaDe(data);
    if (semana === 1 || semana === 2) {
      continue;
    }
    const vendas = semana === 0 || semana === 6 ? inteiro(4, 7) : inteiro(2, 4);
    for (let n = 0; n < (deslocamento === 0 ? 2 : vendas); n += 1) {
      const hora = `${String(inteiro(9, 17)).padStart(2, "0")}:${String(inteiro(0, 59)).padStart(2, "0")}`;
      agendar(data, hora, () => vendaDoBalcao(data, hora));
    }
    // Consumo semanal da cafeteria e embalagens (às quartas).
    if (semana === 3) {
      agendar(data, "08:15", () => baixar("mat:cafe_grao", 1800, data, "08:15", "cafeteria", { nota: "Consumo da semana" }));
      agendar(data, "08:16", () => baixar("mat:leite", 11000, data, "08:16", "cafeteria", { nota: "Consumo da semana" }));
      agendar(data, "08:17", () => baixar("mat:polvilho", 3000, data, "08:17", "cafeteria", { nota: "Pão de queijo da semana" }));
      agendar(data, "08:18", () => baixar("mat:queijo", 1500, data, "08:18", "cafeteria", { nota: "Pão de queijo da semana" }));
      agendar(data, "08:19", () => baixar("mat:embalagem", 45000, data, "08:19", "atelie", { nota: "Embalar peças vendidas" }));
    }
  }
  agendar(dia(-38), "10:00", () => baixar("mat:pincel_aula", 3000, dia(-38), "10:00", "perda", { nota: "Pincéis estragados na oficina" }));
  agendar(dia(-26), "10:00", () => baixar("mat:oxido", 120000, dia(-26), "10:00", "atelie", { nota: "Teste de esmalte ferrugem" }));

  // Contas fixas, com os lançamentos dos meses da janela.
  const fixas = [
    { nome: "Aluguel do casarão", categoria: "Aluguel", valor: 420000, dia: 5 },
    { nome: "Energia (Equatorial)", categoria: "Água e luz", valor: 68000, dia: 12 },
    { nome: "Água (Saneago)", categoria: "Água e luz", valor: 14000, dia: 15 },
    { nome: "Internet fibra", categoria: "Internet e sistemas", valor: 15000, dia: 20 },
    { nome: "Contabilidade", categoria: "Contabilidade", valor: 55000, dia: 8 },
    { nome: "Pró-labore dos sócios", categoria: "Pró-labore", valor: 300000, dia: 5 },
  ];
  const mesAtual = mesDe(HOJE);
  for (const fixa of fixas) {
    const contaId = await idDe(
      `insert into contas_fixas (nome, categoria_id, valor_esperado_centavos, dia_vencimento) values ($1, $2, $3, $4) returning id`,
      [fixa.nome, categoria(fixa.categoria).id, fixa.valor, fixa.dia],
    );
    for (const delta of [-3, -2, -1, 0]) {
      const mes = mesVizinho(mesAtual, delta);
      const vencimento = `${mes}-${String(fixa.dia).padStart(2, "0")}`;
      if (vencimento < dia(-95)) {
        continue;
      }
      // A conta deste mês da contabilidade ficou para trás (vencida); as que vencem depois de hoje, a pagar.
      const atrasada = delta === 0 && fixa.categoria === "Contabilidade";
      const paga = vencimento < HOJE && !atrasada;
      const valor = fixa.categoria === "Água e luz" ? Math.round(fixa.valor * (0.85 + sorteio() * 0.35)) : fixa.valor;
      agendar(minimo(vencimento, HOJE), "09:00", () =>
        lancarDocumento({
          tipo: "despesa", data: vencimento, hora: "09:00", titulo: fixa.nome, contaFixaId: contaId, mesReferencia: primeiroDia(mes),
          linhas: [{ descricao: fixa.nome, categoria: fixa.categoria, valorCentavos: valor }],
          parcelas: [{ vencimento, valorCentavos: valor, forma: fixa.categoria === "Pró-labore" ? "pix" : "pix", pagoEm: paga ? vencimento : null }],
        }).then(() => undefined),
      );
    }
  }

  // Outras despesas: divulgação mensal, ferramentas, um torno novo parcelado (a pagar).
  for (const delta of [-2, -1, 0]) {
    const data = `${mesVizinho(mesAtual, delta)}-03`;
    if (data > HOJE) {
      continue;
    }
    agendar(data, "11:00", () =>
      lancarDocumento({
        tipo: "despesa", data, hora: "11:00", titulo: "Impulsionamento no Instagram",
        linhas: [{ descricao: "Impulsionamento no Instagram", categoria: "Divulgação", valorCentavos: 15000 }],
        parcelas: [{ vencimento: data, valorCentavos: 15000, forma: "cartao", pagoEm: data }],
      }).then(() => undefined),
    );
  }
  agendar(dia(-47), "14:00", () =>
    lancarDocumento({
      tipo: "despesa", data: dia(-47), hora: "14:00", pessoaNome: fornecedores.get("ferramentas")?.nome, fornecedorId: fornecedores.get("ferramentas")?.id,
      linhas: [{ descricao: "Estecas, tornetas e esponjas", categoria: "Ferramentas e utensílios", valorCentavos: 38700 }],
      parcelas: [{ vencimento: dia(-47), valorCentavos: 38700, forma: "cartao", pagoEm: dia(-47) }],
    }).then(() => undefined),
  );
  agendar(dia(-20), "16:00", () =>
    lancarDocumento({
      tipo: "despesa", data: dia(-20), hora: "16:00", titulo: "Torno elétrico novo (3x)",
      linhas: [{ descricao: "Torno elétrico de 1/2 cv", categoria: "Equipamento e obra", valorCentavos: 690000 }],
      parcelas: [
        { vencimento: dia(-20), valorCentavos: 230000, forma: "pix", pagoEm: dia(-20), rotulo: "1/3" },
        { vencimento: dia(10), valorCentavos: 230000, forma: "pix", pagoEm: null, rotulo: "2/3" },
        { vencimento: dia(40), valorCentavos: 230000, forma: "pix", pagoEm: null, rotulo: "3/3" },
      ],
    }).then(() => undefined),
  );
  agendar(dia(-5), "17:00", () =>
    lancarDocumento({
      tipo: "despesa", data: dia(-5), hora: "17:00", titulo: "Conserto da máquina de espresso",
      linhas: [{ descricao: "Troca da borracha do grupo e limpeza", categoria: "Ferramentas e utensílios", valorCentavos: 32000 }],
      parcelas: [{ vencimento: dia(-2), valorCentavos: 32000, forma: "pix", pagoEm: null, rotulo: "boleto" }],
    }).then(() => undefined),
  );
  // A receber: venda "fiado" para o empório vizinho.
  agendar(dia(-6), "11:15", async () => {
    await garantirSaldo("peca:caneca", 6000, dia(-6));
    const quantidade = Math.min(6, Math.floor(saldo("peca:caneca") / 1000));
    if (quantidade <= 0) {
      return;
    }
    const valor = quantidade * peca("caneca").precoCentavos;
    const venda = await lancarDocumento({
      tipo: "venda", data: dia(-6), hora: "11:15", pessoaNome: "Empório Goiano",
      linhas: [{ descricao: item("peca:caneca").nome, categoria: "Peças prontas", itemId: item("peca:caneca").id, quantidade, valorCentavos: valor }],
      parcelas: [{ vencimento: dia(5), valorCentavos: valor, forma: "pix", pagoEm: null, rotulo: "acerto" }],
    });
    await movimentar({
      chave: "peca:caneca", origem: "venda", tipo: "saida", movimento: { tipo: "saida", milesimos: quantidade * 1000 },
      area: "pecas", documentoId: venda.id, documentoLinhaId: venda.linhaIds[0], quando: momento(dia(-6), "11:15"),
    });
  });
}

// ---------------------------------------------------------------------------------------------
// 8. Lembretes e anotações da casa
// ---------------------------------------------------------------------------------------------

async function criarLembretes(): Promise<void> {
  const lista: { texto: string; para: number | null; meu: boolean; feito?: number }[] = [
    { texto: "Ligar para a Pousada Flor do Ipê e cobrar o sinal do jogo de jantar", para: 0, meu: true },
    { texto: "Encomendar Verde menta (B06) antes de acabar", para: -1, meu: true },
    { texto: "Separar as peças da oficina de Natal", para: 2, meu: false },
    { texto: "Pagar a contabilidade (venceu dia 8)", para: -2, meu: true },
    { texto: "Fotografar os vasos da coleção de Natal para o Instagram", para: 4, meu: false },
    { texto: "Conferir o termopar do forno grande", para: null, meu: false },
    { texto: "Trocar o filtro da máquina de espresso", para: -6, meu: true, feito: -5 },
    { texto: "Entregar as moringas da Dra. Helena", para: 3, meu: true },
    { texto: "Responder o orçamento do Restaurante Santa Dica", para: 1, meu: false },
    { texto: "Comprar cones pirométricos", para: -3, meu: false, feito: -10 },
  ];
  for (const lembrete of lista) {
    await cliente.query(
      `insert into lembretes (texto, para_quando, quem, criado_em, criado_por, feito_em, feito_por)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        lembrete.texto,
        lembrete.para === null ? null : dia(lembrete.para),
        lembrete.meu ? usuarioId : null,
        momento(dia(Math.min(lembrete.para ?? -3, 0) - 2), "09:00"),
        usuarioId,
        lembrete.feito !== undefined ? momento(dia(lembrete.feito), "17:00") : null,
        lembrete.feito !== undefined ? usuarioId : null,
      ],
    );
  }
  const texto = [
    "Combinados da casa (dados de demonstração)",
    "",
    "- Forno grande: biscoito às segundas, esmalte às quintas. Avisar no grupo antes de abrir.",
    "- Peças de alunas ficam na prateleira de baixo, com o nome a lápis no fundo.",
    "- Café: moer só o do dia. Leite chega até as 9h.",
    "- Encomenda só entra na produção depois do sinal.",
    "- Fechamento do caixa às 18h, conferir as vendas no cartão.",
  ].join("\n");
  await cliente.query(
    `insert into anotacoes_da_casa (linha_unica, texto, salvo_por) values (true, $1, $2)
     on conflict (linha_unica) do update set texto = excluded.texto, salvo_por = excluded.salvo_por`,
    [texto, usuarioId],
  );
}

// Quick 261223-2bh — o calendário do Instagram (`postagens`). Tudo inventado; datas relativas a hoje.
async function criarPostagensDemo(): Promise<void> {
  type PostDemo = {
    titulo: string;
    formato: "foto" | "carrossel" | "reels" | "story" | "repost";
    assunto: string;
    // Dias a partir de hoje; `null` = ideia sem data.
    em: number | null;
    hora?: string;
    situacao?: "planejado" | "pronto" | "postado";
    legenda?: string;
    link?: string;
  };
  const lista: PostDemo[] = [
    { titulo: "Prateleira cheia: a fornada da semana", formato: "foto", assunto: "ceramica", em: -12, hora: "18:00", situacao: "postado", link: "https://instagram.com/p/exemplo-demo-1" },
    { titulo: "Como nasce uma caneca", formato: "reels", assunto: "ceramica", em: -8, hora: "12:00", situacao: "postado", link: "https://instagram.com/p/exemplo-demo-2" },
    { titulo: "Enquete: qual esmalte vocês preferem?", formato: "story", assunto: "ceramica", em: -6, situacao: "postado" },
    { titulo: "O café que servimos nesta semana", formato: "foto", assunto: "cafe", em: -2, hora: "08:30", situacao: "pronto", legenda: "Coado na hora, na caneca que a gente fez." },
    { titulo: "Bancada pronta para a turma de hoje", formato: "story", assunto: "bastidores", em: 0 },
    { titulo: "Do barro à peça: as etapas de uma caneca", formato: "carrossel", assunto: "ceramica", em: 2, hora: "18:00", situacao: "pronto", legenda: "Do torno ao forno: cada caneca passa por umas cinco etapas e muitos dias de espera.\n\nArrasta para o lado." },
    { titulo: "Repostar os stories das alunas", formato: "repost", assunto: "aulas", em: 3 },
    { titulo: "Abrindo o forno depois da queima de alta", formato: "reels", assunto: "bastidores", em: 5, hora: "18:00" },
    { titulo: "Encomendas para casamentos e eventos", formato: "carrossel", assunto: "loja", em: 8 },
    { titulo: "Aquarela: do rascunho ao desenho final", formato: "carrossel", assunto: "aquarela", em: 12, hora: "12:00" },
    { titulo: "Horário da loja no próximo mês", formato: "foto", assunto: "loja", em: 26 },
    { titulo: "Como cuidar da sua peça de cerâmica", formato: "carrossel", assunto: "ceramica", em: null, legenda: "Pode ir no micro-ondas? E na lava-louças? Respondemos tudo aqui." },
    { titulo: "Antes e depois do esmalte (cru x queimado)", formato: "reels", assunto: "ceramica", em: null },
    { titulo: "Receita do café da casa", formato: "reels", assunto: "cafe", em: null },
    { titulo: "Caixinha de perguntas sobre aquarela", formato: "story", assunto: "aquarela", em: null },
  ];
  const inserir = (post: PostDemo, data: string | null, eventoId: string | null) =>
    cliente.query(
      `insert into postagens (titulo, formato, data, hora, assunto_id, legenda, responsavel_id, situacao, link, evento_id)
       values ($1, $2, $3, $4, (select id from assuntos_postagem where chave = $5), $6, $7, $8, $9, $10)`,
      [post.titulo, post.formato, data, post.hora ?? null, post.assunto, post.legenda ?? "", usuarioId, post.situacao ?? "planejado", post.link ?? null, eventoId],
    );
  for (const post of lista) {
    await inserir(post, post.em === null ? null : dia(post.em), null);
  }
  // A divulgação da próxima oficina pública da Agenda (a mesma conta da tela: sete dias antes, ou hoje).
  const [oficina] = await linhas<{ id: string; data: string; inicio: string; titulo: string }>(
    `select id, data::text, to_char(inicio, 'HH24:MI') as inicio, titulo from eventos
      where tipo = 'avulsa' and publico and cancelado_em is null and data > $1 order by data, inicio limit 1`,
    [HOJE],
  );
  if (oficina) {
    await inserir(
      { titulo: tituloDaDivulgacao(oficina), formato: "carrossel", assunto: chaveDoAssuntoDaDivulgacao(oficina.titulo), em: null },
      diaDaDivulgacao(oficina.data, HOJE),
      oficina.id,
    );
  }
}

// ---------------------------------------------------------------------------------------------
// 9. Fim da história: os itens "acabando" ficam abaixo do mínimo hoje
// ---------------------------------------------------------------------------------------------

async function deixarAcabando(): Promise<void> {
  for (const [chave, alvo] of itens) {
    if (!alvo.acabando) {
      continue;
    }
    const meta = Math.round(alvo.minimoMilesimos * 0.35);
    const excesso = saldo(chave) - meta;
    if (excesso > 0) {
      const destino: DestinoDeSaida = chave === "mat:leite" ? "cafeteria" : "atelie";
      await movimentar({
        chave, origem: "manual", tipo: "saida", movimento: { tipo: "saida", milesimos: excesso }, destino,
        nota: chave === "mat:leite" ? "Consumo do fim de semana" : "Usado no ateliê", quando: momento(dia(-1), "18:00"),
      });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Resumo
// ---------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------
// Fichas de evento (quick 261211-fa2, entrega 1 de 4) — o modelo de preço de cada tipo de evento, na aba
// Fichas da Agenda. Só apontam para itens do catálogo: o custo do material vem AO VIVO do custo médio do
// Estoque (D-05), então a ordem em relação à linha do tempo não importa. Nomes e valores inventados.
// ---------------------------------------------------------------------------------------------

type FichaDaDemo = {
  nome: string;
  tipo: "aula_avulsa" | "oficina" | "aniversario" | "evento_contratado";
  vagas: number;
  preco:
    | { modelo: "por_pessoa"; centavos: number; minimo: number | null }
    | { modelo: "pacote"; centavos: number; ate: number; extra: number };
  meio: "pix" | "dinheiro" | "cartao";
  materiais: { chave: string; milesimos: number; usos?: number }[];
  custos: { descricao: string; centavos: number; base: "evento" | "pessoa" }[];
  observacao?: string;
};

// As fichas gravadas, no formato que a cópia do dia lê (quick 261211-guo) — por nome.
const fichasDaDemo = new Map<string, FichaParaCopia>();

async function criarFichasDeEvento(): Promise<void> {
  const fichas: FichaDaDemo[] = [
    {
      nome: "Aula de aquarela",
      tipo: "aula_avulsa",
      vagas: 10,
      preco: { modelo: "por_pessoa", centavos: 9000, minimo: null },
      meio: "cartao",
      materiais: [
        { chave: "mat:papel_aquarela", milesimos: 1000 },
        { chave: "mat:aquarela", milesimos: 5000 },
        { chave: "mat:pincel_aula", milesimos: 1000, usos: 50 },
      ],
      custos: [],
      observacao: "Cada pessoa leva a pintura para casa.",
    },
    {
      nome: "Oficina de modelagem",
      tipo: "oficina",
      vagas: 8,
      preco: { modelo: "por_pessoa", centavos: 18000, minimo: 4 },
      meio: "pix",
      materiais: [{ chave: "mat:argila", milesimos: 1000 }],
      custos: [{ descricao: "Queima das peças", centavos: 1500, base: "pessoa" }],
    },
    {
      nome: "Aniversário infantil — pintura de pecinhas",
      tipo: "aniversario",
      vagas: 15,
      preco: { modelo: "pacote", centavos: 90000, ate: 10, extra: 6000 },
      meio: "pix",
      materiais: [{ chave: "mat:avental_aula", milesimos: 1000, usos: 30 }],
      custos: [{ descricao: "Monitora auxiliar", centavos: 15000, base: "evento" }],
    },
    {
      nome: "Evento de empresa — modelagem em equipe",
      tipo: "evento_contratado",
      vagas: 25,
      preco: { modelo: "pacote", centavos: 350000, ate: 20, extra: 15000 },
      meio: "cartao",
      materiais: [{ chave: "mat:argila", milesimos: 1500 }],
      custos: [
        { descricao: "Deslocamento e montagem", centavos: 25000, base: "evento" },
        { descricao: "Professora convidada", centavos: 40000, base: "evento" },
      ],
    },
  ];
  for (const ficha of fichas) {
    const fichaId = await idDe(
      `insert into fichas_evento
         (nome, tipo, vagas, observacao, modelo_preco, preco_pessoa_centavos, minimo_pessoas, pacote_centavos,
          pacote_ate_pessoas, extra_pessoa_centavos, meio_estimado, criado_por)
       values ($1, $2::tipo_ficha_evento, $3, $4, $5::modelo_preco_ficha, $6, $7, $8, $9, $10, $11::forma_pagamento, $12)
       returning id`,
      [
        ficha.nome,
        ficha.tipo,
        ficha.vagas,
        ficha.observacao ?? null,
        ficha.preco.modelo,
        ficha.preco.modelo === "por_pessoa" ? ficha.preco.centavos : null,
        ficha.preco.modelo === "por_pessoa" ? ficha.preco.minimo : null,
        ficha.preco.modelo === "pacote" ? ficha.preco.centavos : null,
        ficha.preco.modelo === "pacote" ? ficha.preco.ate : null,
        ficha.preco.modelo === "pacote" ? ficha.preco.extra : null,
        ficha.meio,
        usuarioId,
      ],
    );
    for (const [posicao, material] of ficha.materiais.entries()) {
      await cliente.query(
        `insert into ficha_evento_materiais (ficha_evento_id, item_id, quantidade_milesimos, duravel, usos, posicao)
         values ($1, $2, $3, $4, $5, $6)`,
        [fichaId, item(material.chave).id, material.milesimos, material.usos !== undefined, material.usos ?? null, posicao],
      );
    }
    for (const [posicao, custo] of ficha.custos.entries()) {
      await cliente.query(
        `insert into ficha_evento_custos (ficha_evento_id, descricao, valor_centavos, base, posicao)
         values ($1, $2, $3, $4::base_custo_ficha, $5)`,
        [fichaId, custo.descricao, custo.centavos, custo.base, posicao],
      );
    }
    const materiais: FichaParaCopia["materiais"][number][] = [];
    for (const material of ficha.materiais) {
      const doCatalogo = await uma<{ nome: string; unidade: string }>(
        "select nome, coalesce(unidade::text, 'un') as unidade from itens_catalogo where id = $1",
        [item(material.chave).id],
      );
      materiais.push({
        itemId: item(material.chave).id,
        nome: doCatalogo.nome,
        unidade: doCatalogo.unidade,
        quantidadeMilesimos: material.milesimos,
        duravel: material.usos !== undefined,
        usos: material.usos ?? null,
      });
    }
    fichasDaDemo.set(ficha.nome, {
      id: fichaId,
      nome: ficha.nome,
      tipo: ficha.tipo,
      vagas: ficha.vagas,
      modeloPreco: ficha.preco.modelo,
      precoPessoaCentavos: ficha.preco.modelo === "por_pessoa" ? ficha.preco.centavos : null,
      minimoPessoas: ficha.preco.modelo === "por_pessoa" ? ficha.preco.minimo : null,
      pacoteCentavos: ficha.preco.modelo === "pacote" ? ficha.preco.centavos : null,
      pacoteAtePessoas: ficha.preco.modelo === "pacote" ? ficha.preco.ate : null,
      extraPessoaCentavos: ficha.preco.modelo === "pacote" ? ficha.preco.extra : null,
      meioEstimado: ficha.meio,
      materiais,
      custos: ficha.custos.map((custo) => ({ descricao: custo.descricao, valorCentavos: custo.centavos, base: custo.base })),
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Eventos lançados pela ficha (quick 261211-guo, entrega 2 de 4): duas aulas com a cópia do dia e dois eventos
// contratados com a venda e as parcelas em aberto. A cópia sai SEMPRE de `copiaDaFicha()` (o módulo puro), com os
// estados do Estoque que o próprio semeador valorou (`valorarMovimento`, o mesmo cálculo da aba Fichas). As
// parcelas saem de `planejarCobrancaDoContratado`. Nomes, endereço e valores inventados.
// ---------------------------------------------------------------------------------------------

function fichaDaDemo(nome: string): FichaParaCopia {
  const ficha = fichasDaDemo.get(nome);
  if (!ficha) {
    throw new Error(`A ficha de evento "${nome}" não foi criada.`);
  }
  return ficha;
}

function copiaDoDia(ficha: FichaParaCopia, pessoas: number, receitaCentavos: number): string {
  return JSON.stringify(
    copiaDaFicha({
      ficha,
      estados,
      taxaCartaoPontosBase: TAXA_CARTAO_PONTOS_BASE,
      hoje: HOJE,
      pessoas,
      receitaDoEventoCentavos: receitaCentavos,
    }),
  );
}

async function criarEventosPelaFicha(): Promise<void> {
  const aulas = [
    { ficha: "Aula de aquarela", data: dia(5), inicio: "15:00", fim: "17:30", tema: "Inverno na janela" },
    { ficha: "Oficina de modelagem", data: dia(12), inicio: "09:00", fim: "12:00", tema: "Tigelas do cerrado" },
  ];
  for (const aula of aulas) {
    const ficha = fichaDaDemo(aula.ficha);
    const preco = ficha.precoPessoaCentavos ?? 0;
    await cliente.query(
      `insert into eventos (tipo, data, inicio, fim, titulo, vagas, preco_centavos, publico, ficha_evento_id,
         copia_da_ficha, tema, criado_por)
       values ('avulsa', $1, $2, $3, $4, $5, $6, true, $7, $8::jsonb, $9, $10)`,
      [aula.data, aula.inicio, aula.fim, ficha.nome, ficha.vagas, preco, ficha.id, copiaDoDia(ficha, ficha.vagas, preco * ficha.vagas), aula.tema, usuarioId],
    );
  }

  const contratados = [
    {
      ficha: "Aniversário infantil — pintura de pecinhas",
      cliente: { nome: "Rosana Teixeira", telefone: "(62) 9 0000-7310" },
      titulo: "Aniversário do Davi — 7 anos",
      data: dia(9),
      inicio: "15:00",
      fim: "18:00",
      convidados: 12,
      local: "atelie" as const,
      endereco: null,
      tema: "Dinossauros",
      vezes: 1,
    },
    {
      ficha: "Evento de empresa — modelagem em equipe",
      cliente: { nome: "Grupo Ipê Amarelo Consultoria", telefone: "(62) 9 0000-7425" },
      titulo: "Integração da equipe Ipê Amarelo",
      data: dia(24),
      inicio: "09:00",
      fim: "13:00",
      convidados: 22,
      local: "cliente" as const,
      endereco: "Rua das Cigarras, 140 — Setor Inventado",
      tema: null,
      vezes: 3,
    },
  ];
  for (const contratado of contratados) {
    const ficha = fichaDaDemo(contratado.ficha);
    const conta = paraFichaDeConta(ficha, estados);
    const valor = valorSugeridoDoContratado(conta.preco, contratado.convidados);
    const cobranca = planejarCobrancaDoContratado({
      totalCentavos: valor,
      dataDoEvento: contratado.data,
      hoje: HOJE,
      vezes: contratado.vezes,
    });
    if (!cobranca.ok) {
      throw new Error(`As parcelas do contratado "${contratado.titulo}" não cabem: ${cobranca.erro}`);
    }
    const clienteId = await idDe(
      "insert into clientes (nome, telefone, criado_por) values ($1, $2, $3) returning id",
      [contratado.cliente.nome, contratado.cliente.telefone, usuarioId],
    );
    const venda = await lancarDocumento({
      tipo: "venda",
      data: HOJE,
      hora: "11:00",
      pessoaNome: contratado.cliente.nome,
      clienteId,
      linhas: [
        {
          descricao: descricaoDaVendaDoContratado(contratado.titulo, contratado.data, contratado.convidados),
          categoria: item("sistema:inscricao_oficina").categoriaVenda ?? "Aulas e oficinas",
          valorCentavos: valor,
        },
      ],
      parcelas: cobranca.parcelas.map((parcela) => ({
        vencimento: parcela.vencimento,
        valorCentavos: parcela.valorCentavos,
        forma: "pix" as const,
        pagoEm: null,
      })),
    });
    await cliente.query(
      `insert into eventos (tipo, data, inicio, fim, titulo, vagas, preco_centavos, publico, cliente_id, local, endereco,
         documento_id, ficha_evento_id, copia_da_ficha, tema, criado_por)
       values ('contratado', $1, $2, $3, $4, $5, null, false, $6, $7::local_evento, $8, $9, $10, $11::jsonb, $12, $13)`,
      [
        contratado.data,
        contratado.inicio,
        contratado.fim,
        contratado.titulo,
        contratado.convidados,
        clienteId,
        contratado.local,
        contratado.endereco,
        venda.id,
        ficha.id,
        copiaDoDia(ficha, contratado.convidados, valor),
        contratado.tema,
        usuarioId,
      ],
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Baixa de eventos (quick 261211-jgz, entrega 3 de 4): uma oficina pela ficha que já aconteceu, com presença e
// vendas, e a baixa feita hoje — o material saiu do Estoque (destino `aula`, ligado ao evento) e os custos viraram
// contas a pagar em "Custos de eventos", em aberto, vencendo hoje, ligadas em `despesas_do_evento`. E um aniversário
// contratado que já passou, SEM baixa — aparece em "Falta dar baixa" no Início. A sugestão sai de
// `sugestaoDaBaixa()` (o módulo puro, o mesmo da folha). Nomes e valores inventados.
// ---------------------------------------------------------------------------------------------

async function criarBaixasDeEventos(): Promise<void> {
  const categoriaDosCustos = "@custos_evento";
  // (a) A oficina que aconteceu há 3 dias, com baixa.
  const oficina = fichaDaDemo("Oficina de modelagem");
  const dataDaOficina = dia(-3);
  const titulo = "Oficina de modelagem";
  const preco = oficina.precoPessoaCentavos ?? 0;
  const pessoasDaOficina = [
    { nome: "Helena Brandão", veio: true, paga: true },
    { nome: "Otávio Siqueira", veio: true, paga: true },
    { nome: "Marina Leal", veio: true, paga: true },
    { nome: "Joana Prado", veio: true, paga: true },
    { nome: "Caio Mendonça", veio: true, paga: false },
    { nome: "Lívia Antunes", veio: false, paga: true },
  ];
  const vendidas = pessoasDaOficina.filter((pessoa) => pessoa.paga).length;
  const eventoId = await idDe(
    `insert into eventos (tipo, data, inicio, fim, titulo, vagas, preco_centavos, publico, ficha_evento_id,
       copia_da_ficha, tema, criado_por)
     values ('avulsa', $1, '19:00', '21:30', $2, $3, $4, true, $5, $6::jsonb, $7, $8) returning id`,
    [dataDaOficina, titulo, oficina.vagas, preco, oficina.id, copiaDoDia(oficina, pessoasDaOficina.length, preco * vendidas), "Potes de fermentação", usuarioId],
  );
  for (const [indice, pessoa] of pessoasDaOficina.entries()) {
    const clienteId = await idDe(
      "insert into clientes (nome, telefone, criado_por) values ($1, $2, $3) returning id",
      [pessoa.nome, `(62) 9 0000-75${String(indice + 10)}`, usuarioId],
    );
    const inscricaoId = await idDe(
      `insert into inscricoes (evento_id, cliente_id, tipo, presenca, cobrar, valor_centavos, criado_por)
       values ($1, $2, 'oficina', $3::presenca, true, $4, $5) returning id`,
      [eventoId, clienteId, pessoa.veio ? "veio" : "faltou", preco, usuarioId],
    );
    if (pessoa.paga) {
      const pagoEm = somarDias(dataDaOficina, -(indice + 1));
      const venda = await lancarDocumento({
        tipo: "venda",
        data: pagoEm,
        hora: "12:00",
        pessoaNome: pessoa.nome,
        clienteId,
        linhas: [{ descricao: titulo, categoria: item("sistema:inscricao_oficina").categoriaVenda ?? "Aulas e oficinas", itemId: item("sistema:inscricao_oficina").id, valorCentavos: preco }],
        parcelas: [{ vencimento: pagoEm, valorCentavos: preco, forma: indice % 2 === 0 ? "cartao" : "pix", pagoEm }],
      });
      await cliente.query("update inscricoes set documento_id = $1 where id = $2", [venda.id, inscricaoId]);
    }
  }
  const pessoasQueVieram = pessoasDaOficina.filter((pessoa) => pessoa.veio).length;
  const copia = (await uma<{ copia: Parameters<typeof sugestaoDaBaixa>[0] }>(
    "select copia_da_ficha as copia from eventos where id = $1",
    [eventoId],
  )).copia;
  const sugestao = sugestaoDaBaixa(copia, pessoasQueVieram);
  await cliente.query(
    "update eventos set baixa_em = $1, baixa_por = $2, pessoas_vieram = $3, atualizado_em = $1 where id = $4",
    [momento(HOJE, "09:00"), usuarioId, pessoasQueVieram, eventoId],
  );
  const chaveDoItem = new Map([...itens.entries()].map(([chave, alvo]) => [alvo.id, chave]));
  for (const material of sugestao.materiais) {
    const chave = chaveDoItem.get(material.itemId);
    if (!chave) {
      throw new Error(`O material "${material.nome}" da cópia não está no catálogo da demonstração.`);
    }
    await baixar(chave, material.quantidadeMilesimos, HOJE, "09:00", "aula", {
      nota: notaDaBaixa(titulo, dataDaOficina),
      eventoId,
    });
  }
  const custos = [...sugestao.custos, { descricao: "Lanche da turma", valorCentavos: 4500 }];
  for (const custo of custos) {
    const conta = await lancarDocumento({
      tipo: "despesa",
      data: dataDaOficina,
      hora: "09:00",
      linhas: [
        {
          descricao: descricaoDaContaDoEvento(custo.descricao, titulo, dataDaOficina, 160),
          categoria: categoriaDosCustos,
          valorCentavos: custo.valorCentavos,
        },
      ],
      parcelas: [{ vencimento: HOJE, valorCentavos: custo.valorCentavos, forma: "pix", pagoEm: null }],
    });
    await cliente.query("insert into despesas_do_evento (documento_id, evento_id) values ($1, $2)", [conta.id, eventoId]);
  }

  // (b) O aniversário contratado que já passou e ainda não teve baixa.
  const aniversario = fichaDaDemo("Aniversário infantil — pintura de pecinhas");
  const dataDoAniversario = dia(-6);
  const convidados = 11;
  const tituloDoAniversario = "Aniversário da Bia — 6 anos";
  const valor = valorSugeridoDoContratado(paraFichaDeConta(aniversario, estados).preco, convidados);
  const clienteId = await idDe(
    "insert into clientes (nome, telefone, criado_por) values ($1, $2, $3) returning id",
    ["Fernanda Quintela", "(62) 9 0000-7690", usuarioId],
  );
  const venda = await lancarDocumento({
    tipo: "venda",
    data: somarDias(dataDoAniversario, -20),
    hora: "11:00",
    pessoaNome: "Fernanda Quintela",
    clienteId,
    linhas: [
      {
        descricao: descricaoDaVendaDoContratado(tituloDoAniversario, dataDoAniversario, convidados),
        categoria: item("sistema:inscricao_oficina").categoriaVenda ?? "Aulas e oficinas",
        valorCentavos: valor,
      },
    ],
    parcelas: [
      { vencimento: somarDias(dataDoAniversario, -20), valorCentavos: valor, forma: "pix", pagoEm: somarDias(dataDoAniversario, -20) },
    ],
  });
  await cliente.query(
    `insert into eventos (tipo, data, inicio, fim, titulo, vagas, preco_centavos, publico, cliente_id, local, endereco,
       documento_id, ficha_evento_id, copia_da_ficha, tema, criado_por)
     values ('contratado', $1, '15:00', '18:00', $2, $3, null, false, $4, 'atelie'::local_evento, null, $5, $6, $7::jsonb, $8, $9)`,
    [dataDoAniversario, tituloDoAniversario, convidados, clienteId, venda.id, aniversario.id, copiaDoDia(aniversario, convidados, valor), "Fundo do mar", usuarioId],
  );
}

async function resumo(): Promise<void> {
  const consultas: [string, string][] = [
    ["Produção — ordens", "select count(*) from ordens_producao"],
    ["  aguardando o sinal", "select count(*) from ordens_producao where status = 'aguardando_sinal'"],
    ["  ativas", "select count(*) from ordens_producao where status = 'ativa'"],
    ["  concluídas", "select count(*) from ordens_producao where status = 'concluida'"],
    ["  canceladas", "select count(*) from ordens_producao where status = 'cancelada'"],
    ["  encomenda / casa", "select count(*) filter (where tipo = 'encomenda') || ' / ' || count(*) filter (where tipo = 'casa') from ordens_producao"],
    ["  entrega prometida vencida (abertas)", "select count(*) from ordens_producao where status = 'ativa' and entrega_prometida < (now() at time zone 'America/Sao_Paulo')::date"],
    ["Produção — peças (linhas / unidades)", "select count(*) || ' / ' || coalesce(sum(quantidade + a_mais), 0) from ordem_pecas"],
    ["Produção — linhas de plano (peças planejadas)", "select count(*) || ' (' || count(distinct ordem_peca_id) || ')' from ordem_peca_linhas"],
    ["Portfólio — álbuns no site / fora / fotos", "select (select count(*) from portfolio_albuns where no_site) || ' / ' || (select count(*) from portfolio_albuns where not no_site) || ' / ' || (select count(*) from portfolio_fotos)"],
    ["Combinações — fichas / fotos (com capa escolhida)", "select (select count(*) from combinacoes) || ' / ' || (select count(*) from combinacao_fotos) || ' (' || (select count(capa_foto_id) from combinacoes) || ')'"],
    ["Produção — etapas (feitas / total)", "select count(feita_em) || ' / ' || count(*) from ordem_etapas"],
    ["Fichas de precificação (linha / exclusivas)", "select count(*) filter (where not exclusiva) || ' / ' || count(*) filter (where exclusiva) from fichas_precificacao"],
    ["Orçamentos", "select count(*) || ' (' || string_agg(distinct status::text, ', ') || ')' from orcamentos"],
    ["Fornos / queimas / contagens / vendas de queima", "select (select count(*) from fornos) || ' / ' || (select count(*) from queimas) || ' / ' || (select count(*) from queima_contagens) || ' / ' || (select count(*) from queima_vendas)"],
    ["Manutenções de forno", "select count(*) from manutencoes"],
    ["Catálogo (itens sem chave do sistema)", "select count(*) from itens_catalogo where chave_do_sistema is null"],
    ["Estoque — movimentações", "select count(*) from movimentacoes_estoque"],
    ["Estoque — itens abaixo do mínimo", "select count(*) from (select i.id from itens_catalogo i join movimentacoes_estoque m on m.item_id = i.id where i.estoque_minimo_milesimos > 0 group by i.id, i.estoque_minimo_milesimos having sum(m.quantidade_milesimos) < i.estoque_minimo_milesimos) baixo"],
    ["Esmaltes — com foto / sem foto", "select count(i.foto_arquivo) || ' / ' || count(*) filter (where i.foto_arquivo is null) from itens_catalogo i join categorias c on c.id = i.categoria_compra_id where c.chave_do_sistema = 'esmalte' and i.ativo"],
    ["Fornecedores", "select count(*) from fornecedores"],
    ["Logins avulsos", "select count(*) from logins_avulsos"],
    ["Indicações — no site / escondidas / cliques 30 dias", "select (select count(*) from indicacoes where mostrar_no_site) || ' / ' || (select count(*) from indicacoes where not mostrar_no_site) || ' / ' || (select coalesce(sum(total), 0) from indicacao_cliques where dia > hoje_brasilia() - 30)"],
    ["Agenda — clientes / turmas / alunos", "select (select count(*) from clientes) || ' / ' || (select count(*) from turmas) || ' / ' || (select count(*) from turma_alunos)"],
    ["Agenda — eventos / inscrições / presenças", "select (select count(*) from eventos) || ' / ' || (select count(*) from inscricoes) || ' / ' || (select count(presenca) from inscricoes)"],
    ["Agenda — mensalidades (pagas / total)", "select count(documento_id) || ' / ' || count(*) from mensalidades"],
    ["Agenda — usos livres", "select count(*) from usos_livres"],
    ["Caixa — vendas / despesas", "select count(*) filter (where tipo = 'venda') || ' / ' || count(*) filter (where tipo = 'despesa') from documentos"],
    ["Caixa — parcelas a receber (em aberto)", "select count(*) from parcelas p join documentos d on d.id = p.documento_id where d.tipo = 'venda' and p.pago_em is null"],
    ["Caixa — parcelas a pagar (em aberto)", "select count(*) from parcelas p join documentos d on d.id = p.documento_id where d.tipo = 'despesa' and p.pago_em is null"],
    ["Caixa — contas fixas", "select count(*) from contas_fixas"],
    ["Caixa — vendido nos últimos 30 dias (R$)", "select to_char(coalesce(sum(p.valor_centavos), 0) / 100.0, 'FM999G999D00') from parcelas p join documentos d on d.id = p.documento_id where d.tipo = 'venda' and p.pago_em >= (now() at time zone 'America/Sao_Paulo')::date - 30"],
    ["Agenda — aulas pela ficha / eventos contratados", "select count(*) filter (where tipo = 'avulsa' and ficha_evento_id is not null) || ' / ' || count(*) filter (where tipo::text = 'contratado') from eventos"],
    ["  contratados: parcelas em aberto", "select count(*) from parcelas p join eventos e on e.documento_id = p.documento_id where p.pago_em is null"],
    ["Agenda — eventos com baixa / falta dar baixa", "select count(*) filter (where baixa_em is not null) || ' / ' || count(*) filter (where baixa_em is null and cancelado_em is null and data < (now() at time zone 'America/Sao_Paulo')::date and (tipo::text = 'contratado' or (tipo = 'avulsa' and ficha_evento_id is not null))) from eventos"],
    ["  baixas: saídas do Estoque / contas a pagar", "select (select count(*) from movimentacoes_estoque where evento_id is not null) || ' / ' || (select count(*) from despesas_do_evento)"],
    ["Fichas de evento (ativas) / materiais / outros custos", "select (select count(*) from fichas_evento where arquivada_em is null) || ' / ' || (select count(*) from ficha_evento_materiais) || ' / ' || (select count(*) from ficha_evento_custos)"],
    ["Lembretes (abertos / feitos)", "select count(*) filter (where feito_em is null) || ' / ' || count(*) filter (where feito_em is not null) from lembretes"],
    ["Postagens — com data / ideias / divulgações", "select count(*) filter (where data is not null) || ' / ' || count(*) filter (where data is null) || ' / ' || count(*) filter (where evento_id is not null) from postagens"],
  ];
  console.log("\nResumo do banco depois da semeadura (contado no banco):");
  for (const [rotulo, consulta] of consultas) {
    const linha = await uma<Record<string, unknown>>(consulta);
    console.log(`  ${rotulo.padEnd(48, ".")} ${String(Object.values(linha)[0])}`);
  }
}

// ---------------------------------------------------------------------------------------------
// Principal
// ---------------------------------------------------------------------------------------------

async function bancoTemDadoDeUso(): Promise<string[]> {
  const tabelas = ["ordens_producao", "documentos", "orcamentos", "fornos", "turmas", "clientes", "fornecedores", "movimentacoes_estoque", "lembretes", "fichas_precificacao", "portfolio_albuns", "postagens"];
  const comDado: string[] = [];
  for (const tabela of tabelas) {
    const linha = await uma<{ existe: boolean }>(`select exists (select 1 from ${tabela}) as existe`);
    if (linha.existe) {
      comDado.push(tabela);
    }
  }
  const itensSoltos = await uma<{ existe: boolean }>("select exists (select 1 from itens_catalogo where chave_do_sistema is null) as existe");
  if (itensSoltos.existe) {
    comDado.push("itens_catalogo");
  }
  return comDado;
}

async function main(): Promise<void> {
  const argumentos = process.argv.slice(2);
  const desconhecidos = argumentos.filter((argumento) => argumento !== "--limpar");
  if (desconhecidos.length > 0) {
    console.error(USO);
    console.error(`  - Argumento que este comando não conhece: ${desconhecidos.join(" ")}.`);
    process.exit(1);
  }
  const limpar = argumentos.includes("--limpar");

  console.log(`Semeando a demonstração em ${destinoSemCredenciais(URL_DO_BANCO)} — hoje em Brasília: ${HOJE}.`);
  cliente = new Client({ connectionString: URL_DO_BANCO });
  await cliente.connect();
  let arquivosAntigos: string[] = [];
  let arquivosAntigosDoPortfolio: string[] = [];
  let arquivosAntigosDasIndicacoes: string[] = [];
  let arquivosAntigosDosEsmaltes: string[] = [];
  try {
    await cliente.query("begin");
    // As fotos de combinação que o banco tem agora — se a demonstração nova não as recriar, saem do disco.
    arquivosAntigos = (await linhas<{ arquivo: string }>("select arquivo from combinacao_fotos")).map((linha) => linha.arquivo);
    // Idem para as fotos do portfólio (quick 261213-2vu).
    arquivosAntigosDoPortfolio = (await linhas<{ arquivo: string }>("select arquivo from portfolio_fotos")).map((linha) => linha.arquivo);
    // E as dos materiais (quick 261221-mri) — ANTES da limpeza, que apaga as linhas.
    arquivosAntigosDosEsmaltes = (await linhas<{ arquivo: string }>("select foto_arquivo as arquivo from itens_catalogo where foto_arquivo is not null")).map((linha) => linha.arquivo);
    if (limpar) {
      console.log("Limpando os dados de uso (db/limpeza/limpeza-geral.sql)...");
      await cliente.query(readFileSync(path.join("db", "limpeza", "limpeza-geral.sql"), "utf8"));
    } else {
      const comDado = await bancoTemDadoDeUso();
      if (comDado.length > 0) {
        throw new Recusa(
          `Recusado: o banco já tem dados (${comDado.join(", ")}). Para apagar os dados de uso e semear a demonstração de novo, rode:\n` +
            "  npm run semear-demo -- --limpar",
        );
      }
    }
    await prepararConta();
    await carregarCategorias();
    await prepararConfiguracao();
    await criarCatalogo();
    await porFotosNosEsmaltes();
    await criarFornecedores();
    await criarLogins();
    arquivosAntigosDasIndicacoes = await criarIndicacoesDemo();
    estoqueDePartida();
    await criarAgenda();
    await criarQueimas();
    await criarOrdens();
    agendarOrcamentosSoltos();
    await criarCaixa();
    await criarLembretes();
    console.log(`Gravando a linha do tempo (${tarefas.length} acontecimentos)...`);
    await executarLinhaDoTempo();
    await criarFichasDeEvento();
    await criarEventosPelaFicha();
    await criarBaixasDeEventos();
    await criarPortfolioDemo();
    await criarPostagensDemo();
    await ajustarFichasDaDemo();
    await deixarAcabando();
    await cliente.query("commit");
  } catch (erro) {
    await cliente.query("rollback").catch(() => {});
    await cliente.end();
    if (erro instanceof Recusa) {
      console.error(erro.message);
      process.exit(1);
    }
    throw erro;
  }
  gravarFotosNoDisco(arquivosAntigos);
  gravarFotosDoPortfolioNoDisco(arquivosAntigosDoPortfolio);
  gravarFotosDasIndicacoesNoDisco(arquivosAntigosDasIndicacoes);
  gravarFotosDosEsmaltesNoDisco(arquivosAntigosDosEsmaltes);
  try {
    await resumo();
  } finally {
    await cliente.end();
  }
  console.log(`\nPronto. Rode \`npm run dev\` e entre em http://localhost:3000/gestao com:`);
  console.log(`  e-mail: ${EMAIL_DEMO}`);
  console.log(`  senha:  ${SENHA_DEMO}   (credencial de teste, só neste banco local)`);
  console.log(`Último orçamento do ano: ORC-${contadorOrcamento.ano}-${String(contadorOrcamento.ultimo).padStart(3, "0")}.`);
}

main().catch((erro) => {
  console.error("Falha ao semear a demonstração (nada foi gravado):", erro);
  process.exitCode = 1;
});
