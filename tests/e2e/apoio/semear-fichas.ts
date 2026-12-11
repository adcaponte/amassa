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

// Quick 261211-guo (entrega 2 de 4): uma ficha do TIPO e do MODELO escolhidos, com uma linha de material — a
// aula por pessoa (preço, vagas) ou o aniversário em pacote (pacote até N pessoas + extra por pessoa).
export type FichaParaSemear =
  | { nome: string; itemId: string; tipo: "aula_avulsa" | "oficina"; vagas: number; precoPessoaCentavos: number }
  | {
      nome: string;
      itemId: string;
      tipo: "aniversario" | "evento_contratado";
      vagas: number;
      pacoteCentavos: number;
      pacoteAtePessoas: number;
      extraPessoaCentavos: number;
    };

export async function semearFichaDeTipo(dados: FichaParaSemear): Promise<string> {
  return comCliente(async (cliente) => {
    const porPessoa = dados.tipo === "aula_avulsa" || dados.tipo === "oficina";
    const { rows } = await cliente.query<{ id: string }>(
      `insert into fichas_evento
         (nome, tipo, vagas, modelo_preco, preco_pessoa_centavos, pacote_centavos, pacote_ate_pessoas,
          extra_pessoa_centavos, meio_estimado)
       values ($1, $2::tipo_ficha_evento, $3, $4::modelo_preco_ficha, $5, $6, $7, $8, 'pix') returning id`,
      [
        dados.nome,
        dados.tipo,
        dados.vagas,
        porPessoa ? "por_pessoa" : "pacote",
        "precoPessoaCentavos" in dados ? dados.precoPessoaCentavos : null,
        "pacoteCentavos" in dados ? dados.pacoteCentavos : null,
        "pacoteAtePessoas" in dados ? dados.pacoteAtePessoas : null,
        "extraPessoaCentavos" in dados ? dados.extraPessoaCentavos : null,
      ],
    );
    const fichaId = rows[0].id;
    await cliente.query(
      `insert into ficha_evento_materiais (ficha_evento_id, item_id, quantidade_milesimos, posicao)
       values ($1, $2, 1000, 0)`,
      [fichaId, dados.itemId],
    );
    return fichaId;
  });
}

// O cliente do evento contratado (o mesmo auxiliar da Agenda — nome inventado com `[e2e]`).
export { semearCliente as semearClienteDoEvento } from "./semear-agenda";

export type EventoPelaFichaNoBanco = {
  tipo: string;
  fichaEventoId: string | null;
  nomeNaCopia: string | null;
  pessoasNaCopia: number | null;
  tema: string | null;
  vagas: number | null;
  clienteId: string | null;
  local: string | null;
  endereco: string | null;
  documentoId: string | null;
  publico: boolean;
};

// O que o lançamento pela ficha gravou no evento (a cópia do dia é lida pelo nome e pelas pessoas).
export async function eventoPelaFichaNoBanco(id: string): Promise<EventoPelaFichaNoBanco | null> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<EventoPelaFichaNoBanco>(
      `select tipo::text as tipo, ficha_evento_id as "fichaEventoId", copia_da_ficha->>'nome' as "nomeNaCopia",
              (copia_da_ficha->'previsto'->>'pessoas')::int as "pessoasNaCopia", tema, vagas,
              cliente_id as "clienteId", local::text as local, endereco, documento_id as "documentoId", publico
         from eventos where id = $1`,
      [id],
    );
    return rows[0] ?? null;
  });
}

export type ParcelaNoBanco = { numero: number; vencimento: string; valorCentavos: number; pago: boolean };

// As parcelas da venda do contratado, na ordem.
export async function parcelasDaVenda(documentoId: string): Promise<ParcelaNoBanco[]> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<ParcelaNoBanco>(
      `select numero, to_char(vencimento, 'YYYY-MM-DD') as vencimento, valor_centavos as "valorCentavos",
              pago_em is not null as pago
         from parcelas where documento_id = $1 order by numero`,
      [documentoId],
    );
    return rows;
  });
}

// A venda foi cancelada? (`null` = não existe.)
export async function vendaCanceladaNoBanco(documentoId: string): Promise<boolean | null> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<{ cancelada: boolean }>(
      "select cancelado_em is not null as cancelada from documentos where id = $1",
      [documentoId],
    );
    return rows[0]?.cancelada ?? null;
  });
}
