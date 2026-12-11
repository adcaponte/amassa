// Leituras das fichas de evento (quick 261211-fa2). Sem diretiva — não são Server Actions: chamadas só por
// Server Components que já chamaram `exigirUsuario()` na primeira linha (a aba Fichas da Agenda e as
// páginas do editor). Três consultas casadas por Map — nunca uma consulta por ficha.
import { asc, desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import { fichaEventoCustos, fichaEventoMateriais, fichasEvento, itensCatalogo } from "@/db/schema";
import type { Unidade } from "@/lib/cadastros/catalogo";

import type { BaseDoCusto, MeioEstimado, ModeloDePrecoDaFicha, TipoDeFichaEvento } from "./ficha-evento";

export type MaterialDaFicha = {
  itemId: string;
  // Do catálogo, para o editor mostrar a linha antes de a lista do Estoque chegar.
  nome: string;
  codigo: string | null;
  unidade: Unidade;
  quantidadeMilesimos: number;
  duravel: boolean;
  usos: number | null;
};

export type CustoDaFicha = {
  descricao: string;
  valorCentavos: number;
  base: BaseDoCusto;
};

export type FichaEvento = {
  id: string;
  nome: string;
  tipo: TipoDeFichaEvento;
  vagas: number;
  observacao: string | null;
  modeloPreco: ModeloDePrecoDaFicha;
  precoPessoaCentavos: number | null;
  minimoPessoas: number | null;
  pacoteCentavos: number | null;
  pacoteAtePessoas: number | null;
  extraPessoaCentavos: number | null;
  meioEstimado: MeioEstimado;
  // ISO; `null` = ativa.
  arquivadaEm: string | null;
  materiais: MaterialDaFicha[];
  custos: CustoDaFicha[];
};

const colunasDaFicha = {
  id: fichasEvento.id,
  nome: fichasEvento.nome,
  tipo: fichasEvento.tipo,
  vagas: fichasEvento.vagas,
  observacao: fichasEvento.observacao,
  modeloPreco: fichasEvento.modeloPreco,
  precoPessoaCentavos: fichasEvento.precoPessoaCentavos,
  minimoPessoas: fichasEvento.minimoPessoas,
  pacoteCentavos: fichasEvento.pacoteCentavos,
  pacoteAtePessoas: fichasEvento.pacoteAtePessoas,
  extraPessoaCentavos: fichasEvento.extraPessoaCentavos,
  meioEstimado: fichasEvento.meioEstimado,
  arquivadaEm: fichasEvento.arquivadaEm,
};

function selecionarFichas() {
  return db.select(colunasDaFicha).from(fichasEvento);
}

type LinhaDaFicha = Awaited<ReturnType<typeof selecionarFichas>>[number];

async function completarFichas(linhas: readonly LinhaDaFicha[]): Promise<FichaEvento[]> {
  if (linhas.length === 0) {
    return [];
  }
  const ids = linhas.map((linha) => linha.id);
  const [materiais, custos] = await Promise.all([
    db
      .select({
        fichaId: fichaEventoMateriais.fichaEventoId,
        itemId: fichaEventoMateriais.itemId,
        nome: itensCatalogo.nome,
        codigo: itensCatalogo.codigo,
        unidade: itensCatalogo.unidade,
        quantidadeMilesimos: fichaEventoMateriais.quantidadeMilesimos,
        duravel: fichaEventoMateriais.duravel,
        usos: fichaEventoMateriais.usos,
      })
      .from(fichaEventoMateriais)
      .innerJoin(itensCatalogo, eq(itensCatalogo.id, fichaEventoMateriais.itemId))
      .where(inArray(fichaEventoMateriais.fichaEventoId, ids))
      .orderBy(asc(fichaEventoMateriais.fichaEventoId), asc(fichaEventoMateriais.posicao)),
    db
      .select({
        fichaId: fichaEventoCustos.fichaEventoId,
        descricao: fichaEventoCustos.descricao,
        valorCentavos: fichaEventoCustos.valorCentavos,
        base: fichaEventoCustos.base,
      })
      .from(fichaEventoCustos)
      .where(inArray(fichaEventoCustos.fichaEventoId, ids))
      .orderBy(asc(fichaEventoCustos.fichaEventoId), asc(fichaEventoCustos.posicao)),
  ]);

  const materiaisPorFicha = new Map<string, MaterialDaFicha[]>();
  for (const { fichaId, ...material } of materiais) {
    const daFicha = materiaisPorFicha.get(fichaId) ?? [];
    // Item com estoque sempre tem unidade (check de `itens_catalogo`); o "un" só satisfaz o tipo.
    daFicha.push({ ...material, unidade: material.unidade ?? "un" });
    materiaisPorFicha.set(fichaId, daFicha);
  }
  const custosPorFicha = new Map<string, CustoDaFicha[]>();
  for (const { fichaId, ...custo } of custos) {
    const daFicha = custosPorFicha.get(fichaId) ?? [];
    daFicha.push(custo);
    custosPorFicha.set(fichaId, daFicha);
  }

  return linhas.map(({ arquivadaEm, ...linha }) => ({
    ...linha,
    arquivadaEm: arquivadaEm ? arquivadaEm.toISOString() : null,
    materiais: materiaisPorFicha.get(linha.id) ?? [],
    custos: custosPorFicha.get(linha.id) ?? [],
  }));
}

// Todas as fichas — ativas e arquivadas (a tela separa) — pelo nome; as arquivadas, da mais recente.
export async function listarFichasEvento(): Promise<FichaEvento[]> {
  const linhas = await selecionarFichas().orderBy(asc(fichasEvento.nome), desc(fichasEvento.criadoEm));
  return completarFichas(linhas);
}

export async function obterFichaEvento(id: string): Promise<FichaEvento | null> {
  const linhas = await selecionarFichas().where(eq(fichasEvento.id, id)).limit(1);
  const [ficha] = await completarFichas(linhas);
  return ficha ?? null;
}
