"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { tituloDoMes } from "@/lib/agenda/semana";
import { apagarPostagem, mudarSituacaoDaPostagem } from "@/lib/postagens/acoes";
import type { AssuntoDaTela, PostagemDaTela } from "@/lib/postagens/consultas";
import {
  chaveDoAssuntoDaDivulgacao,
  contadoresDoMes,
  diaDaDivulgacao,
  diaSugeridoNaSemana,
  diaSugeridoNoMes,
  ordenarNoDia,
  osQuePassaramDoDia,
  tituloDaDivulgacao,
  type EventoDaAgenda,
  type Situacao,
} from "@/lib/postagens/regras";
import {
  ARIA_ABAS,
  ARIA_VER,
  ARIA_VISTAS,
  avisoPassaram,
  DURACAO_DO_DESFAZER,
  fraseMesVazio,
  FRASE_FALHA_AO_APAGAR,
  FRASE_FALHA_AO_SALVAR,
  NOTA_DO_FILTRO_ANTES,
  NOTA_DO_FILTRO_DEPOIS,
  ROTULO_ABA_CALENDARIO,
  ROTULO_DESFAZER,
  ROTULO_NO_FEED,
  ROTULO_NOVO_POST,
  ROTULO_POSTADOS,
  ROTULO_STORIES,
  ROTULO_VER,
  ROTULO_VISTA_LISTA,
  ROTULO_VISTA_MES,
  rotuloDaAbaIdeias,
  subtituloDasPostagens,
  TITULO_POSTAGENS,
  TOAST_APAGADO,
  TOAST_DESFEITO,
  TOAST_POSTADO,
  TOAST_VOLTOU,
  toastSalvo,
} from "@/lib/postagens/textos";
import {
  abaDasPostagensDaUrl,
  enderecoDasPostagensCom,
  mesDasPostagensDaUrl,
  vistaDasPostagensDaUrl,
  type AbaDasPostagens,
  type VistaDasPostagens,
} from "@/lib/postagens/urls";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { irParaSemNavegar } from "@/components/amassa/abertura/url-sem-navegar";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";

import type { Calendario } from "./bloco-do-dia";
import { FiltrosDeAssunto } from "./filtros-de-assunto";
import { FolhaDaPostagem, type PostSalvo, type Rascunho } from "./folha-da-postagem";
import { GradeDoMes } from "./grade-do-mes";
import { Ideias } from "./ideias";
import { ListaDoMes } from "./lista-do-mes";
import { MesesDoAno } from "./meses-do-ano";

const ABAS: readonly AbaDasPostagens[] = ["calendario", "ideias"];
const VISTAS: readonly { valor: VistaDasPostagens; rotulo: string }[] = [
  { valor: "mes", rotulo: ROTULO_VISTA_MES },
  { valor: "lista", rotulo: ROTULO_VISTA_LISTA },
];

// O corte do protótipo: até 720 px é celular. No servidor não se sabe (`null`): as duas vistas saem no HTML e o CSS
// mostra a certa; depois de hidratar fica só ela.
const CONSULTA_DO_CELULAR = "(max-width: 720px)";
function assinarLargura(avisar: () => void): () => void {
  const consulta = window.matchMedia(CONSULTA_DO_CELULAR);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}
function useNoCelular(): boolean | null {
  return useSyncExternalStore(
    assinarLargura,
    () => window.matchMedia(CONSULTA_DO_CELULAR).matches,
    () => null,
  );
}

function agrupar<T>(itens: readonly T[], chave: (item: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const item of itens) {
    const grupo = grupos.get(chave(item));
    if (grupo) grupo.push(item);
    else grupos.set(chave(item), [item]);
  }
  return grupos;
}

// Um apagar à espera do fim do aviso; `resolvido` impede que o "Desfazer" e o fim do aviso valham os dois.
type ApagarPendente = { id: string; aviso: string | number; resolvido: boolean };
// A situação que o toque no círculo já mostra enquanto o servidor não responde.
type Marca = { situacao: Situacao; emVoo: boolean };

// A tela das POSTAGENS (quick 261223-2bh; `Claude outputs/postagens/`, protótipo aprovado). Os posts, as ideias e os
// eventos chegam inteiros da página; mês, ano, vista, filtro e dia escolhido trocam aqui, sem ir ao servidor. A aba, o
// mês e a vista moram na URL (`?aba=`, `?mes=`, `?vista=`), escrita sem navegar.
//
// Apagar segue o molde das Indicações: o post some na hora e só vai ao servidor quando o aviso com "Desfazer" acaba;
// um por vez (apagar outro efetiva o anterior); fechar a página antes não apaga (falha segura).
export function GestaoDasPostagens({
  postagens,
  eventos,
  assuntos,
  pessoas,
  usuarioId,
  hoje,
  instagram,
}: {
  postagens: PostagemDaTela[];
  eventos: EventoDaAgenda[];
  assuntos: AssuntoDaTela[];
  pessoas: { id: string; nome: string }[];
  usuarioId: string;
  hoje: string;
  instagram: string;
}) {
  const router = useRouter();
  const parametros = useSearchParams();
  const noCelular = useNoCelular();
  const aba = abaDasPostagensDaUrl(parametros.get("aba"));
  const mes = mesDasPostagensDaUrl(parametros.get("mes"), hoje);
  const vistaPedida = vistaDasPostagensDaUrl(parametros.get("vista"));
  const vista = vistaPedida ?? (noCelular === null ? null : noCelular ? "lista" : "mes");

  const [filtro, setFiltro] = useState<string | null>(null);
  const [filtroDasIdeias, setFiltroDasIdeias] = useState<string | null>(null);
  const [diaEscolhido, setDiaEscolhido] = useState<{ mes: string; dia: string } | null>(null);
  const [folha, setFolha] = useState<{ chave: number; inicial: Rascunho; foco: "titulo" | "data" | "folha" } | null>(
    null,
  );
  const [ocultas, setOcultas] = useState<ReadonlySet<string>>(() => new Set());
  const [marcas, setMarcas] = useState<ReadonlyMap<string, Marca>>(() => new Map());
  const apagarPendente = useRef<ApagarPendente | null>(null);
  const voltarFocoPara = useRef<HTMLElement | null>(null);
  const botaoNovo = useRef<HTMLButtonElement>(null);
  const mostrarNaLista = useRef<string | null>(null);

  // Quando os posts chegam de novo do servidor, as marcas já respondidas saem: vale o que veio (estado derivado).
  const [doServidor, setDoServidor] = useState(postagens);
  if (doServidor !== postagens) {
    setDoServidor(postagens);
    setMarcas((atuais) => new Map([...atuais].filter(([, marca]) => marca.emVoo)));
  }

  const posts = useMemo(
    () =>
      postagens
        .filter((post) => !ocultas.has(post.id))
        .map((post) => {
          const marca = marcas.get(post.id);
          return marca ? { ...post, situacao: marca.situacao } : post;
        }),
    [postagens, ocultas, marcas],
  );
  const mapaDeAssuntos = useMemo(() => new Map(assuntos.map((assunto) => [assunto.id, assunto])), [assuntos]);
  const eventosDoDia = useMemo(() => agrupar(eventos, (evento) => evento.data), [eventos]);
  const postsPorMes = useMemo(() => {
    const comData = posts.filter((post) => post.data !== null);
    return new Map([...agrupar(comData, (post) => post.data!.slice(0, 7))].map(([doMes, lista]) => [doMes, lista.length]));
  }, [posts]);
  const postsDoDia = useMemo(() => {
    const visiveis = posts.filter((post) => post.data !== null && (filtro === null || post.assuntoId === filtro));
    return new Map([...agrupar(visiveis, (post) => post.data!)].map(([dia, lista]) => [dia, ordenarNoDia(lista)]));
  }, [posts, filtro]);

  const ideias = posts.filter((post) => post.data === null);
  const numeros = contadoresDoMes(posts, mes);
  const passaram = osQuePassaramDoDia(posts, hoje);
  const nomeDoFiltro = filtro === null ? null : (mapaDeAssuntos.get(filtro)?.nome ?? null);
  const diaSelecionado =
    diaEscolhido?.mes === mes ? diaEscolhido.dia : hoje.slice(0, 7) === mes ? hoje : `${mes}-01`;

  function irPara(novos: Parameters<typeof enderecoDasPostagensCom>[1]) {
    mostrarNaLista.current = null;
    irParaSemNavegar(enderecoDasPostagensCom(new URLSearchParams(parametros), novos));
  }

  // "Ver" troca de mês e de vista; o post só existe na tela depois disso, então a rolagem espera ele aparecer.
  useEffect(() => {
    if (mostrarNaLista.current === null) return;
    const alvo = document.querySelector<HTMLElement>(
      `[data-testid="postagens-lista"] [data-abrir-postagem="${mostrarNaLista.current}"]`,
    );
    if (!alvo) return;
    mostrarNaLista.current = null;
    alvo.scrollIntoView({ block: "center" });
    alvo.focus({ preventScroll: true });
  });

  function verOMaisAntigo() {
    const [maisAntigo] = passaram;
    if (!maisAntigo?.data) return;
    setFiltro(null);
    setDiaEscolhido({ mes: maisAntigo.data.slice(0, 7), dia: maisAntigo.data });
    irPara({ mes: maisAntigo.data.slice(0, 7), vista: "lista" });
    mostrarNaLista.current = maisAntigo.id;
  }

  // ——— A folha ———

  function abrirFolha(inicial: Rascunho, foco: "titulo" | "data" | "folha") {
    voltarFocoPara.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setFolha({ chave: Date.now(), inicial, foco });
  }

  function idDoAssunto(chave: string): string {
    return (assuntos.find((assunto) => assunto.chave === chave) ?? assuntos[0]).id;
  }

  function abrirNovo(data: string | null, campos: Partial<Rascunho> = {}) {
    abrirFolha(
      {
        id: null,
        titulo: "",
        formato: "foto",
        data,
        hora: null,
        assuntoId: (aba === "ideias" ? filtroDasIdeias : filtro) ?? idDoAssunto("ceramica"),
        legenda: "",
        responsavelId: usuarioId,
        situacao: "planejado",
        link: null,
        eventoId: null,
        ...campos,
      },
      "titulo",
    );
  }

  function abrirPost(post: PostagemDaTela) {
    abrirFolha(post, "folha");
  }

  function abrirDivulgacao(evento: EventoDaAgenda) {
    abrirNovo(diaDaDivulgacao(evento.data, hoje), {
      formato: "carrossel",
      titulo: tituloDaDivulgacao(evento),
      assuntoId: idDoAssunto(chaveDoAssuntoDaDivulgacao(evento.titulo)),
      eventoId: evento.id,
    });
  }

  function devolverFoco() {
    const alvo = voltarFocoPara.current;
    (alvo?.isConnected && alvo !== document.body ? alvo : botaoNovo.current)?.focus({ preventScroll: true });
  }

  // Depois de salvar, o calendário vai ao mês do post, e o filtro que o esconderia sai: a pessoa vê onde ele ficou.
  function aoSalvar(salvo: PostSalvo) {
    // O cartão da ideia que ganhou dia vai sumir da aba: o foco não pode ir embora com ele.
    if (aba === "ideias" && salvo.data !== null) voltarFocoPara.current = botaoNovo.current;
    setFolha(null);
    toast.success(toastSalvo(salvo.data, salvo.hora));
    if (salvo.data !== null) {
      const mesDoPost = salvo.data.slice(0, 7);
      if (filtro !== null && filtro !== salvo.assuntoId) setFiltro(null);
      setDiaEscolhido({ mes: mesDoPost, dia: salvo.data });
      if (mesDoPost !== mes) irPara({ mes: mesDoPost });
    }
    router.refresh();
  }

  // ——— O círculo ✓ ———

  async function mudarSituacao(id: string, de: Situacao, para: Situacao): Promise<boolean> {
    setMarcas((atuais) => new Map(atuais).set(id, { situacao: para, emVoo: true }));
    const resposta = await mudarSituacaoDaPostagem({ id, de, para }).catch(() => ({
      ok: false as const,
      erro: FRASE_FALHA_AO_SALVAR,
    }));
    setMarcas((atuais) => {
      const novas = new Map(atuais);
      if (resposta.ok) novas.set(id, { situacao: para, emVoo: false });
      else novas.delete(id);
      return novas;
    });
    if (!resposta.ok) toast.error(resposta.erro);
    router.refresh();
    return resposta.ok;
  }

  async function marcar(post: PostagemDaTela) {
    if (marcas.get(post.id)?.emVoo) return;
    const antes = post.situacao;
    const depois: Situacao = antes === "postado" ? "pronto" : "postado";
    if (!(await mudarSituacao(post.id, antes, depois))) return;
    toast.success(depois === "postado" ? TOAST_POSTADO : TOAST_VOLTOU, {
      duration: DURACAO_DO_DESFAZER,
      action: {
        label: ROTULO_DESFAZER,
        onClick: () => {
          void mudarSituacao(post.id, depois, antes).then((ok) => {
            if (ok) toast.success(TOAST_DESFEITO);
          });
        },
      },
    });
  }

  // ——— Apagar ———

  function mostrarDeNovo(id: string) {
    setOcultas((atuais) => {
      const novas = new Set(atuais);
      novas.delete(id);
      return novas;
    });
  }

  function resolver(pendente: ApagarPendente): boolean {
    if (pendente.resolvido) return false;
    pendente.resolvido = true;
    if (apagarPendente.current === pendente) apagarPendente.current = null;
    return true;
  }

  async function efetivar(pendente: ApagarPendente) {
    if (!resolver(pendente)) return;
    const resposta = await apagarPostagem({ id: pendente.id }).catch(() => ({
      ok: false as const,
      erro: FRASE_FALHA_AO_APAGAR,
    }));
    if (!resposta.ok) {
      mostrarDeNovo(pendente.id);
      toast.error(resposta.erro);
    }
    router.refresh();
  }

  function apagarComDesfazer(id: string) {
    voltarFocoPara.current = botaoNovo.current;
    setFolha(null);
    const anterior = apagarPendente.current;
    if (anterior) {
      void efetivar(anterior);
      toast.dismiss(anterior.aviso);
    }
    setOcultas((atuais) => new Set(atuais).add(id));
    const pendente: ApagarPendente = { id, aviso: 0, resolvido: false };
    apagarPendente.current = pendente;
    pendente.aviso = toast.success(TOAST_APAGADO, {
      duration: DURACAO_DO_DESFAZER,
      action: {
        label: ROTULO_DESFAZER,
        onClick: () => {
          if (!resolver(pendente)) return;
          mostrarDeNovo(id);
          toast.success(TOAST_DESFEITO);
        },
      },
      onAutoClose: () => void efetivar(pendente),
      onDismiss: () => void efetivar(pendente),
    });
  }

  // ——— As abas ———

  function aoTeclarNasAbas(evento: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(evento.key)) return;
    evento.preventDefault();
    const outra =
      evento.key === "Home" ? "calendario" : evento.key === "End" ? "ideias" : aba === "ideias" ? "calendario" : "ideias";
    document.getElementById(`postagens-aba-${outra}`)?.focus();
    if (outra !== aba) irPara({ aba: outra });
  }

  const calendario: Calendario = {
    hoje,
    assuntos: mapaDeAssuntos,
    postsDoDia,
    eventosDoDia,
    posts,
    aoAbrir: abrirPost,
    aoMarcar: (post) => void marcar(post),
    aoDivulgar: abrirDivulgacao,
    aoCriarNoDia: (data) => abrirNovo(data),
  };
  const aviso = passaram.length > 0 ? avisoPassaram(passaram.length) : null;
  const tituloDoCalendario = tituloDoMes(mes);
  // Quem faz: as pessoas ativas e, num post de alguém que saiu, também essa pessoa.
  const postNaFolha = folha?.inicial.id ? postagens.find((post) => post.id === folha.inicial.id) : undefined;
  const pessoasDaFolha =
    postNaFolha && !pessoas.some((pessoa) => pessoa.id === postNaFolha.responsavelId)
      ? [...pessoas, { id: postNaFolha.responsavelId, nome: postNaFolha.responsavelNome }]
      : pessoas;

  return (
    <>
      <CabecalhoPagina titulo={TITULO_POSTAGENS}>
        <Button
          ref={botaoNovo}
          type="button"
          data-testid="postagens-nova"
          onClick={() => abrirNovo(aba === "ideias" ? null : diaSugeridoNoMes(posts, mes, hoje))}
          className="min-h-[44px] px-4"
        >
          {ROTULO_NOVO_POST}
        </Button>
      </CabecalhoPagina>

      <div className="flex flex-col gap-3 px-4 py-4 md:px-8">
        <p className="text-apoio text-tinta-fraca">{subtituloDasPostagens(instagram)}</p>

        <div
          role="tablist"
          aria-label={ARIA_ABAS}
          onKeyDown={aoTeclarNasAbas}
          className="bg-muted flex max-w-[420px] gap-1 rounded-md p-1"
        >
          {ABAS.map((opcao) => (
            <button
              key={opcao}
              id={`postagens-aba-${opcao}`}
              type="button"
              role="tab"
              aria-selected={opcao === aba}
              aria-controls="postagens-painel"
              tabIndex={opcao === aba ? 0 : -1}
              onClick={() => {
                if (opcao !== aba) irPara({ aba: opcao });
              }}
              className={cn(
                "text-corpo focus-visible:ring-ring min-h-[44px] flex-1 rounded-sm px-1 font-medium focus-visible:ring-2 focus-visible:outline-none",
                opcao === aba
                  ? "bg-background text-foreground font-semibold shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {opcao === "calendario" ? ROTULO_ABA_CALENDARIO : rotuloDaAbaIdeias(ideias.length)}
            </button>
          ))}
        </div>

        <div id="postagens-painel" role="tabpanel" aria-labelledby={`postagens-aba-${aba}`}>
          {aba === "ideias" ? (
            <Ideias
              ideias={ideias}
              assuntos={mapaDeAssuntos}
              filtro={filtroDasIdeias}
              aoFiltrar={setFiltroDasIdeias}
              aoAgendar={(post) => abrirFolha({ ...post, data: diaSugeridoNoMes(posts, mes, hoje) }, "data")}
              aoAbrir={abrirPost}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {aviso ? (
                <div
                  data-testid="postagens-passaram"
                  className="bg-atencao-fundo text-apoio text-tinta flex flex-wrap items-center justify-between gap-2 rounded-md py-1.5 pr-1.5 pl-3.5"
                >
                  <p>
                    <strong>{aviso.forte}</strong> {aviso.pergunta}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={ARIA_VER}
                    onClick={verOMaisAntigo}
                    className="min-h-[44px] px-4"
                  >
                    {ROTULO_VER}
                  </Button>
                </div>
              ) : null}

              <MesesDoAno mes={mes} hoje={hoje} postsPorMes={postsPorMes} aoEscolher={(novo) => irPara({ mes: novo })} />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 data-testid="postagens-titulo-do-mes" className="font-titulo text-tinta text-2xl font-semibold">
                  {tituloDoCalendario[0].toUpperCase() + tituloDoCalendario.slice(1)}
                </h2>
                <div
                  role="group"
                  aria-label={ARIA_VISTAS}
                  className="border-borda-forte bg-superficie flex overflow-hidden rounded-md border"
                >
                  {VISTAS.map((opcao) => (
                    <button
                      key={opcao.valor}
                      type="button"
                      aria-pressed={vista === opcao.valor}
                      onClick={() => irPara({ vista: opcao.valor })}
                      className={cn(
                        "text-apoio text-tinta focus-visible:ring-ring min-h-[44px] px-3.5 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
                        vista === opcao.valor ? "bg-superficie-2 font-semibold" : null,
                      )}
                    >
                      {opcao.rotulo}
                    </button>
                  ))}
                </div>
              </div>

              <dl data-testid="postagens-numeros" className="grid grid-cols-3 gap-1.5 min-[561px]:flex min-[561px]:gap-2">
                {[
                  { chave: "feed", rotulo: ROTULO_NO_FEED, valor: numeros.feed },
                  { chave: "stories", rotulo: ROTULO_STORIES, valor: numeros.stories },
                  { chave: "postados", rotulo: ROTULO_POSTADOS, valor: numeros.postados },
                ].map((numero) => (
                  <div
                    key={numero.chave}
                    data-testid={`postagens-numero-${numero.chave}`}
                    className="bg-superficie border-borda flex flex-col-reverse rounded-lg border px-3 py-1.5 min-[561px]:min-w-[110px] min-[561px]:py-2"
                  >
                    <dt className="text-tinta-fraca text-[13px] leading-snug">{numero.rotulo}</dt>
                    <dd
                      className={cn(
                        "font-titulo text-[22px] leading-7 font-bold",
                        numero.chave === "postados" ? "text-sucesso" : "text-tinta",
                      )}
                    >
                      {numero.valor}
                    </dd>
                  </div>
                ))}
              </dl>

              <FiltrosDeAssunto
                assuntos={assuntos}
                escolhido={filtro}
                aoEscolher={setFiltro}
                testId="postagens-filtros"
              />

              {numeros.total === 0 || nomeDoFiltro !== null ? (
                <div data-testid="postagens-nota" className="text-tinta-fraca text-[13px]">
                  {numeros.total === 0 ? <p>{fraseMesVazio(mes)}</p> : null}
                  {nomeDoFiltro !== null ? (
                    <p>
                      {NOTA_DO_FILTRO_ANTES}
                      <strong>{nomeDoFiltro}</strong>
                      {NOTA_DO_FILTRO_DEPOIS}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {vista !== "lista" ? (
                <div className={vista === null ? "max-[721px]:hidden" : undefined}>
                  <GradeDoMes
                    mes={mes}
                    calendario={calendario}
                    noCelular={noCelular === true}
                    diaSelecionado={diaSelecionado}
                    aoSelecionarDia={(dia) => setDiaEscolhido({ mes, dia })}
                  />
                </div>
              ) : null}
              {vista !== "mes" ? (
                <div className={vista === null ? "min-[721px]:hidden" : undefined}>
                  <ListaDoMes
                    mes={mes}
                    calendario={calendario}
                    nomeDoFiltro={nomeDoFiltro}
                    aoCriarNaSemana={(segunda) => abrirNovo(diaSugeridoNaSemana(posts, segunda, hoje))}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {folha ? (
        <FolhaDaPostagem
          key={folha.chave}
          inicial={folha.inicial}
          foco={folha.foco}
          assuntos={assuntos}
          pessoas={pessoasDaFolha}
          sugerirDia={() => diaSugeridoNoMes(posts, mes, hoje)}
          aoFechar={() => setFolha(null)}
          aoSalvar={aoSalvar}
          aoApagar={apagarComDesfazer}
          aoDevolverFoco={devolverFoco}
        />
      ) : null}
    </>
  );
}
