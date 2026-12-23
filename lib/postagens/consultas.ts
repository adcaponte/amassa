// As leituras das POSTAGENS (quick 261223-2bh). Só servidor; quem chama é a página, depois de `exigirUsuario()`.
//
// A tela recebe TODOS os posts e todos os eventos públicos, e troca de mês, de ano, de vista e de filtro sem ir ao
// servidor — é o que deixa a rolagem quieta e o celular rápido. São poucas linhas (o plano da casa é de uns 250 posts
// por ano); se um dia pesar, o corte é por ano, aqui.
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";

import { db } from "@/db";
import { assuntosPostagem, eventos, postagens, turmas, usuarios } from "@/db/schema";

import type { EventoDaAgenda, Formato, Situacao } from "./regras";

export type AssuntoDaTela = { id: string; chave: string; nome: string; cor: string };

export type PostagemDaTela = {
  id: string;
  titulo: string;
  formato: Formato;
  data: string | null;
  // "HH:MM"
  hora: string | null;
  assuntoId: string;
  legenda: string;
  responsavelId: string;
  responsavelNome: string;
  situacao: Situacao;
  link: string | null;
  eventoId: string | null;
};

export async function listarAssuntos(): Promise<AssuntoDaTela[]> {
  return db
    .select({
      id: assuntosPostagem.id,
      chave: assuntosPostagem.chave,
      nome: assuntosPostagem.nome,
      cor: assuntosPostagem.cor,
    })
    .from(assuntosPostagem)
    .orderBy(asc(assuntosPostagem.ordem), asc(assuntosPostagem.nome));
}

// Na ordem de criação — é o desempate da ordem no dia e a ordem das Ideias. O nome de quem faz vem do `innerJoin`
// sem filtrar `ativo`: post de pessoa desativada continua dizendo o nome dela (D-09).
export async function listarPostagens(): Promise<PostagemDaTela[]> {
  const linhas = await db
    .select({
      id: postagens.id,
      titulo: postagens.titulo,
      formato: postagens.formato,
      data: postagens.data,
      hora: postagens.hora,
      assuntoId: postagens.assuntoId,
      legenda: postagens.legenda,
      responsavelId: postagens.responsavelId,
      responsavelNome: usuarios.nome,
      situacao: postagens.situacao,
      link: postagens.link,
      eventoId: postagens.eventoId,
    })
    .from(postagens)
    .innerJoin(usuarios, eq(usuarios.id, postagens.responsavelId))
    .orderBy(asc(postagens.criadoEm), asc(postagens.id));
  return linhas.map((linha) => ({ ...linha, hora: linha.hora?.slice(0, 5) ?? null }));
}

// Os eventos da Agenda que o calendário mostra — SÓ LEITURA. A mesma regra do site
// (`lib/agenda/publico/consultas.ts`): "Mostrar no calendário público" ligado, não cancelado, aula avulsa/oficina ou
// data de turma que é pública e ativa AGORA. Aqui entram também as datas passadas. Evento fechado, contratado
// (aniversário) e privado nunca saem do banco. A data de turma leva o nome da turma.
export async function listarEventosPublicos(): Promise<EventoDaAgenda[]> {
  const linhas = await db
    .select({
      id: eventos.id,
      data: eventos.data,
      inicio: eventos.inicio,
      titulo: eventos.titulo,
      nomeDaTurma: turmas.nome,
    })
    .from(eventos)
    .leftJoin(turmas, eq(turmas.id, eventos.turmaId))
    .where(
      and(
        eq(eventos.publico, true),
        isNull(eventos.canceladoEm),
        inArray(eventos.tipo, ["turma", "avulsa"]),
        or(eq(eventos.tipo, "avulsa"), and(eq(turmas.publica, true), eq(turmas.ativa, true))),
      ),
    )
    .orderBy(asc(eventos.data), asc(eventos.inicio), asc(eventos.id));
  return linhas.map((linha) => ({
    id: linha.id,
    data: linha.data,
    // Turma e avulsa têm horário obrigatório (check `eventos_aula_com_horario`).
    inicio: (linha.inicio ?? "00:00").slice(0, 5),
    titulo: linha.titulo ?? linha.nomeDaTurma ?? "Aula",
  }));
}
