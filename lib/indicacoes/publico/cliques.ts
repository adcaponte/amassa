// O CONTADOR DE CLIQUES das indicações (quick 261215-0og, D-05) — a QUARTA exceção nomeada da cerca
// `tests/unit/site-isolamento.test.ts` e a ÚNICA escrita no banco alcançável sem sessão. Vive separada da leitura
// (`./consultas.ts`) para a cerca provar que a página `/indicacoes` nunca alcança uma escrita: só a rota
// `app/api/indicacoes/clique` importa isto. Regras que não se dobram:
//
// 1. SEM a diretiva de Server Action, sem `next/headers`, sem sessão.
// 2. Nada de quem clicou: nem IP, nem user agent, nem referer, nem cookie — só a soma por (indicação, dia).
// 3. Uma instrução só (o D-05): soma 1 em (indicação, `hoje_brasilia()`) SÓ se a indicação existe e está com
//    "Mostrar no site" ligado (o `select … where id = $1 and mostrar_no_site` não devolve linha para escondida ou
//    inexistente — nada é inserido), com o teto de `CLIQUES_POR_DIA_NO_MAXIMO` por dia. O dia vem da função do
//    banco, nunca do relógio do app. A mesma instrução está provada em `scripts/testar-migracoes.mjs`.
import { sql } from "drizzle-orm";

import { db } from "@/db";

import { CLIQUES_POR_DIA_NO_MAXIMO } from "../regras";

// Soma um clique. Devolve `true` se contou (indicação visível) e `false` se não (escondida ou inexistente — a
// rota responde 404 aos dois, igual). O id já chega com forma de uuid conferida pela rota.
export async function somarClique(id: string): Promise<boolean> {
  const resultado = await db.execute(sql`
    insert into indicacao_cliques (indicacao_id, dia, total)
    select id, hoje_brasilia(), 1 from indicacoes where id = ${id}::uuid and mostrar_no_site
    on conflict (indicacao_id, dia)
    do update set total = least(indicacao_cliques.total + 1, ${CLIQUES_POR_DIA_NO_MAXIMO}::integer)
  `);
  return (resultado.rowCount ?? 0) > 0;
}
