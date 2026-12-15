// A leitura de banco das INDICAÇÕES PÚBLICAS (quick 261215-0og, D-04) — a TERCEIRA exceção nomeada da cerca
// `tests/unit/site-isolamento.test.ts` (as outras são `lib/agenda/publico/consultas.ts` e
// `lib/portfolio/publico/consultas.ts`): o grafo de `/indicacoes` e da rota pública da foto pode chegar a `@/db` só
// através deste arquivo. A ESCRITA do contador de cliques mora num arquivo separado
// (`./cliques.ts`, a quarta exceção), para a cerca provar que a página nunca alcança uma escrita. Três regras
// que não se dobram:
//
// 1. SEM a diretiva de Server Action, sem `next/headers`, sem sessão — quem chama é o Server Component de
//    `/indicacoes` (ISR) e a rota pública do byte; nenhum navegador chama isto.
// 2. Só lê indicação com "Mostrar no site" LIGADO (`mostrar_no_site = true`), e só seleciona o que o visitante
//    pode ver: id, título, nota, link, tipo, cupom, o uuid da foto, afiliado e fixada. Nunca datas, a ordem crua
//    ou cliques. A ÚNICA função que devolve o nome do arquivo é `lerFotoPublicaDaIndicacao`, e só para a rota que
//    serve o byte — com o filtro `mostrar_no_site` NA MESMA consulta.
// 3. Nenhum parâmetro do visitante chega aqui sem validar: o id da foto tem forma de uuid conferida antes (aqui
//    e na rota). A página não recebe parâmetro nenhum.
import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { indicacoes } from "@/db/schema";

import { fotoIdDoCaminho, type IndicacaoPublica } from "../regras";

const FORMA_DE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// As indicações VISÍVEIS, na ordem da gestão (D-11: `ordem`, desempate pela mais nova e pelo id).
export async function lerIndicacoesPublicas(): Promise<IndicacaoPublica[]> {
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
    })
    .from(indicacoes)
    .where(eq(indicacoes.mostrarNoSite, true))
    .orderBy(asc(indicacoes.ordem), desc(indicacoes.criadoEm), asc(indicacoes.id));
  return linhas.map(({ fotoCaminho, ...resto }) => ({ ...resto, fotoId: fotoIdDoCaminho(fotoCaminho) }));
}

// D-06: o nome do arquivo de uma foto PÚBLICA — o filtro `mostrar_no_site = true` está na MESMA consulta: foto
// de indicação escondida devolve `null`, igual a foto que não existe. Só a rota do byte chama.
export async function lerFotoPublicaDaIndicacao(fotoId: string): Promise<{ arquivo: string } | null> {
  if (!FORMA_DE_UUID.test(fotoId)) return null;
  const arquivo = `${fotoId.toLowerCase()}.jpg`;
  const [linha] = await db
    .select({ arquivo: indicacoes.fotoCaminho })
    .from(indicacoes)
    .where(and(eq(indicacoes.fotoCaminho, arquivo), eq(indicacoes.mostrarNoSite, true)))
    .limit(1);
  return linha?.arquivo ? { arquivo: linha.arquivo } : null;
}
