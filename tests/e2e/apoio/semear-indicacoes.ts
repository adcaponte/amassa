// Auxiliar de teste das INDICAÇÕES (quick 261215-0og): semeia e lê direto do banco de teste, pelo cliente `pg` —
// molde de `tests/e2e/apoio/semear-lembretes.ts`. Textos sempre inventados, com prefixo `[e2e]` (o repositório é
// público); links de loja com caminho `/e2e-…` e os outros em `.example`.
//
// Semear direto no banco NÃO aparece em `/indicacoes` até a página revalidar (ISR de 5 min, D-03): quem semeia
// precisa, depois, fazer uma ação de TELA que revalida (ligar o "Mostrar no site" de uma indicação gatilho) —
// o cabeçalho de `site-indicacoes.spec.ts` explica.
import { Client } from "pg";

async function comCliente<T>(operacao: (cliente: Client) => Promise<T>): Promise<T> {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL_TESTE });
  await cliente.connect();
  try {
    return await operacao(cliente);
  } finally {
    await cliente.end();
  }
}

export type IndicacaoParaSemear = {
  titulo: string;
  url: string;
  tipo: string;
  nota?: string | null;
  cupom?: string | null;
  afiliado?: boolean;
  fixada?: boolean;
  mostrarNoSite?: boolean;
  ordem?: number;
};

// Insere uma indicação e devolve o id.
export async function semearIndicacao(dados: IndicacaoParaSemear): Promise<string> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<{ id: string }>(
      `insert into indicacoes (titulo, url, tipo, nota, cupom, afiliado, fixada, mostrar_no_site, ordem)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
      [
        dados.titulo,
        dados.url,
        dados.tipo,
        dados.nota ?? null,
        dados.cupom ?? null,
        dados.afiliado ?? false,
        dados.fixada ?? false,
        dados.mostrarNoSite ?? true,
        dados.ordem ?? 0,
      ],
    );
    return rows[0].id;
  });
}

// Cliques de uma indicação: `diasAtras` 0 = hoje em Brasília (`hoje_brasilia()` do banco, nunca o dia UTC).
export async function semearCliques(id: string, cliques: { diasAtras: number; total: number }[]): Promise<void> {
  await comCliente(async (cliente) => {
    for (const { diasAtras, total } of cliques) {
      await cliente.query(
        `insert into indicacao_cliques (indicacao_id, dia, total) values ($1, hoje_brasilia() - $2::integer, $3)
         on conflict (indicacao_id, dia) do update set total = excluded.total`,
        [id, diasAtras, total],
      );
    }
  });
}

// A soma de todos os cliques de uma indicação (0 se não houver nenhum).
export async function lerTotalDeCliques(id: string): Promise<number> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<{ total: string }>(
      "select coalesce(sum(total), 0)::text as total from indicacao_cliques where indicacao_id = $1",
      [id],
    );
    return Number(rows[0].total);
  });
}

export type IndicacaoNoBanco = {
  id: string;
  titulo: string;
  url: string;
  tipo: string;
  cupom: string | null;
  foto_caminho: string | null;
  afiliado: boolean;
  fixada: boolean;
  mostrar_no_site: boolean;
  ordem: number;
};

// Pelo título (os testes usam título único). `null` quando não existe.
export async function lerIndicacaoPorTitulo(titulo: string): Promise<IndicacaoNoBanco | null> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<IndicacaoNoBanco>(
      `select id, titulo, url, tipo, cupom, foto_caminho, afiliado, fixada, mostrar_no_site, ordem
         from indicacoes where titulo = $1 order by criado_em desc limit 1`,
      [titulo],
    );
    return rows[0] ?? null;
  });
}
