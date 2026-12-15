"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";

import { definirIndicacaoNoSite, moverIndicacao, removerIndicacao } from "@/lib/indicacoes/acoes";
import type { IndicacaoNaGestao } from "@/lib/indicacoes/consultas";
import { numerosDoTopo } from "@/lib/indicacoes/regras";
import {
  DURACAO_DO_DESFAZER,
  FRASE_FALHA_AO_REMOVER,
  FRASE_FALHA_AO_SALVAR,
  NOTA_DE_RODAPE,
  ROTULO_CLIQUES_30,
  ROTULO_DESFAZER,
  ROTULO_EDITAR,
  ROTULO_ESCONDIDAS,
  ROTULO_NO_SITE,
  ROTULO_NOVA_INDICACAO,
  rotuloDescer,
  rotuloEditar,
  rotuloMostrarNoSiteDe,
  rotuloSubir,
  subtituloDasIndicacoes,
  TAG_AFILIADO,
  TAG_FIXADA,
  TEXTO_VAZIO,
  textoDeCliques,
  textoDoCupom,
  TITULO_INDICACOES,
  TOAST_APARECE,
  TOAST_DESFEITO,
  TOAST_ESCONDIDA,
  TOAST_REMOVIDA,
} from "@/lib/indicacoes/textos";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";

import { FolhaDaIndicacao } from "./folha-da-indicacao";

type Direcao = "subir" | "descer";

// Uma linha da lista (o protótipo, vista "Gestão"): à esquerda, "Subir"/"Descer" (44 × 44 px cada, empilhados);
// no meio, o nome e o meta (tipo, loja, afiliado, fixada, cupom, cliques dos últimos 30 dias); e as ações — o
// interruptor "Mostrar no site" e "Editar". A 320 px as ações descem para uma segunda linha, debaixo do nome.
function LinhaDaIndicacao({
  indicacao,
  primeira,
  ultima,
  movendo,
  aoMover,
  aoEditar,
}: {
  indicacao: IndicacaoNaGestao;
  primeira: boolean;
  ultima: boolean;
  movendo: boolean;
  aoMover: (direcao: Direcao) => void;
  aoEditar: () => void;
}) {
  const router = useRouter();
  // O interruptor responde na hora (estado local) e volta se o servidor recusar; quando a lista chega de novo
  // do servidor com outro valor, o local acompanha (estado derivado, sem efeito).
  const [doServidor, setDoServidor] = useState(indicacao.mostrarNoSite);
  const [ligado, setLigado] = useState(indicacao.mostrarNoSite);
  const [salvando, setSalvando] = useState(false);
  if (doServidor !== indicacao.mostrarNoSite) {
    setDoServidor(indicacao.mostrarNoSite);
    setLigado(indicacao.mostrarNoSite);
  }

  async function gravarNoSite(novo: boolean): Promise<boolean> {
    setSalvando(true);
    setLigado(novo);
    try {
      const resposta = await definirIndicacaoNoSite({ id: indicacao.id, mostrarNoSite: novo });
      if (!resposta.ok) {
        setLigado(!novo);
        toast.error(resposta.erro);
        return false;
      }
      return true;
    } catch {
      setLigado(!novo);
      toast.error(FRASE_FALHA_AO_SALVAR);
      return false;
    } finally {
      setSalvando(false);
      router.refresh();
    }
  }

  async function alternar(novo: boolean) {
    if (!(await gravarNoSite(novo))) return;
    toast.success(novo ? TOAST_APARECE : TOAST_ESCONDIDA, {
      duration: DURACAO_DO_DESFAZER,
      action: {
        label: ROTULO_DESFAZER,
        onClick: () => {
          void gravarNoSite(!novo).then((ok) => {
            if (ok) toast.success(TOAST_DESFEITO);
          });
        },
      },
    });
  }

  return (
    <li
      data-testid="indicacao-linha"
      data-indicacao-id={indicacao.id}
      data-no-site={ligado ? "sim" : "nao"}
      className="bg-superficie border-borda grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 rounded-xl border px-2 py-2 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
    >
      <div className="row-span-2 flex flex-col sm:row-span-1">
        <Button
          type="button"
          variant="ghost"
          data-mover="subir"
          aria-label={rotuloSubir(indicacao.titulo)}
          disabled={primeira || movendo}
          onClick={() => aoMover("subir")}
          className="size-11 p-0"
        >
          <ChevronUp aria-hidden="true" className="size-5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          data-mover="descer"
          aria-label={rotuloDescer(indicacao.titulo)}
          disabled={ultima || movendo}
          onClick={() => aoMover("descer")}
          className="size-11 p-0"
        >
          <ChevronDown aria-hidden="true" className="size-5" />
        </Button>
      </div>

      <div className={`min-w-0 ${ligado ? "" : "opacity-60"}`}>
        <p className="text-corpo text-tinta font-semibold break-words">{indicacao.titulo}</p>
        <p className="text-apoio text-tinta-fraca mt-0.5 flex flex-wrap gap-x-2.5 gap-y-1">
          <span>{indicacao.tipo}</span>
          {indicacao.loja ? <span className="break-all">{indicacao.loja.nome}</span> : null}
          {indicacao.afiliado ? (
            <span className="bg-superficie-2 text-tinta-media rounded-full px-2 text-xs font-semibold">
              {TAG_AFILIADO}
            </span>
          ) : null}
          {indicacao.fixada ? (
            <span className="bg-acento-fundo text-tinta rounded-full px-2 text-xs font-semibold">{TAG_FIXADA}</span>
          ) : null}
          {indicacao.cupom ? <span>{textoDoCupom(indicacao.cupom)}</span> : null}
          <span data-testid="indicacao-cliques">{textoDeCliques(indicacao.cliques30)}</span>
        </p>
      </div>

      <div className="col-start-2 flex items-center gap-3 sm:col-start-3">
        <Switch
          data-testid="indicacao-no-site"
          aria-label={rotuloMostrarNoSiteDe(indicacao.titulo)}
          checked={ligado}
          disabled={salvando}
          onCheckedChange={(valor) => void alternar(valor)}
        />
        <Button
          type="button"
          variant="outline"
          data-testid="indicacao-editar"
          aria-label={rotuloEditar(indicacao.titulo)}
          onClick={aoEditar}
          className="min-h-[44px]"
        >
          {ROTULO_EDITAR}
        </Button>
      </div>
    </li>
  );
}

// Uma remoção à espera do fim do aviso. `resolvida` impede que o "Desfazer" e o fim do aviso (ou a remoção
// seguinte) valham os dois.
type RemocaoPendente = { id: string; aviso: string | number; resolvida: boolean };

// A GESTÃO das indicações (quick 261215-0og; o protótipo, vista "Gestão"): o cabeçalho com "+ Nova indicação", os
// três números do topo, a lista na ordem do site e a nota de rodapé. A folha (criar e editar) mora aqui.
//
// Remover (D-08) segue o molde dos Lembretes (`components/amassa/lembretes/avisos.ts`), simplificado: a linha some
// NA HORA (estado local) e nada vai ao servidor enquanto o aviso "Indicação removida." com "Desfazer" está na tela.
// O aviso acabar (`onAutoClose`) ou ser fechado (`onDismiss`) efetiva a remoção; "Desfazer" devolve a linha e não
// chama nada. UMA remoção pendente por vez: remover outra efetiva a anterior na hora — assim um aviso novo nunca
// esconde o "Desfazer" de uma remoção que seguiria em silêncio. Fechar a página antes do fim do aviso não remove
// (falha segura, como nos Lembretes). Se a remoção falhar, a linha volta e o aviso de erro diz o que fazer.
export function GestaoDasIndicacoes({
  indicacoes,
  tiposUsados,
  dominio,
}: {
  indicacoes: IndicacaoNaGestao[];
  tiposUsados: string[];
  dominio: string;
}) {
  const router = useRouter();
  const [folha, setFolha] = useState<{ chave: number; indicacao: IndicacaoNaGestao | null } | null>(null);
  const [ocultas, setOcultas] = useState<ReadonlySet<string>>(() => new Set());
  const [movendo, setMovendo] = useState(false);
  const remocaoPendente = useRef<RemocaoPendente | null>(null);
  // Depois de subir/descer, o foco volta ao mesmo botão da linha movida (como o protótipo) — ou ao outro, se o
  // mesmo ficou desabilitado na ponta.
  const focoDepoisDeMover = useRef<{ id: string; direcao: Direcao } | null>(null);
  const listaRef = useRef<HTMLUListElement>(null);

  const visiveis = indicacoes.filter((indicacao) => !ocultas.has(indicacao.id));
  const numeros = numerosDoTopo(visiveis);

  useEffect(() => {
    const alvo = focoDepoisDeMover.current;
    if (!alvo || movendo) return;
    focoDepoisDeMover.current = null;
    const linha = listaRef.current?.querySelector(`[data-indicacao-id="${alvo.id}"]`);
    const mesmo = linha?.querySelector<HTMLButtonElement>(`[data-mover="${alvo.direcao}"]`);
    const outro = linha?.querySelector<HTMLButtonElement>(
      `[data-mover="${alvo.direcao === "subir" ? "descer" : "subir"}"]`,
    );
    (mesmo && !mesmo.disabled ? mesmo : outro)?.focus();
  }, [indicacoes, movendo]);

  function voltarLinha(id: string) {
    setOcultas((atuais) => {
      const novas = new Set(atuais);
      novas.delete(id);
      return novas;
    });
  }

  function efetivar(remocao: RemocaoPendente) {
    if (remocao.resolvida) return;
    remocao.resolvida = true;
    if (remocaoPendente.current === remocao) remocaoPendente.current = null;
    const falhou = (frase: string) => {
      voltarLinha(remocao.id);
      toast.error(frase);
    };
    void removerIndicacao({ id: remocao.id })
      .then((resposta) => {
        if (!resposta.ok) falhou(resposta.erro);
      })
      .catch(() => falhou(FRASE_FALHA_AO_REMOVER))
      .finally(() => router.refresh());
  }

  function desfazerRemocao(remocao: RemocaoPendente) {
    if (remocao.resolvida) return;
    remocao.resolvida = true;
    if (remocaoPendente.current === remocao) remocaoPendente.current = null;
    voltarLinha(remocao.id);
    toast.success(TOAST_DESFEITO);
  }

  function removerComDesfazer(indicacao: IndicacaoNaGestao) {
    setFolha(null);
    const anterior = remocaoPendente.current;
    if (anterior) {
      efetivar(anterior);
      toast.dismiss(anterior.aviso);
    }
    setOcultas((atuais) => new Set(atuais).add(indicacao.id));
    const remocao: RemocaoPendente = { id: indicacao.id, aviso: 0, resolvida: false };
    remocaoPendente.current = remocao;
    remocao.aviso = toast.success(TOAST_REMOVIDA, {
      duration: DURACAO_DO_DESFAZER,
      action: { label: ROTULO_DESFAZER, onClick: () => desfazerRemocao(remocao) },
      onAutoClose: () => efetivar(remocao),
      onDismiss: () => efetivar(remocao),
    });
  }

  async function mover(id: string, direcao: Direcao) {
    setMovendo(true);
    focoDepoisDeMover.current = { id, direcao };
    try {
      const resposta = await moverIndicacao({ id, direcao });
      if (!resposta.ok) toast.error(resposta.erro);
    } catch {
      toast.error(FRASE_FALHA_AO_SALVAR);
    } finally {
      setMovendo(false);
      router.refresh();
    }
  }

  return (
    <>
      <CabecalhoPagina titulo={TITULO_INDICACOES}>
        <Button
          type="button"
          data-testid="indicacoes-nova"
          onClick={() => setFolha({ chave: Date.now(), indicacao: null })}
          className="min-h-[44px]"
        >
          {ROTULO_NOVA_INDICACAO}
        </Button>
      </CabecalhoPagina>

      <div className="flex flex-col gap-4 px-4 py-6 md:px-8">
        <p className="text-apoio text-tinta-fraca">{subtituloDasIndicacoes(dominio)}</p>

        <dl data-testid="indicacoes-numeros" className="flex flex-wrap gap-2.5">
          {[
            { rotulo: ROTULO_NO_SITE, valor: numeros.noSite, chave: "no-site" },
            { rotulo: ROTULO_ESCONDIDAS, valor: numeros.escondidas, chave: "escondidas" },
            { rotulo: ROTULO_CLIQUES_30, valor: numeros.cliques30, chave: "cliques-30" },
          ].map((numero) => (
            <div
              key={numero.chave}
              data-testid={`indicacoes-numero-${numero.chave}`}
              className="bg-superficie border-borda flex min-w-[100px] flex-col-reverse rounded-xl border px-4 py-2.5"
            >
              {/* O rótulo vem antes no HTML (dt, depois dd) e o número aparece em cima (flex-col-reverse). */}
              <dt className="text-apoio text-tinta-fraca">{numero.rotulo}</dt>
              <dd className="text-titulo text-tinta font-semibold">{numero.valor}</dd>
            </div>
          ))}
        </dl>

        {visiveis.length === 0 ? (
          <p
            data-testid="indicacoes-vazio-gestao"
            className="border-borda-forte text-tinta-fraca rounded-xl border border-dashed p-7 text-center"
          >
            {TEXTO_VAZIO}
          </p>
        ) : (
          <ul ref={listaRef} data-testid="indicacoes-lista" className="flex flex-col gap-2">
            {visiveis.map((indicacao, indice) => (
              <LinhaDaIndicacao
                key={indicacao.id}
                indicacao={indicacao}
                primeira={indice === 0}
                ultima={indice === visiveis.length - 1}
                movendo={movendo}
                aoMover={(direcao) => void mover(indicacao.id, direcao)}
                aoEditar={() => setFolha({ chave: Date.now(), indicacao })}
              />
            ))}
          </ul>
        )}

        <p className="text-apoio text-tinta-fraca">{NOTA_DE_RODAPE}</p>
      </div>

      {folha ? (
        <FolhaDaIndicacao
          key={folha.chave}
          aberta
          aoFechar={() => setFolha(null)}
          indicacao={folha.indicacao}
          tiposUsados={tiposUsados}
          aoRemover={removerComDesfazer}
        />
      ) : null}
    </>
  );
}
