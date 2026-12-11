// Validação das ações das fichas de evento (quick 261211-fa2; CLAUDE.md §Validação): a Server Action
// valida AQUI, no servidor, sempre. O editor converte texto em centavos e milésimos no cliente por
// conveniência; o que chega é conferido de novo. As faixas espelham os checks da migração 0037.
import { z } from "zod";

import {
  BASES_DE_CUSTO,
  LIMITE_DE_PESSOAS,
  MEIOS_ESTIMADOS,
  TIPOS_DE_FICHA_EVENTO,
} from "./ficha-evento";
import {
  FRASE_BASE_DO_CUSTO,
  FRASE_CUSTOS_DEMAIS,
  FRASE_DESCRICAO_DO_CUSTO,
  FRASE_EXTRA_POR_PESSOA,
  FRASE_FALHA_AO_SALVAR_FICHA,
  FRASE_FICHA_NAO_EXISTE,
  FRASE_ITEM_REPETIDO,
  FRASE_MATERIAIS_DEMAIS,
  FRASE_MATERIAL_FORA_DO_ESTOQUE,
  FRASE_MEIO_ESTIMADO,
  FRASE_MINIMO_DE_PESSOAS,
  FRASE_MINIMO_PASSA_DAS_VAGAS,
  FRASE_NOME_DA_FICHA,
  FRASE_OBSERVACAO_LONGA,
  FRASE_PACOTE_ATE,
  FRASE_PACOTE_DA_FICHA,
  FRASE_PACOTE_PASSA_DAS_VAGAS,
  FRASE_PRECO_POR_PESSOA_DA_FICHA,
  FRASE_QUANTIDADE_DA_LINHA,
  FRASE_TIPO_DA_FICHA,
  FRASE_USOS_DA_LINHA,
  FRASE_VAGAS_DA_FICHA,
  FRASE_VALOR_DO_CUSTO,
} from "./textos-fichas";

export const DINHEIRO_MAXIMO_CENTAVOS = 1_000_000_000;
export const QUANTIDADE_MAXIMA_MILESIMOS = 999_999_000;
export const USOS_MINIMOS = 2;
export const USOS_MAXIMOS = 100_000;
export const MATERIAIS_MAXIMOS = 30;
export const CUSTOS_MAXIMOS = 20;

const inteiro = (minimo: number, maximo: number, frase: string) =>
  z.number({ error: frase }).int({ error: frase }).min(minimo, { error: frase }).max(maximo, { error: frase });

const textoAparado = (maximo: number, frase: string) =>
  z
    .string({ error: frase })
    .transform((texto) => texto.trim())
    .pipe(z.string().min(1, { error: frase }).max(maximo, { error: frase }));

const precoPorPessoa = z.object({
  modelo: z.literal("por_pessoa"),
  precoPessoaCentavos: inteiro(1, DINHEIRO_MAXIMO_CENTAVOS, FRASE_PRECO_POR_PESSOA_DA_FICHA),
  minimoPessoas: inteiro(1, LIMITE_DE_PESSOAS, FRASE_MINIMO_DE_PESSOAS).nullable(),
});

const precoPacote = z.object({
  modelo: z.literal("pacote"),
  pacoteCentavos: inteiro(1, DINHEIRO_MAXIMO_CENTAVOS, FRASE_PACOTE_DA_FICHA),
  pacoteAtePessoas: inteiro(1, LIMITE_DE_PESSOAS, FRASE_PACOTE_ATE),
  extraPessoaCentavos: inteiro(0, DINHEIRO_MAXIMO_CENTAVOS, FRASE_EXTRA_POR_PESSOA),
});

const linhaDeMaterial = z.object({
  itemId: z.uuid({ error: FRASE_MATERIAL_FORA_DO_ESTOQUE }),
  quantidadeMilesimos: inteiro(1, QUANTIDADE_MAXIMA_MILESIMOS, FRASE_QUANTIDADE_DA_LINHA),
  duravel: z.boolean({ error: FRASE_USOS_DA_LINHA }),
  usos: inteiro(USOS_MINIMOS, USOS_MAXIMOS, FRASE_USOS_DA_LINHA).nullable(),
});

const linhaDeCusto = z.object({
  descricao: textoAparado(120, FRASE_DESCRICAO_DO_CUSTO),
  valorCentavos: inteiro(1, DINHEIRO_MAXIMO_CENTAVOS, FRASE_VALOR_DO_CUSTO),
  base: z.enum(BASES_DE_CUSTO, { error: FRASE_BASE_DO_CUSTO }),
});

// Vazia (ou só espaço) vira `null` — o check do banco recusa texto em branco.
const observacao = z
  .string({ error: FRASE_OBSERVACAO_LONGA })
  .nullable()
  .transform((texto) => {
    const aparado = texto?.trim() ?? "";
    return aparado === "" ? null : aparado;
  })
  .pipe(z.string().max(500, { error: FRASE_OBSERVACAO_LONGA }).nullable());

export const esquemaSalvarFichaEvento = z
  .object({
    id: z.uuid({ error: FRASE_FICHA_NAO_EXISTE }).optional(),
    nome: textoAparado(120, FRASE_NOME_DA_FICHA),
    tipo: z.enum(TIPOS_DE_FICHA_EVENTO, { error: FRASE_TIPO_DA_FICHA }),
    vagas: inteiro(1, LIMITE_DE_PESSOAS, FRASE_VAGAS_DA_FICHA),
    preco: z.discriminatedUnion("modelo", [precoPorPessoa, precoPacote], { error: FRASE_FALHA_AO_SALVAR_FICHA }),
    materiais: z.array(linhaDeMaterial, { error: FRASE_FALHA_AO_SALVAR_FICHA }).max(MATERIAIS_MAXIMOS, {
      error: FRASE_MATERIAIS_DEMAIS,
    }),
    custos: z.array(linhaDeCusto, { error: FRASE_FALHA_AO_SALVAR_FICHA }).max(CUSTOS_MAXIMOS, {
      error: FRASE_CUSTOS_DEMAIS,
    }),
    meioEstimado: z.enum(MEIOS_ESTIMADOS, { error: FRASE_MEIO_ESTIMADO }),
    observacao,
  })
  .superRefine((dados, contexto) => {
    // O Zod 4 pode rodar este refinamento com um campo já recusado: só compara o que é legível.
    if (!dados.preco || !Array.isArray(dados.materiais)) {
      return;
    }
    if (dados.preco.modelo === "por_pessoa" && dados.preco.minimoPessoas !== null && dados.preco.minimoPessoas > dados.vagas) {
      contexto.addIssue({ code: "custom", path: ["preco", "minimoPessoas"], message: FRASE_MINIMO_PASSA_DAS_VAGAS });
    }
    if (dados.preco.modelo === "pacote" && dados.preco.pacoteAtePessoas > dados.vagas) {
      contexto.addIssue({ code: "custom", path: ["preco", "pacoteAtePessoas"], message: FRASE_PACOTE_PASSA_DAS_VAGAS });
    }
    const vistos = new Set<string>();
    dados.materiais.forEach((linha, indice) => {
      if (!linha || typeof linha.itemId !== "string") {
        return;
      }
      // Durável ⇔ número de usos (o check `ficha_evento_materiais_duravel_com_usos`).
      if (linha.duravel !== (linha.usos !== null)) {
        contexto.addIssue({ code: "custom", path: ["materiais", indice, "usos"], message: FRASE_USOS_DA_LINHA });
      }
      if (vistos.has(linha.itemId)) {
        contexto.addIssue({ code: "custom", path: ["materiais", indice, "itemId"], message: FRASE_ITEM_REPETIDO });
      }
      vistos.add(linha.itemId);
    });
  });

export type EntradaSalvarFichaEvento = z.input<typeof esquemaSalvarFichaEvento>;
export type SalvarFichaEventoValidado = z.infer<typeof esquemaSalvarFichaEvento>;

export const esquemaIdDaFichaEvento = z.object({
  id: z.uuid({ error: FRASE_FICHA_NAO_EXISTE }),
});

// O caminho do problema como chave de campo do editor: "nome", "preco.minimoPessoas",
// "materiais.2.usos". A primeira frase de cada campo.
export function errosDaFichaPorCampo(
  problemas: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const problema of problemas) {
    const chave = problema.path.map((parte) => String(parte)).join(".");
    if (chave !== "" && !(chave in campos)) {
      campos[chave] = problema.message;
    }
  }
  return campos;
}
