// Auxiliar de teste das fichas de evento (quick 261211-fa2): semeia o material com custo médio conhecido e,
// para o caso de arquivar/apagar, uma ficha pronta — direto no banco de teste, pelo cliente `pg` (molde de
// `semear-estoque.ts`). Nomes sempre inventados, com prefixo `[e2e]` — nenhum dado real no repositório.
import { Client } from "pg";

import { garantirTaxaDeTeste } from "./semear-financeiro";
import { semearMaterial, semearMovimentacoesEmMassa } from "./semear-estoque";

async function comCliente<T>(operacao: (cliente: Client) => Promise<T>): Promise<T> {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL_TESTE });
  await cliente.connect();
  try {
    return await operacao(cliente);
  } finally {
    await cliente.end();
  }
}

// Um material em "Material de aula" ("un") com 20 entradas de 1 un a R$ 1,00 — custo médio 100 c/un — e a
// taxa do cartão de teste (350 pontos-base). Devolve o id do item.
export async function semearMaterialDeAula(nome: string): Promise<string> {
  const id = await semearMaterial({ nome, unidade: "un", categoriaCompra: "Material de aula" });
  await semearMovimentacoesEmMassa(id, 20, process.env.E2E_EMAIL_TESTE ?? "");
  await garantirTaxaDeTeste();
  return id;
}

// Uma ficha por pessoa (R$ 50,00, 6 vagas, Pix) com uma linha de material e um outro custo — o que a
// confirmação de apagar diz que some.
export async function semearFichaEvento(dados: { nome: string; itemId: string }): Promise<string> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<{ id: string }>(
      `insert into fichas_evento (nome, tipo, vagas, modelo_preco, preco_pessoa_centavos, meio_estimado)
       values ($1, 'oficina', 6, 'por_pessoa', 5000, 'pix') returning id`,
      [dados.nome],
    );
    const fichaId = rows[0].id;
    await cliente.query(
      `insert into ficha_evento_materiais (ficha_evento_id, item_id, quantidade_milesimos, posicao)
       values ($1, $2, 1000, 0)`,
      [fichaId, dados.itemId],
    );
    await cliente.query(
      `insert into ficha_evento_custos (ficha_evento_id, descricao, valor_centavos, base, posicao)
       values ($1, '[e2e] Custo da ficha', 2000, 'evento', 0)`,
      [fichaId],
    );
    return fichaId;
  });
}

export type FichaEventoNoBanco = {
  existe: boolean;
  modelo: string | null;
  arquivada: boolean;
  materiais: number;
  custos: number;
};

// O que ficou gravado de uma ficha (e quantas linhas ainda apontam para ela).
export async function fichaEventoNoBanco(id: string): Promise<FichaEventoNoBanco> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<{
      modelo: string | null;
      arquivada: boolean | null;
      materiais: number;
      custos: number;
    }>(
      `select (select modelo_preco::text from fichas_evento where id = $1) as modelo,
              (select arquivada_em is not null from fichas_evento where id = $1) as arquivada,
              (select count(*)::int from ficha_evento_materiais where ficha_evento_id = $1) as materiais,
              (select count(*)::int from ficha_evento_custos where ficha_evento_id = $1) as custos`,
      [id],
    );
    const linha = rows[0];
    return {
      existe: linha.modelo !== null,
      modelo: linha.modelo,
      arquivada: linha.arquivada === true,
      materiais: linha.materiais,
      custos: linha.custos,
    };
  });
}
