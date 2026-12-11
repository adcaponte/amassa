// Auxiliar de teste do plano das peças (quick 261211-0zn): materiais com categoria e código (argila,
// esmalte, o Transparente T00), linhas do plano gravadas direto e a leitura delas do banco de teste —
// pelo cliente `pg`, no molde de `semear-estoque.ts`. Nomes sempre inventados, com `[e2e]`. Desde a
// quick 261211-cj7 a argila e o esmalte são as CATEGORIAS de compra "Argila" e "Esmalte" (0036) — o
// planejador só lista itens delas.
//
// Código do material é `unique` no banco inteiro: cada teste usa `codigoUnico()` (as suítes rodam em
// paralelo, em dois projetos). A exceção é o T00 — a tela procura o Transparente por esse código —,
// garantido UMA vez e compartilhado (`garantirTransparente`).
import { Client } from "pg";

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

// 1 letra + 5 maiúsculas/dígitos — cabe no check `^[A-Z0-9]{1,6}$` e não colide entre testes.
export function codigoUnico(letra: string): string {
  const sorteio = Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, "0");
  return `${letra}${sorteio}`.slice(0, 6);
}

export type MaterialDoPlano = { id: string; nome: string; codigo: string };

// O nome com que a 0036 cria cada categoria de material (o banco de teste nasce das migrações).
const CATEGORIA_DO_MATERIAL = { argila: "Argila", esmalte: "Esmalte", insumo: "Insumo" } as const;

// Um material em kg com categoria e código e, se pedido, saldo (N entradas de 1 kg).
export async function semearMaterialDoPlano(dados: {
  nome: string;
  categoria: keyof typeof CATEGORIA_DO_MATERIAL;
  codigo: string;
  saldoKg?: number;
}): Promise<MaterialDoPlano> {
  const id = await semearMaterial({
    nome: dados.nome,
    unidade: "kg",
    categoriaCompra: CATEGORIA_DO_MATERIAL[dados.categoria],
  });
  await comCliente((cliente) =>
    cliente.query("update itens_catalogo set codigo = $1 where id = $2", [dados.codigo, id]),
  );
  if (dados.saldoKg) {
    await semearMovimentacoesEmMassa(id, dados.saldoKg, process.env.E2E_EMAIL_TESTE ?? "");
  }
  return { id, nome: dados.nome, codigo: dados.codigo };
}

// O Transparente (código T00), criado se ainda não existe no banco de teste. Corrida entre testes:
// quem perde o `unique` relê o do outro.
export async function garantirTransparente(): Promise<MaterialDoPlano> {
  const existente = await comCliente((cliente) =>
    cliente.query<{ id: string; nome: string }>("select id, nome from itens_catalogo where codigo = 'T00'"),
  );
  if (existente.rows[0]) {
    return { ...existente.rows[0], codigo: "T00" };
  }
  const nome = "[e2e] Transparente";
  const id = await semearMaterial({ nome, unidade: "kg", categoriaCompra: CATEGORIA_DO_MATERIAL.esmalte });
  try {
    await comCliente((cliente) =>
      cliente.query("update itens_catalogo set codigo = 'T00' where id = $1", [id]),
    );
    return { id, nome, codigo: "T00" };
  } catch {
    const outro = await comCliente((cliente) =>
      cliente.query<{ id: string; nome: string }>("select id, nome from itens_catalogo where codigo = 'T00'"),
    );
    return { ...outro.rows[0], codigo: "T00" };
  }
}

export type LinhaParaSemear = {
  quantidade: number;
  argilaItemId?: string | null;
  esmalteItemId?: string | null;
  pintada?: boolean;
};

// As linhas do plano de UMA peça (pela posição dela na ordem), na ordem dada. Quem chama garante que
// somam pedido + a mais — o banco não confere a soma (a regra é da ação, sob a trava).
export async function semearLinhasDoPlano(
  ordemId: string,
  posicaoDaPeca: number,
  linhas: readonly LinhaParaSemear[],
): Promise<void> {
  await comCliente(async (cliente) => {
    const { rows } = await cliente.query<{ id: string }>(
      "select id from ordem_pecas where ordem_id = $1 and posicao = $2",
      [ordemId, posicaoDaPeca],
    );
    for (const [posicao, linha] of linhas.entries()) {
      await cliente.query(
        `insert into ordem_peca_linhas (ordem_peca_id, posicao, quantidade, argila_item_id, esmalte_item_id, pintada)
         values ($1, $2, $3, $4, $5, $6)`,
        [rows[0].id, posicao, linha.quantidade, linha.argilaItemId ?? null, linha.esmalteItemId ?? null, linha.pintada ?? false],
      );
    }
  });
}

export type LinhaDoPlanoNoBanco = {
  peca: number;
  quantidade: number;
  argilaItemId: string | null;
  esmalteItemId: string | null;
  pintada: boolean;
};

// As linhas do plano da ordem, por peça e posição.
export async function linhasDoPlanoNoBanco(ordemId: string): Promise<LinhaDoPlanoNoBanco[]> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<{
      peca: number;
      quantidade: number;
      argila_item_id: string | null;
      esmalte_item_id: string | null;
      pintada: boolean;
    }>(
      `select p.posicao as peca, l.quantidade, l.argila_item_id, l.esmalte_item_id, l.pintada
         from ordem_peca_linhas l join ordem_pecas p on p.id = l.ordem_peca_id
        where p.ordem_id = $1 order by p.posicao, l.posicao`,
      [ordemId],
    );
    return rows.map((linha) => ({
      peca: linha.peca,
      quantidade: linha.quantidade,
      argilaItemId: linha.argila_item_id,
      esmalteItemId: linha.esmalte_item_id,
      pintada: linha.pintada,
    }));
  });
}
