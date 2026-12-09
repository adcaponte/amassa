// As leituras dos logins do Início (quick 261209-fxm, 09/12/2026). SEM a diretiva de Server Action
// (molde de `lib/fornecedores/consultas.ts`): chamadas pelo Server Component do bloco "Informações e
// logins", dentro da página do Início, que já chamou `exigirUsuario()` na primeira linha. Uma
// exportação de arquivo com a diretiva viraria endpoint chamável pelo navegador.
//
// Os valores dos fornecedores são lidos do cadastro a cada visita — nada é copiado para outra tabela.
// Colunas explícitas, sempre. Na janela entre o `implantar` e o `db:migrate` da 0032 (Roteiro 26) a
// coluna `login` e a tabela `logins_avulsos` ainda não existem: esta leitura lança, e o bloco mostra o
// erro SÓ na coluna dos logins.
import { and, eq, isNotNull, or } from "drizzle-orm";

import { db } from "@/db";
import { fornecedores, loginsAvulsos } from "@/db/schema";

import { montarCartoesDeLogin, type CartaoDeLogin } from "./cartoes";

export async function lerLoginsDoInicio(): Promise<CartaoDeLogin[]> {
  const [doCadastro, avulsos] = await Promise.all([
    db
      .select({
        id: fornecedores.id,
        nome: fornecedores.nome,
        site: fornecedores.site,
        login: fornecedores.login,
        ativo: fornecedores.ativo,
      })
      .from(fornecedores)
      .where(and(eq(fornecedores.ativo, true), or(isNotNull(fornecedores.site), isNotNull(fornecedores.login)))),
    db
      .select({
        id: loginsAvulsos.id,
        nome: loginsAvulsos.nome,
        site: loginsAvulsos.site,
        login: loginsAvulsos.login,
      })
      .from(loginsAvulsos),
  ]);
  return montarCartoesDeLogin(doCadastro, avulsos);
}
