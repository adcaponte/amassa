// Ponto único de validação dos logins avulsos do Início (quick 261209-fxm, 09/12/2026; CLAUDE.md
// §Validação): as ações de `lib/logins/acoes.ts` validam AQUI, no servidor, sempre; a folha só mostra
// o erro embaixo do campo.
//
// Os tetos são os MESMOS dos checks `logins_avulsos_*` da 0032 — mudar um é mudar os dois, no mesmo
// commit. O Zod dá a frase humana; o check é a barreira se o Zod for contornado. Contados em pontos
// de código, como o `length()` do Postgres. Três campos, nenhum de senha: um campo a mais no envio é
// descartado pelo `z.object`.
import { z } from "zod";

import {
  FRASE_LOGIN_LONGO,
  FRASE_LOGIN_NAO_EXISTE,
  FRASE_NOME_LONGO,
  FRASE_NOME_VAZIO,
  FRASE_SITE_LONGO,
  FRASE_SITE_OU_LOGIN,
} from "./textos";

export const TETO_DO_NOME = 120;
export const TETO_DO_SITE = 300;
export const TETO_DO_LOGIN = 160;

function aparar(texto: string): string {
  return texto.normalize("NFC").trim();
}

function caracteres(texto: string): number {
  return [...texto].length;
}

const campoNome = z
  .string({ error: FRASE_NOME_VAZIO })
  .nullish()
  .transform((nome) => aparar(nome ?? ""))
  .refine((nome) => nome.length > 0, { error: FRASE_NOME_VAZIO })
  .refine((nome) => caracteres(nome) <= TETO_DO_NOME, { error: FRASE_NOME_LONGO });

// Texto opcional: vazio, só espaços, nulo ou ausente → `null` (nunca string vazia — o check do banco
// recusa ""); o resto, aparado e dentro do teto. Molde de `lib/fornecedores/esquemas.ts`.
function textoOpcional(teto: number, frase: string) {
  return z
    .string({ error: frase })
    .nullish()
    .transform((texto) => aparar(texto ?? ""))
    .refine((texto) => caracteres(texto) <= teto, { error: frase })
    .transform((texto) => (texto === "" ? null : texto));
}

const campoId = z.uuid({ error: FRASE_LOGIN_NAO_EXISTE });

const baseDoLogin = z.object({
  nome: campoNome,
  site: textoOpcional(TETO_DO_SITE, FRASE_SITE_LONGO),
  login: textoOpcional(TETO_DO_LOGIN, FRASE_LOGIN_LONGO),
});

// A regra "site ou login" (o check `logins_avulsos_site_ou_login`), aplicada aos dois esquemas — o
// Zod 4 recusa `.extend` sobre um objeto já refinado, por isso a base é estendida ANTES e os dois
// refinados por esta mesma função. O erro vai no campo Site (o primeiro dos dois na folha).
function exigirSiteOuLogin<T extends { site: string | null; login: string | null }>(
  dados: T,
  contexto: z.RefinementCtx,
) {
  if (dados.site === null && dados.login === null) {
    contexto.addIssue({ code: "custom", message: FRASE_SITE_OU_LOGIN, path: ["site"] });
  }
}

export const esquemaLoginAvulso = baseDoLogin.superRefine(exigirSiteOuLogin);

export const esquemaEditarLoginAvulso = baseDoLogin.extend({ id: campoId }).superRefine(exigirSiteOuLogin);

export const esquemaRemoverLoginAvulso = z.object({ id: campoId });

export type LoginAvulsoValidado = z.infer<typeof esquemaLoginAvulso>;

// As chaves do formulário — a folha usa para pôr o erro embaixo do campo certo.
export type CampoDoLogin = keyof z.input<typeof baseDoLogin>;
