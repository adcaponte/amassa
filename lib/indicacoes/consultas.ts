// Leituras das INDICAÇÕES na GESTÃO (quick 261215-0og) — sem diretiva: nada aqui é Server Action (quem chama é
// Server Component, rota ou ação que já autorizou). A regra (loja, tipos, números) mora em `./regras.ts`. O NOME
// do arquivo da foto só sai daqui para a rota da gestão que serve o byte (`obterFotoDaIndicacaoParaLeitura`). A
// leitura do SITE é outra, mais estreita: `./publico/consultas.ts`.
import { asc, desc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { indicacaoCliques, indicacoes } from "@/db/schema";

import { fotoIdDoCaminho, reconhecerLoja, type Loja } from "./regras";

const FORMA_DE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Uma linha da lista da gestão.
export type IndicacaoNaGestao = {
  id: string;
  titulo: string;
  nota: string | null;
  url: string;
  tipo: string;
  cupom: string | null;
  fotoId: string | null;
  afiliado: boolean;
  fixada: boolean;
  mostrarNoSite: boolean;
  loja: Loja | null;
  // D-05: a soma dos últimos 30 dias (hoje e os 29 anteriores, pelo `hoje_brasilia()` do banco) e a de sempre
  // (o que a confirmação da remoção diz que se perde).
  cliques30: number;
  cliquesTotal: number;
};

// Todas as indicações, na ordem da lista (D-11: `ordem`, desempate pela mais nova e pelo id), com os cliques.
export async function listarIndicacoesDaGestao(): Promise<IndicacaoNaGestao[]> {
  const somas = db
    .select({
      indicacaoId: indicacaoCliques.indicacaoId,
      cliques30: sql<number>`coalesce(sum(${indicacaoCliques.total}) filter (where ${indicacaoCliques.dia} > hoje_brasilia() - 30), 0)::int`.as(
        "cliques30",
      ),
      cliquesTotal: sql<number>`coalesce(sum(${indicacaoCliques.total}), 0)::int`.as("cliques_total"),
    })
    .from(indicacaoCliques)
    .groupBy(indicacaoCliques.indicacaoId)
    .as("somas");

  const linhas = await db
    .select({
      id: indicacoes.id,
      titulo: indicacoes.titulo,
      nota: indicacoes.nota,
      url: indicacoes.url,
      tipo: indicacoes.tipo,
      cupom: indicacoes.cupom,
      fotoCaminho: indicacoes.fotoCaminho,
      afiliado: indicacoes.afiliado,
      fixada: indicacoes.fixada,
      mostrarNoSite: indicacoes.mostrarNoSite,
      cliques30: sql<number>`coalesce(${somas.cliques30}, 0)::int`,
      cliquesTotal: sql<number>`coalesce(${somas.cliquesTotal}, 0)::int`,
    })
    .from(indicacoes)
    .leftJoin(somas, eq(somas.indicacaoId, indicacoes.id))
    .orderBy(asc(indicacoes.ordem), desc(indicacoes.criadoEm), asc(indicacoes.id));

  return linhas.map(({ fotoCaminho, ...resto }) => ({
    ...resto,
    fotoId: fotoIdDoCaminho(fotoCaminho),
    loja: reconhecerLoja(resto.url),
    cliques30: Number(resto.cliques30),
    cliquesTotal: Number(resto.cliquesTotal),
  }));
}

// Os tipos já usados (D-01), para a lista do formulário e para `normalizarTipo`.
export async function tiposUsados(): Promise<string[]> {
  const linhas = await db.selectDistinct({ tipo: indicacoes.tipo }).from(indicacoes);
  return linhas.map((linha) => linha.tipo);
}

// O nome do arquivo de QUALQUER foto de indicação (escondida ou não) — só a rota da gestão, atrás de sessão.
export async function obterFotoDaIndicacaoParaLeitura(fotoId: string): Promise<{ arquivo: string } | null> {
  if (!FORMA_DE_UUID.test(fotoId)) return null;
  const arquivo = `${fotoId.toLowerCase()}.jpg`;
  const [linha] = await db
    .select({ arquivo: indicacoes.fotoCaminho })
    .from(indicacoes)
    .where(eq(indicacoes.fotoCaminho, arquivo))
    .limit(1);
  return linha?.arquivo ? { arquivo: linha.arquivo } : null;
}
