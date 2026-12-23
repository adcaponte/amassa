// Auxiliar de teste das POSTAGENS (quick 261223-2bh): semeia e lê direto do banco de teste, pelo cliente `pg` — molde
// de `tests/e2e/apoio/semear-indicacoes.ts`. Títulos sempre inventados, com prefixo `[e2e]` (o repositório é público).
import { Client } from "pg";

import { idDoUsuarioDoTeste } from "./semear-fornecedores";

async function comCliente<T>(operacao: (cliente: Client) => Promise<T>): Promise<T> {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL_TESTE });
  await cliente.connect();
  try {
    return await operacao(cliente);
  } finally {
    await cliente.end();
  }
}

export type PostagemParaSemear = {
  titulo: string;
  data?: string | null;
  hora?: string | null;
  formato?: "foto" | "carrossel" | "reels" | "story" | "repost";
  // A `chave` do assunto semeado pela 0044.
  assunto?: "ceramica" | "cafe" | "aulas" | "aquarela" | "bastidores" | "loja" | "outros";
  situacao?: "planejado" | "pronto" | "postado";
  legenda?: string;
  link?: string | null;
  eventoId?: string | null;
};

export async function semearPostagem(dados: PostagemParaSemear): Promise<string> {
  const responsavelId = await idDoUsuarioDoTeste();
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<{ id: string }>(
      `insert into postagens (titulo, formato, data, hora, assunto_id, legenda, responsavel_id, situacao, link, evento_id)
       values ($1, $2, $3, $4, (select id from assuntos_postagem where chave = $5), $6, $7, $8, $9, $10) returning id`,
      [
        dados.titulo,
        dados.formato ?? "foto",
        dados.data ?? null,
        dados.hora ?? null,
        dados.assunto ?? "ceramica",
        dados.legenda ?? "",
        responsavelId,
        dados.situacao ?? "planejado",
        dados.link ?? null,
        dados.eventoId ?? null,
      ],
    );
    return rows[0].id;
  });
}

export type PostagemNoBanco = {
  id: string;
  titulo: string;
  formato: string;
  data: string | null;
  hora: string | null;
  assunto: string;
  legenda: string;
  situacao: string;
  link: string | null;
  evento_id: string | null;
};

// Pelo título (os testes usam título único). `null` quando não existe.
export async function lerPostagemPorTitulo(titulo: string): Promise<PostagemNoBanco | null> {
  return comCliente(async (cliente) => {
    const { rows } = await cliente.query<PostagemNoBanco>(
      `select p.id, p.titulo, p.formato, p.data::text, to_char(p.hora, 'HH24:MI') as hora, a.chave as assunto,
              p.legenda, p.situacao, p.link, p.evento_id
         from postagens p join assuntos_postagem a on a.id = p.assunto_id
        where p.titulo = $1`,
      [titulo],
    );
    return rows[0] ?? null;
  });
}

// O "outro celular": muda a situação por trás da tela aberta.
export async function mudarSituacaoNoBanco(id: string, situacao: string): Promise<void> {
  await comCliente((cliente) => cliente.query("update postagens set situacao = $2 where id = $1", [id, situacao]));
}

export async function apagarPostagemDoBanco(id: string): Promise<void> {
  await comCliente((cliente) => cliente.query("delete from postagens where id = $1", [id]));
}

// Esvazia o ANO reservado de um teste (posts e eventos): numa repetição, as contagens dele recomeçam do zero.
export async function limparAnoReservado(ano: number): Promise<void> {
  await comCliente(async (cliente) => {
    await cliente.query("delete from postagens where extract(year from data) = $1", [ano]);
    await cliente.query("delete from eventos where extract(year from data) = $1", [ano]);
  });
}
