// Ponto único de validação das ações do Estoque (CLAUDE.md §Validação): a Server Action valida
// AQUI, no servidor, sempre; a folha no celular pode reusar `textoParaMilesimos` para avisar antes,
// mas isso é conveniência, não segurança. Molde de `lib/anotacoes/esquemas.ts`.
//
// Do cliente chegam SÓ o id do item, o tipo, os TEXTOS de quantidade, de custo e do contado, o
// destino e os vínculos (T-06-03). Área, valor, custo médio, a DIFERENÇA do ajuste (T-06-22) e se o
// item é peça pronta (T-06-23) são decididos no servidor, sob a trava — nunca aceitos daqui.
import { z } from "zod";

import {
  FRASE_ESTOQUE_SEM_CATEGORIA_COMPRA,
  FRASE_ESTOQUE_SEM_UNIDADE,
  type Unidade,
} from "@/lib/cadastros/catalogo";
import { converterQuantidade, converterReaisParaCentavos } from "@/lib/financeiro/dinheiro";

import {
  LIMITE_DO_HISTORICO,
  LIMITE_MAXIMO_DO_HISTORICO,
  PASSO_DO_HISTORICO,
} from "./abas";
import { DESTINOS_DE_SAIDA, ehDestinoDaFolha, type DestinoDeSaida } from "./destinos";
import { codigoValido, normalizarCodigo } from "./categoria-de-material";
import {
  FRASE_CONTADO_VAZIO,
  FRASE_CONTAGEM_DESATUALIZADA,
  FRASE_ACAO_DA_FOTO_INVALIDA,
  FRASE_CODIGO_INVALIDO,
  FRASE_CUSTO_DA_CONTAGEM,
  FRASE_DESTINO_OBRIGATORIO,
  FRASE_ESCOLHA_UMA_FOTO,
  FRASE_ORDEM_FORA_DE_ANDAMENTO,
  FRASE_MINIMO_INVALIDO,
  FRASE_OBSERVACOES_LONGAS,
  FRASE_QUANTIDADE_INVALIDA,
  FRASE_QUANTIDADE_ZERO,
  FRASE_MATERIAL_NAO_EXISTE_MAIS,
  FRASE_TEXTO_INVALIDO,
  FRASE_VINCULO_LONGO,
  LIMITE_DAS_OBSERVACOES,
  LIMITE_DO_VINCULO,
} from "./textos";

export type ResultadoDeMilesimos = { ok: true; milesimos: number } | { ok: false; erro: string };

// "2" → 2000; "0,5" → 500; "2,250" → 2250 — MILÉSIMOS INTEIROS da unidade do item, pela mesma
// conversão de texto do resto do sistema (`converterQuantidade`, vírgula ou ponto, até 3 casas, até
// 999.999). O texto vira inteiro UMA vez, aqui; daí em diante tudo é soma de inteiros (EST-01
// precision: 5 kg − 2 kg dá 3000 milésimos exatos). Zero é recusado com a frase própria do Estoque
// (entrada e saída — o saldo contado, que aceita zero, passa por `contadoParaMilesimos`).
export function textoParaMilesimos(texto: string): ResultadoDeMilesimos {
  const normalizado = texto.replace(/\s/g, "").replace(",", ".");
  if (normalizado === "") {
    return { ok: false, erro: FRASE_QUANTIDADE_INVALIDA };
  }
  const formatoValido = /^\d+(\.\d{1,3})?$/.test(normalizado);
  if (formatoValido && Number(normalizado) === 0) {
    return { ok: false, erro: FRASE_QUANTIDADE_ZERO };
  }
  const conversao = converterQuantidade(normalizado);
  if (!conversao.ok) {
    // Formato certo mas recusado = passou do teto (a frase de `converterQuantidade` diz qual).
    return { ok: false, erro: formatoValido ? conversao.erro : FRASE_QUANTIDADE_INVALIDA };
  }
  return { ok: true, milesimos: Math.round(Number(conversao.quantidade) * 1000) };
}

const esquemaItemId = z.string().uuid(FRASE_MATERIAL_NAO_EXISTE_MAIS);

const esquemaQuantidade = z
  .string({ error: FRASE_QUANTIDADE_INVALIDA })
  .transform((texto, contexto) => {
    const resultado = textoParaMilesimos(texto);
    if (!resultado.ok) {
      contexto.addIssue({ code: "custom", message: resultado.erro });
      return z.NEVER;
    }
    return resultado.milesimos;
  });

// "Quanto custou ao todo" da entrada. Desde a 06.5 (D-04), VAZIO VALE R$ 0 — doação, sobra: o
// material entra de graça e o custo médio a absorve (a lista diz "sem custo"). Ausente (campo que
// não veio) conta como vazio. Texto que não é dinheiro e negativo continuam recusados, com a frase
// de `converterReaisParaCentavos` (T-06.5-21). A peça pronta segue recusando o zero na ação
// (`CustoDaPecaProntaZerado`, EST-21) — e o vazio dela, que agora chega aqui como zero.
const esquemaCusto = z.unknown().transform((valor, contexto) => {
  if (valor === null || valor === undefined) {
    return 0;
  }
  const conversao = converterReaisParaCentavos(typeof valor === "string" ? valor : String(valor));
  if (!conversao.ok) {
    contexto.addIssue({ code: "custom", message: conversao.erro });
    return z.NEVER;
  }
  return conversao.centavos ?? 0;
});

// Só os cinco destinos da folha (D-06): `uso_livre` é gravado apenas pela Agenda, com vínculo — a
// folha do Estoque o recusa aqui, e o `check` do banco recusa a saída `uso_livre` sem `uso_livre_id`.
const esquemaDestino = z
  .unknown()
  .refine((valor): valor is DestinoDeSaida => ehDestinoDaFolha(valor), FRASE_DESTINO_OBRIGATORIO)
  .transform((valor) => valor as DestinoDeSaida);

// O SALDO CONTADO do ajuste (EST-07, D-32): aceita zero — "a prateleira está vazia" é resposta
// válida —, pela variante EXPLÍCITA de `converterQuantidade` (Pitfall 9). Vazio tem frase própria;
// negativo, texto e mais de 3 casas recebem a frase da quantidade.
export function contadoParaMilesimos(texto: string): ResultadoDeMilesimos {
  const normalizado = texto.replace(/\s/g, "").replace(",", ".");
  if (normalizado === "") {
    return { ok: false, erro: FRASE_CONTADO_VAZIO };
  }
  const formatoValido = /^\d+(\.\d{1,3})?$/.test(normalizado);
  const conversao = converterQuantidade(normalizado, { aceitaZero: true });
  if (!conversao.ok) {
    return { ok: false, erro: formatoValido ? conversao.erro : FRASE_QUANTIDADE_INVALIDA };
  }
  return { ok: true, milesimos: Math.round(Number(conversao.quantidade) * 1000) };
}

const esquemaContado = z.string({ error: FRASE_CONTADO_VAZIO }).transform((texto, contexto) => {
  const resultado = contadoParaMilesimos(texto);
  if (!resultado.ok) {
    contexto.addIssue({ code: "custom", message: resultado.erro });
    return z.NEVER;
  }
  return resultado.milesimos;
});

// Texto livre curto (EST-11: turma, "o que aconteceu?", motivo do ajuste): normalizado em NFC,
// aparado, CONTADO EM PONTOS DE CÓDIGO (`[...texto]`, não `.length`, que conta unidades UTF-16 —
// um emoji contaria 2) de 0 a 160; vazio vira nulo. Espelha o `check`
// `movimentacoes_estoque_nota_comprimento` do banco (`length(trim(nota)) between 1 and 160`, que
// conta caracteres), por isso nenhum texto que passa aqui é recusado lá.
const esquemaTextoLivre = z
  .string({ error: FRASE_TEXTO_INVALIDO })
  .nullish()
  .transform((texto, contexto) => {
    if (texto === null || texto === undefined) {
      return null;
    }
    const normalizado = texto.normalize("NFC").trim();
    if (normalizado === "") {
      return null;
    }
    if ([...normalizado].length > LIMITE_DO_VINCULO) {
      contexto.addIssue({ code: "custom", message: FRASE_VINCULO_LONGO });
      return z.NEVER;
    }
    return normalizado;
  });

// A ordem do destino "Consumo em encomenda" (D-15; ordem de produção desde a Fase 06.1): referência
// opcional, por id. "Nenhuma" chega como texto vazio → nulo. Se ela existe e está aguardando o
// sinal ou em andamento é a AÇÃO que confere, dentro da transação (T-06.1-09) — aqui só a forma.
const esquemaEncomendaId = z
  .union([z.literal(""), z.string().uuid(FRASE_ORDEM_FORA_DE_ANDAMENTO)])
  .nullish()
  .transform((valor) => (valor ? valor : null));

const esquemaPorTipo = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("entrada"),
    itemId: esquemaItemId,
    quantidadeTexto: esquemaQuantidade,
    custoTexto: esquemaCusto,
  }),
  z.object({
    tipo: z.literal("saida"),
    itemId: esquemaItemId,
    quantidadeTexto: esquemaQuantidade,
    destino: esquemaDestino,
    turmaTexto: esquemaTextoLivre,
    encomendaId: esquemaEncomendaId,
    oQueAconteceuTexto: esquemaTextoLivre,
  }),
  z.object({
    tipo: z.literal("ajuste"),
    itemId: esquemaItemId,
    contadoTexto: esquemaContado,
    motivoTexto: esquemaTextoLivre,
  }),
]);

// Vínculo que não corresponde ao destino marcado é IGNORADO (a folha preserva o que foi digitado
// em cada destino; só o do destino escolhido vale). A lista de destinos é a de `destinos.ts`.
export const esquemaRegistrarMovimentacao = esquemaPorTipo.transform((dados) => {
  if (dados.tipo !== "saida") {
    return dados;
  }
  const vinculo = DESTINOS_DE_SAIDA.find((destino) => destino.valor === dados.destino)?.vinculo;
  return {
    ...dados,
    turmaTexto: vinculo === "turma" ? dados.turmaTexto : null,
    encomendaId: vinculo === "encomenda" ? dados.encomendaId : null,
    oQueAconteceuTexto: vinculo === "o-que-aconteceu" ? dados.oQueAconteceuTexto : null,
  };
});

export type RegistrarMovimentacaoValidado = z.infer<typeof esquemaRegistrarMovimentacao>;

// ---------------------------------------------------------------------------------------------
// A contagem (plano 06-10). Do cliente chegam SÓ o id, o texto do contado e o texto do custo — o
// MODO (primeira ou conferência) e a diferença são decididos no servidor, sob a trava (T-06-45).
// ---------------------------------------------------------------------------------------------

// "Custou ao todo" da contagem. Vazio vira nulo, e `planejarContagem` (sob a trava) o lê como
// R$ 0 quando a primeira contagem fica positiva — desde a 06.5 o vazio vale R$ 0 também aqui
// (D-04 "no Estoque", UI-D14). Texto inválido e negativo recebem a frase de
// `converterReaisParaCentavos` (T-06.5-21).
const esquemaCustouDaContagem = z
  .string({ error: FRASE_CUSTO_DA_CONTAGEM })
  .nullish()
  .transform((texto, contexto) => {
    if (texto === null || texto === undefined || texto.trim() === "") {
      return null;
    }
    const conversao = converterReaisParaCentavos(texto);
    if (!conversao.ok) {
      contexto.addIssue({ code: "custom", message: conversao.erro });
      return z.NEVER;
    }
    return conversao.centavos;
  });

export const esquemaConfirmarContagem = z
  .object({
    itemId: esquemaItemId,
    // Aceita zero (D-32): "Diga quanto tem na prateleira — pode ser zero." quando vazio.
    contadoTexto: esquemaContado,
    custouTexto: esquemaCustouDaContagem,
    // Revisão WR-03: o saldo contra o qual a TELA calculou a diferença que a pessoa precificou. NÃO
    // decide nada — a diferença e o modo continuam do servidor (T-06-45). Serve só para o servidor
    // recusar um custo digitado para uma diferença que, sob a trava, já é outra.
    saldoEsperadoMilesimos: z
      .number({ error: FRASE_CONTAGEM_DESATUALIZADA })
      .int({ error: FRASE_CONTAGEM_DESATUALIZADA }),
  })
  .transform((dados) => ({
    itemId: dados.itemId,
    contadoMilesimos: dados.contadoTexto,
    custouCentavos: dados.custouTexto,
    saldoEsperadoMilesimos: dados.saldoEsperadoMilesimos,
  }));

export type ConfirmarContagemValidado = z.infer<typeof esquemaConfirmarContagem>;

// ---------------------------------------------------------------------------------------------
// A folha de um material (plano 06-09).
// ---------------------------------------------------------------------------------------------

// O tamanho da página da folha do material: múltiplo de 50, de 50 a 1000 — a mesma regra de
// `limiteDaUrl` (abas.ts) da aba Histórico. Qualquer outra coisa (texto, fração, fora do passo,
// acima do teto) vira 50 em vez de recusar: é um parâmetro de paginação, não um dado do usuário, e
// o teto impede que um pedido forjado leia o livro inteiro de uma vez (T-06-42).
const esquemaLimiteDaFolha = z.unknown().transform((valor) => {
  if (
    typeof valor !== "number" ||
    !Number.isInteger(valor) ||
    valor < LIMITE_DO_HISTORICO ||
    valor > LIMITE_MAXIMO_DO_HISTORICO ||
    valor % PASSO_DO_HISTORICO !== 0
  ) {
    return LIMITE_DO_HISTORICO;
  }
  return valor;
});

export const esquemaLerMaterial = z.object({
  itemId: esquemaItemId,
  limite: esquemaLimiteDaFolha,
});

export type LerMaterialValidado = z.infer<typeof esquemaLerMaterial>;

// ---------------------------------------------------------------------------------------------
// "+ Novo material" e "Editar material" (plano 06-09). O nome, a unidade e a categoria de compra
// NÃO são validados aqui: a ação monta a entrada no formato de `esquemaItem` (Cadastros) e usa a
// fábrica de lá — EST-13 é literal, "a mesma validação do Cadastros", com as mesmas frases. Aqui
// fica só o que o Estoque acrescenta ao item: o mínimo e as observações (D-01).
// ---------------------------------------------------------------------------------------------

const UNIDADES_DO_MATERIAL = ["un", "g", "kg", "ml", "l", "m"] as const satisfies readonly Unidade[];

// Estoque mínimo em milésimos da unidade (EST-02 · boundary): zero ou mais — zero = nunca avisa —,
// até 3 casas, pela variante EXPLÍCITA `aceitaZero` de `converterQuantidade` (Pitfall 9). Vazio
// vale zero (o campo começa em 0; apagá-lo é "sem mínimo"). Negativo, texto e 4 casas: a frase do
// mínimo. O `check itens_catalogo_minimo_nao_negativo` do banco é a última camada.
const esquemaMinimo = z.string({ error: FRASE_MINIMO_INVALIDO }).transform((texto, contexto) => {
  const normalizado = texto.replace(/\s/g, "").replace(",", ".");
  if (normalizado === "") {
    return 0;
  }
  const formatoValido = /^\d+(\.\d{1,3})?$/.test(normalizado);
  const conversao = converterQuantidade(normalizado, { aceitaZero: true });
  if (!conversao.ok) {
    // Formato certo mas recusado = passou do teto (a frase de `converterQuantidade` diz qual).
    contexto.addIssue({
      code: "custom",
      message: formatoValido ? conversao.erro : FRASE_MINIMO_INVALIDO,
    });
    return z.NEVER;
  }
  return Math.round(Number(conversao.quantidade) * 1000);
});

// Observações (EST-02 · encoding): NFC, aparadas, CONTADAS EM PONTOS DE CÓDIGO (`[...texto]` — um
// emoji conta 1, como o `length()` do Postgres) de 0 a 500; vazio vira nulo. Espelha o `check
// itens_catalogo_observacoes_comprimento` (`length(trim(observacoes)) between 1 and 500`).
const esquemaObservacoes = z
  .string({ error: FRASE_TEXTO_INVALIDO })
  .nullish()
  .transform((texto, contexto) => {
    if (texto === null || texto === undefined) {
      return null;
    }
    const normalizado = texto.normalize("NFC").trim();
    if (normalizado === "") {
      return null;
    }
    if ([...normalizado].length > LIMITE_DAS_OBSERVACOES) {
      contexto.addIssue({ code: "custom", message: FRASE_OBSERVACOES_LONGAS });
      return z.NEVER;
    }
    return normalizado;
  });

// O código curto (MA, B07, R40): sem espaço e em maiúsculas (`normalizarCodigo`), de 1 a 6 letras sem
// acento ou dígitos — o `check itens_catalogo_codigo_formato` da 0033 é a última camada. Vazio = sem
// código (nulo). Ausente = não mexe na coluna. O "já é de outro material" é da ação (precisa do banco).
const esquemaCodigo = z
  .string({ error: FRASE_CODIGO_INVALIDO })
  .nullable()
  .transform((texto, contexto) => {
    if (texto === null) {
      return null;
    }
    const codigo = normalizarCodigo(texto);
    if (codigo === "") {
      return null;
    }
    if (!codigoValido(codigo)) {
      contexto.addIssue({ code: "custom", message: FRASE_CODIGO_INVALIDO });
      return z.NEVER;
    }
    return codigo;
  })
  .optional();

export const esquemaNovoMaterial = z.object({
  // Só a FORMA — o conteúdo é de `esquemaItem` (ver `entradaDeItemDoMaterial`).
  nome: z.string({ error: FRASE_TEXTO_INVALIDO }),
  unidade: z.enum(UNIDADES_DO_MATERIAL, { error: FRASE_ESTOQUE_SEM_UNIDADE }).nullable(),
  categoriaCompraId: z.string({ error: FRASE_ESTOQUE_SEM_CATEGORIA_COMPRA }).nullable(),
  minimoTexto: esquemaMinimo,
  observacoesTexto: esquemaObservacoes,
  codigoTexto: esquemaCodigo,
});

export type NovoMaterialValidado = z.infer<typeof esquemaNovoMaterial>;

export const esquemaSalvarMaterial = z.object({
  itemId: esquemaItemId,
  minimoTexto: esquemaMinimo,
  observacoesTexto: esquemaObservacoes,
  codigoTexto: esquemaCodigo,
});

export type SalvarMaterialValidado = z.infer<typeof esquemaSalvarMaterial>;

// ---------------------------------------------------------------------------------------------
// A foto opcional de um material (quick 261221-mri). Aqui só a forma: "é um arquivo com conteúdo". Se os bytes são
// mesmo uma imagem quem diz é `prepararFotoDoMaterial` (foto-do-material.ts), pelos primeiros bytes.
// ---------------------------------------------------------------------------------------------

export function arquivoDeFoto(valor: unknown): File | null {
  return typeof File !== "undefined" && valor instanceof File && valor.size > 0 ? valor : null;
}

// Pôr ou trocar a foto direto na aba Esmaltes (`definirFotoDoMaterial`).
export const esquemaDefinirFoto = z.object({
  itemId: z.string({ error: FRASE_MATERIAL_NAO_EXISTE_MAIS }).uuid(FRASE_MATERIAL_NAO_EXISTE_MAIS),
  arquivo: z.custom<File>((valor) => arquivoDeFoto(valor) !== null, { error: FRASE_ESCOLHA_UMA_FOTO }),
});

// "Tirar foto" direto na aba (`tirarFotoDoMaterial`).
export const esquemaTirarFoto = esquemaDefinirFoto.pick({ itemId: true });

// O que fazer com a foto no envio das folhas de material (D-15): deixar como está, pôr esta no lugar, tirar.
export type FotoDoEnvio = { acao: "manter" } | { acao: "tirar" } | { acao: "trocar"; arquivo: File };

export type EntradaDoMaterial =
  | { ok: true; campos: unknown; foto: FotoDoEnvio }
  | { ok: false; erro: string; campo: "foto" };

// `criarMaterial` e `salvarMaterial` recebem UM argumento: o objeto de sempre — quando ninguém mexeu na foto, e aí
// nada muda — ou um `FormData` com os mesmos campos em texto mais `foto` ("manter", "trocar", "tirar") e
// `arquivo` (um arquivo só atravessa uma Server Action assim). Aqui os dois viram a mesma coisa; os campos seguem
// para os esquemas de cima, com as mesmas frases.
export function lerEntradaDoMaterial(entrada: unknown): EntradaDoMaterial {
  if (!(entrada instanceof FormData)) {
    return { ok: true, campos: entrada, foto: { acao: "manter" } };
  }

  const campos: Record<string, string | null> = {};
  for (const [nome, valor] of entrada.entries()) {
    if (nome !== "foto" && nome !== "arquivo" && typeof valor === "string") campos[nome] = valor;
  }
  // O `FormData` não leva nulo: o seletor sem escolha chega vazio.
  for (const nome of ["unidade", "categoriaCompraId"]) {
    if (campos[nome] === "") campos[nome] = null;
  }

  const acao = entrada.get("foto");
  if (acao === "manter" || acao === "tirar") return { ok: true, campos, foto: { acao } };
  if (acao !== "trocar") return { ok: false, erro: FRASE_ACAO_DA_FOTO_INVALIDA, campo: "foto" };
  const arquivo = arquivoDeFoto(entrada.get("arquivo"));
  if (!arquivo) return { ok: false, erro: FRASE_ESCOLHA_UMA_FOTO, campo: "foto" };
  return { ok: true, campos, foto: { acao, arquivo } };
}

function textoOuVazio(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

function textoOuNulo(valor: unknown): string | null {
  return typeof valor === "string" && valor !== "" ? valor : null;
}

// A entrada do "+ Novo material" no formato EXATO de `esquemaItem` (lib/cadastros/esquemas.ts): o
// item do Estoque é um item do catálogo sem venda (sem categoria de venda, sem preço, fora da venda
// e dos mais usados), com estoque próprio, fora dos atalhos da compra e sem ficha técnica. Lê a
// entrada CRUA com cuidado (ela ainda não passou por Zod nenhum): o que não for texto vira vazio
// ou nulo, e a fábrica do Cadastros devolve a frase dela.
export function entradaDeItemDoMaterial(entradaBruta: unknown) {
  const bruta =
    typeof entradaBruta === "object" && entradaBruta !== null
      ? (entradaBruta as Record<string, unknown>)
      : {};
  return {
    nome: textoOuVazio(bruta.nome),
    categoriaVendaId: null,
    precoTexto: "",
    aparecenaVenda: false,
    atalhoVenda: false,
    controlaEstoque: true,
    atalhoCompra: false,
    unidade: textoOuNulo(bruta.unidade),
    categoriaCompraId: textoOuNulo(bruta.categoriaCompraId),
    ficha: [],
  };
}

// Os campos das duas folhas de material, para o erro voltar para BAIXO do campo certo (UI-D9).
export type CampoDoMaterial =
  | "nome"
  | "unidade"
  | "categoria"
  | "minimo"
  | "observacoes"
  | "codigo"
  | "foto"
  | "geral";

const CAMPO_DO_CAMINHO: Record<string, CampoDoMaterial> = {
  nome: "nome",
  unidade: "unidade",
  categoriaCompraId: "categoria",
  minimoTexto: "minimo",
  observacoesTexto: "observacoes",
  codigoTexto: "codigo",
  foto: "foto",
  arquivo: "foto",
};

// O campo de um problema do Zod: pelo caminho (o nome, o mínimo, as observações) ou, quando a
// regra é de `validarItem` (sem caminho), pela frase do Cadastros.
export function campoDoMaterial(
  caminho: readonly PropertyKey[],
  mensagem: string,
): CampoDoMaterial {
  const primeiro = caminho[0];
  if (typeof primeiro === "string" && primeiro in CAMPO_DO_CAMINHO) {
    return CAMPO_DO_CAMINHO[primeiro];
  }
  if (mensagem === FRASE_ESTOQUE_SEM_UNIDADE) {
    return "unidade";
  }
  if (mensagem === FRASE_ESTOQUE_SEM_CATEGORIA_COMPRA) {
    return "categoria";
  }
  return "geral";
}
