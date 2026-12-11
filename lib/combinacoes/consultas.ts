// Leituras das Combinações (quick 261211-1tx) — sem diretiva: nada aqui é Server Action (quem chama é
// Server Component, rota ou ação que já autorizou). As regras (código, capa, irmãs, ordem) moram em
// `./regras.ts`; estas funções só carregam o que ela precisa. O NOME do arquivo em disco só sai daqui
// para a rota que serve o byte (`obterFotoDeCombinacaoParaLeitura`).
import { and, desc, eq, isNotNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@/db";
import { combinacaoFotos, combinacoes, itensCatalogo, ordensProducao } from "@/db/schema";

import {
  capaDaCombinacao,
  codigoDaCombinacao,
  combinacoesIrmas,
  fotosDaMaisNova,
  nomesDaCombinacao,
  ordenarCombinacoes,
  type ItemDaCombinacao,
} from "./regras";

const FORMA_DE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Um card da grade "Combinações".
export type CartaoDeCombinacao = {
  id: string;
  argila: ItemDaCombinacao;
  esmalte: ItemDaCombinacao;
  codigo: string;
  nomes: string;
  // A foto da capa já resolvida (marcada ou a mais recente); `null` = ficha sem foto.
  capaFotoId: string | null;
};

type LinhaDaFicha = {
  id: string;
  capaFotoId: string | null;
  observacoes: string | null;
  argilaId: string;
  argilaNome: string;
  argilaCodigo: string | null;
  esmalteId: string;
  esmalteNome: string;
  esmalteCodigo: string | null;
};

function lerFichas(filtro?: { id?: string }) {
  const argila = alias(itensCatalogo, "argila_da_combinacao");
  const esmalte = alias(itensCatalogo, "esmalte_da_combinacao");
  const consulta = db
    .select({
      id: combinacoes.id,
      capaFotoId: combinacoes.capaFotoId,
      observacoes: combinacoes.observacoes,
      argilaId: argila.id,
      argilaNome: argila.nome,
      argilaCodigo: argila.codigo,
      esmalteId: esmalte.id,
      esmalteNome: esmalte.nome,
      esmalteCodigo: esmalte.codigo,
    })
    .from(combinacoes)
    .innerJoin(argila, eq(argila.id, combinacoes.argilaItemId))
    .innerJoin(esmalte, eq(esmalte.id, combinacoes.esmalteItemId));
  return filtro?.id ? consulta.where(eq(combinacoes.id, filtro.id)) : consulta;
}

function itens(linha: LinhaDaFicha): { argila: ItemDaCombinacao; esmalte: ItemDaCombinacao } {
  return {
    argila: { id: linha.argilaId, nome: linha.argilaNome, codigo: linha.argilaCodigo },
    esmalte: { id: linha.esmalteId, nome: linha.esmalteNome, codigo: linha.esmalteCodigo },
  };
}

// Todas as combinações com ficha, na ordem das argilas e dos esmaltes, com a capa resolvida. As fotos
// entram só como (id, momento) para a regra da capa — nada de contagem na tela (decisão do Theo).
export async function listarCombinacoes(): Promise<CartaoDeCombinacao[]> {
  const [fichas, fotos] = await Promise.all([
    lerFichas(),
    db
      .select({ id: combinacaoFotos.id, combinacaoId: combinacaoFotos.combinacaoId, criadoEm: combinacaoFotos.criadoEm })
      .from(combinacaoFotos),
  ]);
  const fotosPorFicha = new Map<string, { id: string; criadoEm: Date }[]>();
  for (const foto of fotos) {
    const lista = fotosPorFicha.get(foto.combinacaoId);
    if (lista) lista.push(foto);
    else fotosPorFicha.set(foto.combinacaoId, [foto]);
  }
  return ordenarCombinacoes(
    fichas.map((ficha) => {
      const { argila, esmalte } = itens(ficha);
      return {
        id: ficha.id,
        argila,
        esmalte,
        codigo: codigoDaCombinacao(argila, esmalte),
        nomes: nomesDaCombinacao(argila, esmalte),
        capaFotoId: capaDaCombinacao(fotosPorFicha.get(ficha.id) ?? [], ficha.capaFotoId)?.id ?? null,
      };
    }),
  );
}

// Uma foto na ficha.
export type FotoDaFicha = {
  id: string;
  criadoEm: string;
  observacao: string | null;
  descricaoPeca: string;
  ordem: { id: string; numero: number; nome: string };
};

export type FichaDaCombinacao = CartaoDeCombinacao & {
  observacoes: string | null;
  // A capa escolhida pelo Theo, se ainda existe (o selo "Capa" mostra a resolvida, `capaFotoId`).
  capaEscolhidaId: string | null;
  fotos: FotoDaFicha[];
  irmas: CartaoDeCombinacao[];
};

// A ficha inteira: fotos da mais nova para a mais antiga e as irmãs (o mesmo esmalte em outras argilas,
// só as que existem). `null` se o id não tem forma de uuid ou não existe.
export async function obterCombinacao(id: string): Promise<FichaDaCombinacao | null> {
  if (!FORMA_DE_UUID.test(id)) {
    return null;
  }
  const [ficha] = await lerFichas({ id });
  if (!ficha) {
    return null;
  }
  const { argila, esmalte } = itens(ficha);
  const [fotos, todas] = await Promise.all([
    db
      .select({
        id: combinacaoFotos.id,
        criadoEm: combinacaoFotos.criadoEm,
        observacao: combinacaoFotos.observacao,
        descricaoPeca: combinacaoFotos.descricaoPeca,
        ordemId: ordensProducao.id,
        ordemNumero: ordensProducao.numero,
        ordemNome: ordensProducao.nome,
      })
      .from(combinacaoFotos)
      .innerJoin(ordensProducao, eq(ordensProducao.id, combinacaoFotos.ordemId))
      .where(eq(combinacaoFotos.combinacaoId, id))
      .orderBy(desc(combinacaoFotos.criadoEm), desc(combinacaoFotos.id)),
    listarCombinacoes(),
  ]);
  const ordenadas = fotosDaMaisNova(fotos);
  const capa = capaDaCombinacao(ordenadas, ficha.capaFotoId);
  const atual = { id: ficha.id, argila, esmalte };
  return {
    id: ficha.id,
    argila,
    esmalte,
    codigo: codigoDaCombinacao(argila, esmalte),
    nomes: nomesDaCombinacao(argila, esmalte),
    capaFotoId: capa?.id ?? null,
    capaEscolhidaId: ordenadas.some((foto) => foto.id === ficha.capaFotoId) ? ficha.capaFotoId : null,
    observacoes: ficha.observacoes,
    fotos: ordenadas.map((foto) => ({
      id: foto.id,
      criadoEm: foto.criadoEm.toISOString(),
      observacao: foto.observacao,
      descricaoPeca: foto.descricaoPeca,
      ordem: { id: foto.ordemId, numero: foto.ordemNumero, nome: foto.ordemNome },
    })),
    irmas: combinacoesIrmas(todas, atual),
  };
}

// Uma foto de uma linha do plano, no que a folha "Fotos" da ordem mostra. `codigo` é o da combinação em
// que a foto foi guardada — pode não ser o par atual da linha, se o plano mudou depois.
export type FotoDaLinha = {
  id: string;
  criadoEm: string;
  observacao: string | null;
  combinacaoId: string;
  codigo: string;
};

export type FotosDaOrdem = {
  porLinha: Record<string, FotoDaLinha[]>;
  // A ficha que já existe para cada par argila + esmalte das linhas ("argilaId|esmalteId" → id) — o link
  // "Abrir a ficha" da folha.
  fichaPorPar: Record<string, string>;
};

export function chaveDoPar(argilaId: string, esmalteId: string): string {
  return `${argilaId}|${esmalteId}`;
}

// As fotos das linhas de uma ordem, por linha, da mais nova para a mais antiga; e as fichas dos pares que
// as linhas usam hoje. Foto cuja linha saiu do plano (`set null`) não aparece aqui — continua na ficha.
export async function fotosDaOrdem(
  ordemId: string,
  pares: readonly { argilaId: string; esmalteId: string }[],
): Promise<FotosDaOrdem> {
  const argila = alias(itensCatalogo, "argila_da_foto");
  const esmalte = alias(itensCatalogo, "esmalte_da_foto");
  const [fotos, fichas] = await Promise.all([
    db
      .select({
        id: combinacaoFotos.id,
        linhaId: combinacaoFotos.ordemPecaLinhaId,
        criadoEm: combinacaoFotos.criadoEm,
        observacao: combinacaoFotos.observacao,
        combinacaoId: combinacaoFotos.combinacaoId,
        argilaNome: argila.nome,
        argilaCodigo: argila.codigo,
        esmalteNome: esmalte.nome,
        esmalteCodigo: esmalte.codigo,
      })
      .from(combinacaoFotos)
      .innerJoin(combinacoes, eq(combinacoes.id, combinacaoFotos.combinacaoId))
      .innerJoin(argila, eq(argila.id, combinacoes.argilaItemId))
      .innerJoin(esmalte, eq(esmalte.id, combinacoes.esmalteItemId))
      .where(and(eq(combinacaoFotos.ordemId, ordemId), isNotNull(combinacaoFotos.ordemPecaLinhaId)))
      .orderBy(desc(combinacaoFotos.criadoEm), desc(combinacaoFotos.id)),
    pares.length === 0
      ? Promise.resolve([] as { id: string; argilaId: string; esmalteId: string }[])
      : db
          .select({ id: combinacoes.id, argilaId: combinacoes.argilaItemId, esmalteId: combinacoes.esmalteItemId })
          .from(combinacoes)
          .where(
            or(
              ...pares.map((par) =>
                and(eq(combinacoes.argilaItemId, par.argilaId), eq(combinacoes.esmalteItemId, par.esmalteId)),
              ),
            ),
          ),
  ]);
  const porLinha: Record<string, FotoDaLinha[]> = {};
  for (const foto of fotos) {
    if (foto.linhaId === null) continue;
    const item: FotoDaLinha = {
      id: foto.id,
      criadoEm: foto.criadoEm.toISOString(),
      observacao: foto.observacao,
      combinacaoId: foto.combinacaoId,
      codigo: codigoDaCombinacao(
        { nome: foto.argilaNome, codigo: foto.argilaCodigo },
        { nome: foto.esmalteNome, codigo: foto.esmalteCodigo },
      ),
    };
    (porLinha[foto.linhaId] ??= []).push(item);
  }
  const fichaPorPar: Record<string, string> = {};
  for (const ficha of fichas) {
    fichaPorPar[chaveDoPar(ficha.argilaId, ficha.esmalteId)] = ficha.id;
  }
  return { porLinha, fichaPorPar };
}

// Só o que a rota do byte precisa — o nome do arquivo gravado pelo servidor.
export async function obterFotoDeCombinacaoParaLeitura(id: string): Promise<{ arquivo: string } | null> {
  const [foto] = await db
    .select({ arquivo: combinacaoFotos.arquivo })
    .from(combinacaoFotos)
    .where(eq(combinacaoFotos.id, id))
    .limit(1);
  return foto ?? null;
}
