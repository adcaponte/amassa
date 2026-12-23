"use client";

import { Check } from "lucide-react";

import { primeiroNome } from "@/lib/lembretes/lista";
import type { AssuntoDaTela, PostagemDaTela } from "@/lib/postagens/consultas";
import { datasEspeciaisDoDia } from "@/lib/postagens/datas-especiais";
import { divulgacaoDoEvento, horaCurta, passouDoDia, type EventoDaAgenda } from "@/lib/postagens/regras";
import {
  ROTULO_CRIAR_DIVULGACAO,
  ROTULO_DA_SITUACAO,
  ROTULO_DO_FORMATO,
  ROTULO_PASSOU_DO_DIA,
  ROTULO_POST_NESTE_DIA,
  rotuloDaDivulgacao,
  rotuloDoCirculo,
  TEXTO_DIA_VAZIO,
  TEXTO_NA_AGENDA,
} from "@/lib/postagens/textos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { IconeDoFormato } from "./icone-do-formato";

// O que a grade, o painel do dia e a Lista precisam para desenhar um dia e responder ao toque.
export type Calendario = {
  hoje: string;
  assuntos: ReadonlyMap<string, AssuntoDaTela>;
  // Já na ordem do dia e já filtrados pelo assunto.
  postsDoDia: ReadonlyMap<string, PostagemDaTela[]>;
  eventosDoDia: ReadonlyMap<string, EventoDaAgenda[]>;
  // Todos os posts, sem filtro: a divulgação de um evento existe mesmo com outro assunto na tela.
  posts: readonly PostagemDaTela[];
  aoAbrir: (post: PostagemDaTela) => void;
  aoMarcar: (post: PostagemDaTela) => void;
  aoDivulgar: (evento: EventoDaAgenda) => void;
  aoCriarNoDia: (data: string) => void;
};

export function corDoAssunto(calendario: Pick<Calendario, "assuntos">, assuntoId: string): string {
  return calendario.assuntos.get(assuntoId)?.cor ?? "#66707A";
}

const CLASSE_DA_SITUACAO = {
  planejado: "bg-superficie-2 text-tinta-media",
  pronto: "bg-info-fundo text-info",
  postado: "bg-sucesso-fundo text-sucesso",
  atrasado: "bg-atencao-fundo text-atencao",
} as const;

// Um post na Lista e no painel do dia: o corpo abre a folha; o círculo à direita marca e desmarca "Postado" (irmãos,
// nunca um botão dentro do outro).
function ItemDoPost({ post, calendario }: { post: PostagemDaTela; calendario: Calendario }) {
  const assunto = calendario.assuntos.get(post.assuntoId);
  const cor = corDoAssunto(calendario, post.assuntoId);
  const atrasado = passouDoDia(post, calendario.hoje);
  const postado = post.situacao === "postado";
  return (
    <li
      data-testid="postagem-item"
      data-postagem-id={post.id}
      className="bg-superficie border-borda flex items-center gap-1.5 rounded-md border border-l-4 py-1 pr-1 pl-1"
      style={{ borderLeftColor: cor }}
    >
      <button
        type="button"
        data-abrir-postagem={post.id}
        onClick={() => calendario.aoAbrir(post)}
        className="hover:bg-muted focus-visible:ring-ring grid min-h-[44px] min-w-0 flex-1 grid-cols-[36px_minmax(0,1fr)] items-center gap-2.5 rounded-md p-1.5 text-left focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className="bg-superficie-2 grid size-9 place-items-center rounded-md" style={{ color: cor }}>
          <IconeDoFormato formato={post.formato} className="size-[18px]" />
        </span>
        <span className="min-w-0">
          <span className="text-corpo text-tinta block leading-snug font-semibold break-words">{post.titulo}</span>
          <span className="text-tinta-fraca mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] leading-snug">
            <span>
              {post.hora ? (
                <>
                  <strong>{horaCurta(post.hora)}</strong>
                  {" · "}
                </>
              ) : null}
              {ROTULO_DO_FORMATO[post.formato]} · {assunto?.nome} · {primeiroNome(post.responsavelNome)}
            </span>
            <span
              data-testid="postagem-situacao"
              className={cn(
                "rounded-full px-2 text-xs leading-5 font-bold whitespace-nowrap",
                CLASSE_DA_SITUACAO[atrasado ? "atrasado" : post.situacao],
              )}
            >
              {atrasado ? ROTULO_PASSOU_DO_DIA : ROTULO_DA_SITUACAO[post.situacao]}
            </span>
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-pressed={postado}
        aria-label={rotuloDoCirculo(post.titulo, postado)}
        data-testid="postagem-marcar"
        onClick={() => calendario.aoMarcar(post)}
        className="group focus-visible:ring-ring grid size-11 shrink-0 place-items-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
      >
        <span
          className={cn(
            "grid size-7 place-items-center rounded-full border-2",
            postado
              ? "bg-sucesso border-sucesso text-white"
              : "border-tinta-fraca group-hover:border-sucesso group-hover:text-sucesso text-transparent",
          )}
        >
          <Check aria-hidden="true" className="size-4" strokeWidth={3} />
        </span>
      </button>
    </li>
  );
}

// "Na Agenda: Oficina de torno às 14h", com a divulgação que existe ou o convite para criar uma. Evento passado sem
// post fica só como registro do dia.
function LinhaDoEvento({ evento, calendario }: { evento: EventoDaAgenda; calendario: Calendario }) {
  const divulgacao = divulgacaoDoEvento(calendario.posts, evento.id);
  return (
    <li
      data-testid="postagens-evento-linha"
      className="border-borda-forte text-apoio text-tinta-media flex min-h-[44px] flex-wrap items-center justify-between gap-x-2 rounded-md border border-dashed px-2.5 py-1"
    >
      <span className="min-w-0 break-words">
        <span aria-hidden="true">📅 </span>
        {TEXTO_NA_AGENDA} <strong>{evento.titulo}</strong> às {horaCurta(evento.inicio)}
      </span>
      {divulgacao ? (
        <Button
          type="button"
          variant="ghost"
          onClick={() => calendario.aoAbrir(divulgacao)}
          className="text-acento min-h-[44px] font-semibold"
        >
          {rotuloDaDivulgacao(divulgacao.data)}
        </Button>
      ) : evento.data >= calendario.hoje ? (
        <Button
          type="button"
          variant="ghost"
          onClick={() => calendario.aoDivulgar(evento)}
          className="text-acento min-h-[44px] font-semibold"
        >
          {ROTULO_CRIAR_DIVULGACAO}
        </Button>
      ) : null}
    </li>
  );
}

export function diaTemConteudo(calendario: Calendario, data: string): boolean {
  return (
    calendario.postsDoDia.has(data) || calendario.eventosDoDia.has(data) || datasEspeciaisDoDia(data).length > 0
  );
}

// O conteúdo de um dia: as datas especiais, os posts e os eventos da Agenda. `comNovo` (o painel do dia no celular)
// põe "+ Post neste dia" no fim e a frase quando não há nada.
export function BlocoDoDia({
  data,
  calendario,
  comNovo = false,
}: {
  data: string;
  calendario: Calendario;
  comNovo?: boolean;
}) {
  const posts = calendario.postsDoDia.get(data) ?? [];
  const eventos = calendario.eventosDoDia.get(data) ?? [];
  const especiais = datasEspeciaisDoDia(data);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {especiais.map((nome) => (
        <p key={nome} className="text-info text-[13px] font-semibold">
          <span aria-hidden="true">★ </span>
          {nome}
        </p>
      ))}
      {posts.length > 0 || eventos.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {posts.map((post) => (
            <ItemDoPost key={post.id} post={post} calendario={calendario} />
          ))}
          {eventos.map((evento) => (
            <LinhaDoEvento key={evento.id} evento={evento} calendario={calendario} />
          ))}
        </ul>
      ) : null}
      {comNovo ? (
        <>
          {diaTemConteudo(calendario, data) ? null : (
            <p className="text-apoio text-tinta-fraca">{TEXTO_DIA_VAZIO}</p>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={() => calendario.aoCriarNoDia(data)}
            className="text-acento min-h-[44px] self-start px-0 font-semibold"
          >
            {ROTULO_POST_NESTE_DIA}
          </Button>
        </>
      ) : null}
    </div>
  );
}
