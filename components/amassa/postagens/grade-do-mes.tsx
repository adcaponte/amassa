"use client";

import { diaDaSemanaPorExtenso, diasDaSemana, nomeDoMes } from "@/lib/agenda/semana";
import type { PostagemDaTela } from "@/lib/postagens/consultas";
import { datasEspeciaisDoDia } from "@/lib/postagens/datas-especiais";
import {
  diaCurto,
  divulgacaoDoEvento,
  ehFeed,
  horaCurta,
  passouDoDia,
  semanasDoMes,
  type EventoDaAgenda,
} from "@/lib/postagens/regras";
import {
  dicaDoEvento,
  DIAS_CURTOS,
  LEGENDA_DATA_ESPECIAL,
  LEGENDA_EVENTO,
  ROTULO_DA_SITUACAO,
  ROTULO_DO_FORMATO,
  ROTULO_PASSOU_DO_DIA,
  rotuloNovoPostNoDia,
  textoDeEventos,
  textoDePosts,
} from "@/lib/postagens/textos";
import { cn } from "@/lib/utils";

import { BlocoDoDia, corDoAssunto, type Calendario } from "./bloco-do-dia";
import { IconeDoFormato } from "./icone-do-formato";

// "terça, 5 de janeiro"
function diaPorExtenso(data: string): string {
  return `${diaDaSemanaPorExtenso(data)}, ${Number(data.slice(8, 10))} de ${nomeDoMes(data.slice(0, 7))}`;
}

const CLASSE_NO_COMPUTADOR = "max-[721px]:hidden";

// O alvo do chip tem 24 px com mouse e 44 px com dedo (tablet): na grade cabem vários por dia.
const CLASSE_DO_CHIP =
  "focus-visible:ring-ring pointer-events-auto flex min-h-6 w-full min-w-0 items-start gap-1 rounded-[4px] px-1 py-0.5 text-left text-[11.5px] leading-[1.3] focus-visible:ring-2 focus-visible:outline-none pointer-coarse:min-h-11 pointer-coarse:items-center";

function ChipDoPost({ post, calendario }: { post: PostagemDaTela; calendario: Calendario }) {
  const atrasado = passouDoDia(post, calendario.hoje);
  const postado = post.situacao === "postado";
  const situacao = atrasado ? ROTULO_PASSOU_DO_DIA : ROTULO_DA_SITUACAO[post.situacao];
  const descricao = `${ROTULO_DO_FORMATO[post.formato]}: ${post.titulo} (${situacao})`;
  return (
    <button
      type="button"
      data-testid="postagem-chip"
      data-abrir-postagem={post.id}
      title={descricao}
      aria-label={post.hora ? `${horaCurta(post.hora)}, ${descricao}` : descricao}
      onClick={() => calendario.aoAbrir(post)}
      className={cn(
        CLASSE_DO_CHIP,
        "text-tinta border-l-[3px]",
        postado ? "bg-sucesso-fundo" : atrasado ? "bg-atencao-fundo" : "bg-superficie-2",
      )}
      style={{ borderLeftColor: corDoAssunto(calendario, post.assuntoId) }}
    >
      <IconeDoFormato formato={post.formato} className="mt-0.5 size-3 shrink-0" />
      <span className="line-clamp-2 min-w-0 break-words">
        {postado ? "✓ " : null}
        {post.hora ? <strong>{horaCurta(post.hora)} </strong> : null}
        {post.titulo}
      </span>
    </button>
  );
}

// O evento da Agenda na grade: "+" cria a divulgação, "✓" abre a que existe. Passado e sem post é só texto.
function ChipDoEvento({ evento, calendario }: { evento: EventoDaAgenda; calendario: Calendario }) {
  const divulgacao = divulgacaoDoEvento(calendario.posts, evento.id);
  const texto = `${evento.titulo} ${horaCurta(evento.inicio)}`;
  const classe = cn(CLASSE_DO_CHIP, "border-borda-forte text-tinta-media border border-dashed text-[11px]");
  if (!divulgacao && evento.data < calendario.hoje) {
    return (
      <span
        data-testid="postagens-evento-chip"
        title={dicaDoEvento(evento.titulo, evento.inicio, "passou")}
        className={classe}
      >
        <span className="line-clamp-2 min-w-0 break-words">{texto}</span>
      </span>
    );
  }
  const dica = dicaDoEvento(evento.titulo, evento.inicio, divulgacao ? "tem" : "criar");
  return (
    <button
      type="button"
      data-testid="postagens-evento-chip"
      title={dica}
      aria-label={dica}
      onClick={() => (divulgacao ? calendario.aoAbrir(divulgacao) : calendario.aoDivulgar(evento))}
      className={cn(classe, "hover:border-acento hover:text-acento")}
    >
      <span className="line-clamp-2 min-w-0 break-words">
        {divulgacao ? "✓" : "+"} {texto}
      </span>
    </button>
  );
}

// Os pontos do dia, na grade do celular: quadrado azul = data especial, quadrado tracejado = evento, círculo cheio =
// post de feed, círculo vazado = story. São enfeite: o rótulo do dia diz a mesma coisa em palavras.
function PontosDoDia({ data, calendario }: { data: string; calendario: Calendario }) {
  const ponto = "size-[7px]";
  return (
    <span aria-hidden="true" className="flex max-w-9 flex-wrap justify-center gap-[3px] min-[721px]:hidden">
      {datasEspeciaisDoDia(data).map((nome) => (
        <span key={nome} className={cn(ponto, "bg-info rounded-[1px]")} />
      ))}
      {(calendario.eventosDoDia.get(data) ?? []).map((evento) => (
        <span key={evento.id} className={cn(ponto, "border-tinta-fraca rounded-[2px] border border-dashed")} />
      ))}
      {(calendario.postsDoDia.get(data) ?? []).map((post) => {
        const cor = corDoAssunto(calendario, post.assuntoId);
        return (
          <span
            key={post.id}
            className={cn(ponto, "rounded-full border-[1.5px]")}
            style={{ borderColor: cor, backgroundColor: ehFeed(post.formato) ? cor : "transparent" }}
          />
        );
      })}
    </span>
  );
}

function rotuloDoDiaNoCelular(data: string, calendario: Calendario): string {
  const posts = calendario.postsDoDia.get(data)?.length ?? 0;
  const eventos = calendario.eventosDoDia.get(data)?.length ?? 0;
  const partes = [
    posts > 0 || eventos === 0 ? textoDePosts(posts) : null,
    eventos > 0 ? textoDeEventos(eventos) : null,
    ...datasEspeciaisDoDia(data),
  ];
  return `${diaPorExtenso(data)}: ${partes.filter(Boolean).join(", ")}`;
}

// Um dia da grade. O botão do dia ocupa a célula inteira POR BAIXO do conteúdo, e os chips são irmãos dele: nada de
// botão dentro de botão, e o vazio da célula continua tocável.
function Dia({
  data,
  foraDoMes,
  noCelular,
  selecionado,
  calendario,
  aoSelecionar,
}: {
  data: string;
  foraDoMes: boolean;
  noCelular: boolean;
  selecionado: boolean;
  calendario: Calendario;
  aoSelecionar: (data: string) => void;
}) {
  const ehHoje = data === calendario.hoje;
  return (
    <div
      data-testid="postagens-dia"
      data-dia={data}
      data-hoje={ehHoje ? "sim" : undefined}
      className={cn(
        "border-borda relative min-w-0 border-r last:border-r-0",
        foraDoMes ? "bg-fundo/60" : null,
      )}
    >
      <button
        type="button"
        aria-label={noCelular ? rotuloDoDiaNoCelular(data, calendario) : rotuloNovoPostNoDia(diaPorExtenso(data))}
        aria-current={ehHoje ? "date" : undefined}
        aria-pressed={noCelular ? selecionado : undefined}
        onClick={() => (noCelular ? aoSelecionar(data) : calendario.aoCriarNoDia(data))}
        className={cn(
          "hover:bg-tinta/[0.03] focus-visible:ring-ring absolute inset-0 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
          noCelular && selecionado ? "bg-acento-fundo ring-acento ring-1 ring-inset" : null,
        )}
      />
      <div className="pointer-events-none relative flex min-h-[58px] flex-col items-center gap-[3px] px-0.5 py-1 min-[721px]:min-h-[118px] min-[721px]:items-stretch min-[721px]:px-1 min-[721px]:pb-1.5">
        <span
          aria-hidden="true"
          className={cn(
            "self-center rounded-full px-1.5 text-[13px] leading-5 font-bold min-[721px]:self-start",
            ehHoje ? "bg-acento text-white" : foraDoMes ? "text-tinta-fraca font-medium" : "text-tinta",
          )}
        >
          {Number(data.slice(8, 10))}
        </span>
        <PontosDoDia data={data} calendario={calendario} />
        {datasEspeciaisDoDia(data).map((nome) => (
          <span
            key={nome}
            title={nome}
            className={cn(
              CLASSE_NO_COMPUTADOR,
              "bg-info-fundo text-info line-clamp-2 rounded-[4px] px-1 py-px text-[11px] leading-[1.3] font-semibold break-words",
            )}
          >
            {nome}
          </span>
        ))}
        <div className={cn(CLASSE_NO_COMPUTADOR, "flex min-w-0 flex-col gap-[3px]")}>
          {(calendario.eventosDoDia.get(data) ?? []).map((evento) => (
            <ChipDoEvento key={evento.id} evento={evento} calendario={calendario} />
          ))}
          {(calendario.postsDoDia.get(data) ?? []).map((post) => (
            <ChipDoPost key={post.id} post={post} calendario={calendario} />
          ))}
        </div>
      </div>
    </div>
  );
}

// A vista Mês (o protótipo): a grade de segunda a domingo e a legenda das cores. Até 720 px cada dia mostra pontos, e
// tocar nele abre o painel do dia embaixo; acima, os chips aparecem na célula e tocar no vazio cria um post no dia.
// Os dois desenhos saem do mesmo HTML, trocados por CSS; `noCelular` só decide o que o toque faz.
export function GradeDoMes({
  mes,
  calendario,
  noCelular,
  diaSelecionado,
  aoSelecionarDia,
}: {
  mes: string;
  calendario: Calendario;
  noCelular: boolean;
  diaSelecionado: string;
  aoSelecionarDia: (data: string) => void;
}) {
  const nomeDoDia = diaDaSemanaPorExtenso(diaSelecionado);
  return (
    <div data-testid="postagens-grade">
      {/* No celular a grade vai de borda a borda da tela: a 320 px cada dia fica com 45 px de largura. */}
      <div className="bg-superficie border-borda -mx-4 overflow-hidden border-y min-[721px]:mx-0 min-[721px]:rounded-lg min-[721px]:border">
        <div aria-hidden="true" className="bg-superficie-2 text-tinta-media grid grid-cols-7 text-xs font-semibold">
          {DIAS_CURTOS.map((dia) => (
            <span key={dia} className="py-1.5 text-center min-[721px]:px-2 min-[721px]:text-left">
              {dia}
            </span>
          ))}
        </div>
        {semanasDoMes(mes).map((segunda) => (
          <div key={segunda} className="border-borda grid grid-cols-7 border-t">
            {diasDaSemana(segunda).map((data) => (
              <Dia
                key={data}
                data={data}
                foraDoMes={data.slice(0, 7) !== mes}
                noCelular={noCelular}
                selecionado={data === diaSelecionado}
                calendario={calendario}
                aoSelecionar={aoSelecionarDia}
              />
            ))}
          </div>
        ))}
      </div>

      <ul data-testid="postagens-legenda" className="text-tinta-fraca mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
        {[...calendario.assuntos.values()].map((assunto) => (
          <li key={assunto.id} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-[2px]" style={{ backgroundColor: assunto.cor }} />
            {assunto.nome}
          </li>
        ))}
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="border-tinta-fraca size-2.5 rounded-[2px] border border-dashed" />
          {LEGENDA_EVENTO}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="bg-info size-2.5 rounded-[2px]" />
          {LEGENDA_DATA_ESPECIAL}
        </li>
      </ul>

      <section
        data-testid="postagens-painel-do-dia"
        aria-live="polite"
        className="mt-4 flex flex-col gap-2.5 min-[721px]:hidden"
      >
        <h3 className="border-borda-forte font-titulo text-tinta border-b pb-1.5 text-lg font-semibold">
          {nomeDoDia[0].toUpperCase() + nomeDoDia.slice(1)}, {diaCurto(diaSelecionado)}
        </h3>
        <BlocoDoDia data={diaSelecionado} calendario={calendario} comNovo />
      </section>
    </div>
  );
}
