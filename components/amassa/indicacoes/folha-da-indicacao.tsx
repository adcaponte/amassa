"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { reduzirFotoNoNavegador } from "@/lib/fotos/reduzir-no-navegador";
import { criarIndicacao, editarIndicacao, removerIndicacao } from "@/lib/indicacoes/acoes";
import type { IndicacaoNaGestao } from "@/lib/indicacoes/consultas";
import {
  CUPOM_MAXIMO,
  dicaDaLoja,
  inicialDoNome,
  NOTA_MAXIMO,
  reconhecerLoja,
  TIPO_MAXIMO,
  TITULO_MAXIMO,
  tiposParaEscolher,
  URL_MAXIMO,
} from "@/lib/indicacoes/regras";
import {
  DESCRICAO_FOLHA,
  DICA_CUPOM,
  DICA_FOTO,
  DICA_NOTA,
  DURACAO_DO_DESFAZER,
  EXPLICACAO_AFILIADO,
  EXPLICACAO_FIXAR,
  FRASE_CUPOM_INVALIDO,
  FRASE_ESCOLHA_A_FOTO,
  FRASE_FALHA_AO_SALVAR,
  FRASE_LINK_INVALIDO,
  FRASE_LINK_LONGO,
  FRASE_NOME_LONGO,
  FRASE_NOME_VAZIO,
  FRASE_NOTA_LONGA,
  FRASE_TIPO_LONGO,
  FRASE_TIPO_VAZIO,
  PLACEHOLDER_LINK,
  PLACEHOLDER_NOME,
  ROTULO_AFILIADO,
  ROTULO_CANCELAR,
  ROTULO_CUPOM,
  ROTULO_DESFAZER,
  ROTULO_DESFAZER_FOTO,
  ROTULO_ESCOLHER_FOTO,
  ROTULO_FIXAR,
  ROTULO_FOTO,
  ROTULO_GRAVANDO,
  ROTULO_GRAVAR,
  ROTULO_LINK,
  ROTULO_MOSTRAR_NO_SITE,
  ROTULO_NOME,
  ROTULO_NOME_DO_NOVO_TIPO,
  ROTULO_NOTA,
  ROTULO_NOVO_TIPO_OPCAO,
  ROTULO_REMOVER,
  ROTULO_TIPO,
  ROTULO_TIRAR_FOTO,
  ROTULO_TROCAR_FOTO,
  TEXTO_FOTO_SAI,
  TEXTO_PREPARANDO_FOTO,
  TITULO_FOLHA_EDITAR,
  TITULO_FOLHA_NOVA,
  TOAST_ATUALIZADA,
  TOAST_CRIADA_ESCONDIDA,
  TOAST_CRIADA_NO_SITE,
  TOAST_DESFEITO,
} from "@/lib/indicacoes/textos";
import { urlDaFotoNaGestao } from "@/lib/indicacoes/urls";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

import { ConfirmarRemoverIndicacao } from "./confirmar-remover-indicacao";

const OPCAO_NOVO_TIPO = "__novo";

type Campo = "url" | "titulo" | "nota" | "tipo" | "novoTipo" | "cupom" | "foto";

// A frase do servidor diz em que campo está o problema — o foco vai para ele.
function campoDaFrase(frase: string): Campo | null {
  if (frase === FRASE_LINK_INVALIDO || frase === FRASE_LINK_LONGO) return "url";
  if (frase === FRASE_NOME_VAZIO || frase === FRASE_NOME_LONGO) return "titulo";
  if (frase === FRASE_NOTA_LONGA) return "nota";
  if (frase === FRASE_TIPO_VAZIO || frase === FRASE_TIPO_LONGO) return "tipo";
  if (frase === FRASE_CUPOM_INVALIDO) return "cupom";
  if (frase === FRASE_ESCOLHA_A_FOTO) return "foto";
  return null;
}

// O que fazer com a foto ao gravar: deixar como está, trocar pela escolhida agora, ou tirar.
type EstadoDaFoto = { acao: "manter" } | { acao: "trocar"; arquivo: File; previa: string } | { acao: "tirar" };

// Uma linha "interruptor" da folha (protótipo `.liga`): o rótulo e a explicação à esquerda, o `Switch` à direita;
// a linha inteira tem 44 px e o rótulo também liga/desliga.
function LinhaDeInterruptor({
  id,
  rotulo,
  explicacao,
  ligado,
  aoMudar,
  desabilitado,
  testId,
}: {
  id: string;
  rotulo: string;
  explicacao?: string;
  ligado: boolean;
  aoMudar: (valor: boolean) => void;
  desabilitado: boolean;
  testId: string;
}) {
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3">
      <label
        htmlFor={id}
        className="text-corpo text-tinta flex min-h-[44px] flex-1 cursor-pointer flex-col justify-center"
      >
        <span>{rotulo}</span>
        {explicacao ? <span className="text-apoio text-tinta-fraca">{explicacao}</span> : null}
      </label>
      <Switch id={id} data-testid={testId} checked={ligado} disabled={desabilitado} onCheckedChange={aoMudar} />
    </div>
  );
}

// Os campos que o "Desfazer" de uma edição devolve. A foto fica como está (decidido: o Desfazer da edição não
// restaura a foto — o arquivo antigo já saiu do disco).
function formularioDosValores(indicacao: IndicacaoNaGestao): FormData {
  const dados = new FormData();
  dados.set("id", indicacao.id);
  dados.set("url", indicacao.url);
  dados.set("titulo", indicacao.titulo);
  dados.set("nota", indicacao.nota ?? "");
  dados.set("tipo", indicacao.tipo);
  dados.set("cupom", indicacao.cupom ?? "");
  dados.set("afiliado", String(indicacao.afiliado));
  dados.set("fixada", String(indicacao.fixada));
  dados.set("mostrarNoSite", String(indicacao.mostrarNoSite));
  dados.set("foto", "manter");
  return dados;
}

export type FolhaDaIndicacaoProps = {
  aberta: boolean;
  aoFechar: () => void;
  // `null` = nova; senão, a indicação sendo editada.
  indicacao: IndicacaoNaGestao | null;
  tiposUsados: string[];
  // Só na edição: "Remover" confirmado. Quem chama esconde a linha e remove quando o aviso acabar (D-08).
  aoRemover?: (indicacao: IndicacaoNaGestao) => void;
};

// A folha "Nova indicação" / "Editar indicação" (quick 261215-0og; briefing §5 e o protótipo). Os campos, os
// rótulos e as dicas são os do protótipo. Ao colar ou digitar o link, a dica diz a loja (`dicaDaLoja`) e "Link de
// afiliado" liga sozinho numa das lojas conhecidas (e desliga num site qualquer) — dá para desligar à mão (D-10).
// A foto é reduzida no navegador antes do envio (como no portfólio) e o servidor a quadra em 480 px. O servidor
// valida tudo de novo (Zod) e devolve a frase do campo errado; o foco vai para ele. Gravar fecha a folha com um
// aviso de 7 s com "Desfazer" (D-08): na criação, remove a recém-criada; na edição, volta os campos de antes.
export function FolhaDaIndicacao({ aberta, aoFechar, indicacao, tiposUsados, aoRemover }: FolhaDaIndicacaoProps) {
  const router = useRouter();
  const ids = {
    url: useId(),
    dicaUrl: useId(),
    titulo: useId(),
    nota: useId(),
    dicaNota: useId(),
    tipo: useId(),
    novoTipo: useId(),
    cupom: useId(),
    foto: useId(),
    dicaFoto: useId(),
    afiliado: useId(),
    fixada: useId(),
    noSite: useId(),
    erro: useId(),
  };
  const tipos = tiposParaEscolher(tiposUsados);

  const [url, setUrl] = useState(indicacao?.url ?? "");
  const [titulo, setTitulo] = useState(indicacao?.titulo ?? "");
  const [nota, setNota] = useState(indicacao?.nota ?? "");
  const [tipo, setTipo] = useState(indicacao?.tipo ?? tipos[0]);
  const [novoTipo, setNovoTipo] = useState("");
  const [cupom, setCupom] = useState(indicacao?.cupom ?? "");
  const [afiliado, setAfiliado] = useState(indicacao?.afiliado ?? false);
  const [fixada, setFixada] = useState(indicacao?.fixada ?? false);
  const [mostrarNoSite, setMostrarNoSite] = useState(indicacao?.mostrarNoSite ?? true);
  const [foto, setFoto] = useState<EstadoDaFoto>({ acao: "manter" });
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [confirmandoRemocao, setConfirmandoRemocao] = useState(false);
  const [erro, setErro] = useState<{ frase: string; campo: Campo | null } | null>(null);
  const campoParaFocar = useRef<Campo | null>(null);

  const refs = {
    url: useRef<HTMLInputElement>(null),
    titulo: useRef<HTMLInputElement>(null),
    nota: useRef<HTMLTextAreaElement>(null),
    tipo: useRef<HTMLSelectElement>(null),
    novoTipo: useRef<HTMLInputElement>(null),
    cupom: useRef<HTMLInputElement>(null),
    foto: useRef<HTMLInputElement>(null),
  };

  // A pré-visualização local é um `blob:` — sai da memória quando trocada ou quando a folha fecha.
  const previa = foto.acao === "trocar" ? foto.previa : null;
  useEffect(() => {
    if (!previa) return;
    return () => URL.revokeObjectURL(previa);
  }, [previa]);

  const ocupado = salvando || preparandoFoto;

  function mostrarErro(frase: string) {
    const campo = campoDaFrase(frase);
    const campoReal = campo === "tipo" && tipo === OPCAO_NOVO_TIPO ? "novoTipo" : campo;
    setErro({ frase, campo: campoReal });
    campoParaFocar.current = campoReal;
  }

  // O foco espera o "salvando" acabar: campo `disabled` não recebe foco, e o `requestAnimationFrame` de antes às
  // vezes chegava primeiro (o e2e (h) falhou 2 de 10 em 21/12/2026).
  useEffect(() => {
    if (salvando || campoParaFocar.current === null) return;
    refs[campoParaFocar.current].current?.focus();
    campoParaFocar.current = null;
  });

  function mudarLink(valor: string) {
    setUrl(valor);
    if (erro?.campo === "url") setErro(null);
    const loja = reconhecerLoja(valor);
    if (loja !== null) setAfiliado(loja.conhecida);
  }

  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    setPreparandoFoto(true);
    try {
      const reduzida = await reduzirFotoNoNavegador(arquivo);
      setFoto({ acao: "trocar", arquivo: reduzida, previa: URL.createObjectURL(reduzida) });
      if (erro?.campo === "foto") setErro(null);
    } finally {
      setPreparandoFoto(false);
      if (refs.foto.current) refs.foto.current.value = "";
    }
  }

  function montarFormulario(): FormData {
    const dados = new FormData();
    if (indicacao) dados.set("id", indicacao.id);
    dados.set("url", url);
    dados.set("titulo", titulo);
    dados.set("nota", nota);
    dados.set("tipo", tipo === OPCAO_NOVO_TIPO ? novoTipo : tipo);
    dados.set("cupom", cupom);
    dados.set("afiliado", String(afiliado));
    dados.set("fixada", String(fixada));
    dados.set("mostrarNoSite", String(mostrarNoSite));
    dados.set("foto", foto.acao);
    if (foto.acao === "trocar") dados.set("arquivo", foto.arquivo);
    return dados;
  }

  async function desfazerCriacao(id: string) {
    try {
      const resposta = await removerIndicacao({ id });
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      toast.success(TOAST_DESFEITO);
    } catch {
      toast.error(FRASE_FALHA_AO_SALVAR);
    } finally {
      router.refresh();
    }
  }

  async function desfazerEdicao(antes: IndicacaoNaGestao) {
    try {
      const resposta = await editarIndicacao(formularioDosValores(antes));
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      toast.success(TOAST_DESFEITO);
    } catch {
      toast.error(FRASE_FALHA_AO_SALVAR);
    } finally {
      router.refresh();
    }
  }

  async function gravar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    setSalvando(true);
    setErro(null);
    try {
      if (indicacao) {
        const antes = indicacao;
        const resposta = await editarIndicacao(montarFormulario());
        if (!resposta.ok) {
          mostrarErro(resposta.erro);
          return;
        }
        toast.success(TOAST_ATUALIZADA, {
          duration: DURACAO_DO_DESFAZER,
          action: { label: ROTULO_DESFAZER, onClick: () => void desfazerEdicao(antes) },
        });
      } else {
        const resposta = await criarIndicacao(montarFormulario());
        if (!resposta.ok) {
          mostrarErro(resposta.erro);
          return;
        }
        const { id } = resposta.dados;
        toast.success(mostrarNoSite ? TOAST_CRIADA_NO_SITE : TOAST_CRIADA_ESCONDIDA, {
          duration: DURACAO_DO_DESFAZER,
          action: { label: ROTULO_DESFAZER, onClick: () => void desfazerCriacao(id) },
        });
      }
      aoFechar();
      router.refresh();
    } catch {
      mostrarErro(FRASE_FALHA_AO_SALVAR);
    } finally {
      setSalvando(false);
    }
  }

  const dica = dicaDaLoja(url);
  const erroDe = (campo: Campo) => (erro?.campo === campo ? ids.erro : undefined);
  const classeDoCampo = "min-h-[44px] text-base md:text-base";
  const temFotoGuardada = indicacao?.fotoId != null;
  const srcDaMiniatura =
    foto.acao === "trocar"
      ? foto.previa
      : foto.acao === "manter" && indicacao?.fotoId
        ? urlDaFotoNaGestao(indicacao.fotoId)
        : null;
  const temFotoNaTela = srcDaMiniatura !== null;

  return (
    <Dialog
      open={aberta}
      onOpenChange={(novoValor) => {
        if (!novoValor && !salvando) aoFechar();
      }}
    >
      <Folha data-testid="folha-da-indicacao">
        <form onSubmit={gravar} noValidate className="flex min-h-0 flex-1 flex-col">
          <FolhaCabecalho
            titulo={indicacao ? TITULO_FOLHA_EDITAR : TITULO_FOLHA_NOVA}
            descricao={DESCRICAO_FOLHA}
            aoFechar={aoFechar}
            fecharDesabilitado={salvando}
          />
          <FolhaCorpo className="gap-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.url} className="text-corpo text-tinta font-semibold">
                {ROTULO_LINK}
              </label>
              <Input
                ref={refs.url}
                id={ids.url}
                type="url"
                inputMode="url"
                autoComplete="off"
                data-testid="indicacao-campo-link"
                value={url}
                maxLength={URL_MAXIMO}
                placeholder={PLACEHOLDER_LINK}
                disabled={salvando}
                aria-invalid={erro?.campo === "url"}
                aria-describedby={[ids.dicaUrl, erroDe("url")].filter(Boolean).join(" ")}
                onChange={(evento) => mudarLink(evento.target.value)}
                className={classeDoCampo}
              />
              <p id={ids.dicaUrl} data-testid="indicacao-dica-loja" className="text-apoio text-tinta-fraca min-h-5">
                {dica}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.titulo} className="text-corpo text-tinta font-semibold">
                {ROTULO_NOME}
              </label>
              <Input
                ref={refs.titulo}
                id={ids.titulo}
                data-testid="indicacao-campo-nome"
                value={titulo}
                maxLength={TITULO_MAXIMO}
                placeholder={PLACEHOLDER_NOME}
                disabled={salvando}
                aria-invalid={erro?.campo === "titulo"}
                aria-describedby={erroDe("titulo")}
                onChange={(evento) => setTitulo(evento.target.value)}
                className={classeDoCampo}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.nota} className="text-corpo text-tinta font-semibold">
                {ROTULO_NOTA}
              </label>
              <p id={ids.dicaNota} className="text-apoio text-tinta-fraca">
                {DICA_NOTA}
              </p>
              <Textarea
                ref={refs.nota}
                id={ids.nota}
                data-testid="indicacao-campo-nota"
                value={nota}
                maxLength={NOTA_MAXIMO}
                rows={3}
                disabled={salvando}
                aria-invalid={erro?.campo === "nota"}
                aria-describedby={[ids.dicaNota, erroDe("nota")].filter(Boolean).join(" ")}
                onChange={(evento) => setNota(evento.target.value)}
                className="min-h-[70px] text-base md:text-base"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={ids.tipo} className="text-corpo text-tinta font-semibold">
                  {ROTULO_TIPO}
                </label>
                <select
                  ref={refs.tipo}
                  id={ids.tipo}
                  data-testid="indicacao-campo-tipo"
                  value={tipo}
                  disabled={salvando}
                  aria-invalid={erro?.campo === "tipo"}
                  aria-describedby={erroDe("tipo")}
                  onChange={(evento) => {
                    setTipo(evento.target.value);
                    if (evento.target.value === OPCAO_NOVO_TIPO) {
                      requestAnimationFrame(() => refs.novoTipo.current?.focus());
                    }
                  }}
                  className="border-input bg-superficie text-tinta focus-visible:ring-ring min-h-[44px] w-full rounded-md border px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
                >
                  {tipos.map((opcao) => (
                    <option key={opcao} value={opcao}>
                      {opcao}
                    </option>
                  ))}
                  <option value={OPCAO_NOVO_TIPO}>{ROTULO_NOVO_TIPO_OPCAO}</option>
                </select>
                {tipo === OPCAO_NOVO_TIPO ? (
                  <>
                    <label htmlFor={ids.novoTipo} className="sr-only">
                      {ROTULO_NOME_DO_NOVO_TIPO}
                    </label>
                    <Input
                      ref={refs.novoTipo}
                      id={ids.novoTipo}
                      data-testid="indicacao-campo-novo-tipo"
                      value={novoTipo}
                      maxLength={TIPO_MAXIMO}
                      placeholder={ROTULO_NOME_DO_NOVO_TIPO}
                      disabled={salvando}
                      aria-invalid={erro?.campo === "novoTipo"}
                      aria-describedby={erroDe("novoTipo")}
                      onChange={(evento) => setNovoTipo(evento.target.value)}
                      className={classeDoCampo}
                    />
                  </>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={ids.cupom} className="text-corpo text-tinta font-semibold">
                  {ROTULO_CUPOM} <span className="text-apoio text-tinta-fraca font-normal">{DICA_CUPOM}</span>
                </label>
                <Input
                  ref={refs.cupom}
                  id={ids.cupom}
                  data-testid="indicacao-campo-cupom"
                  value={cupom}
                  maxLength={CUPOM_MAXIMO}
                  autoCapitalize="characters"
                  autoComplete="off"
                  disabled={salvando}
                  aria-invalid={erro?.campo === "cupom"}
                  aria-describedby={erroDe("cupom")}
                  onChange={(evento) => setCupom(evento.target.value)}
                  className={`${classeDoCampo} uppercase`}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5" data-testid="indicacao-foto">
              <p className="text-corpo text-tinta font-semibold">
                {ROTULO_FOTO}{" "}
                <span id={ids.dicaFoto} className="text-apoio text-tinta-fraca font-normal">
                  {DICA_FOTO}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  aria-hidden="true"
                  className="bg-superficie-2 text-tinta relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg text-xl font-semibold"
                >
                  {inicialDoNome(titulo || "?")}
                  {srcDaMiniatura ? (
                    // A miniatura vem da rota da gestão (o byte de 480 px) ou da prévia local (`blob:`).
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={srcDaMiniatura}
                      alt=""
                      width={56}
                      height={56}
                      data-testid="indicacao-foto-miniatura"
                      className="absolute inset-0 size-full object-cover"
                    />
                  ) : null}
                </span>
                {/* O input mora dentro do rótulo-botão: tocar abre a galeria (ou a câmera) do celular. */}
                <label
                  htmlFor={ids.foto}
                  className={`border-borda-forte text-tinta focus-within:ring-acento inline-flex min-h-[44px] cursor-pointer items-center rounded-md border px-4 font-semibold focus-within:ring-2 ${
                    ocupado ? "pointer-events-none opacity-50" : ""
                  }`}
                >
                  {preparandoFoto ? TEXTO_PREPARANDO_FOTO : temFotoNaTela ? ROTULO_TROCAR_FOTO : ROTULO_ESCOLHER_FOTO}
                  <input
                    ref={refs.foto}
                    id={ids.foto}
                    type="file"
                    accept="image/*"
                    data-testid="indicacao-foto-entrada"
                    disabled={ocupado}
                    aria-describedby={[ids.dicaFoto, erroDe("foto")].filter(Boolean).join(" ")}
                    onChange={(evento) => void escolherFoto(evento.target.files?.[0])}
                    className="sr-only"
                  />
                </label>
                {temFotoNaTela ? (
                  <Button
                    type="button"
                    variant="ghost"
                    data-testid="indicacao-foto-tirar"
                    disabled={ocupado}
                    onClick={() => setFoto(temFotoGuardada ? { acao: "tirar" } : { acao: "manter" })}
                    className="min-h-[44px]"
                  >
                    {ROTULO_TIRAR_FOTO}
                  </Button>
                ) : null}
                {foto.acao === "tirar" ? (
                  <>
                    <span data-testid="indicacao-foto-sai" className="text-apoio text-tinta-fraca">
                      {TEXTO_FOTO_SAI}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={ocupado}
                      onClick={() => setFoto({ acao: "manter" })}
                      className="min-h-[44px]"
                    >
                      {ROTULO_DESFAZER_FOTO}
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <LinhaDeInterruptor
                id={ids.afiliado}
                rotulo={ROTULO_AFILIADO}
                explicacao={EXPLICACAO_AFILIADO}
                ligado={afiliado}
                aoMudar={setAfiliado}
                desabilitado={salvando}
                testId="indicacao-campo-afiliado"
              />
              <LinhaDeInterruptor
                id={ids.fixada}
                rotulo={ROTULO_FIXAR}
                explicacao={EXPLICACAO_FIXAR}
                ligado={fixada}
                aoMudar={setFixada}
                desabilitado={salvando}
                testId="indicacao-campo-fixada"
              />
              <LinhaDeInterruptor
                id={ids.noSite}
                rotulo={ROTULO_MOSTRAR_NO_SITE}
                ligado={mostrarNoSite}
                aoMudar={setMostrarNoSite}
                desabilitado={salvando}
                testId="indicacao-campo-no-site"
              />
            </div>
          </FolhaCorpo>
          <FolhaRodape erro={erro?.frase ?? null} idErro={ids.erro} dataTestIdErro="folha-da-indicacao-erro">
            <div className="flex w-full flex-wrap items-center gap-2">
              <Button type="submit" data-testid="indicacao-gravar" disabled={ocupado} className="min-h-[44px]">
                {salvando ? ROTULO_GRAVANDO : ROTULO_GRAVAR}
              </Button>
              <Button type="button" variant="ghost" disabled={salvando} onClick={aoFechar} className="min-h-[44px]">
                {ROTULO_CANCELAR}
              </Button>
              {indicacao && aoRemover ? (
                <Button
                  type="button"
                  variant="ghost"
                  data-testid="indicacao-remover"
                  disabled={salvando}
                  onClick={() => setConfirmandoRemocao(true)}
                  className="text-erro hover:bg-erro-fundo ml-auto min-h-[44px]"
                >
                  {ROTULO_REMOVER}
                </Button>
              ) : null}
            </div>
          </FolhaRodape>
        </form>
      </Folha>
      {indicacao && aoRemover ? (
        <ConfirmarRemoverIndicacao
          aberto={confirmandoRemocao}
          aoMudarAberto={setConfirmandoRemocao}
          titulo={indicacao.titulo}
          cliquesTotal={indicacao.cliquesTotal}
          aoConfirmar={() => {
            setConfirmandoRemocao(false);
            aoRemover(indicacao);
          }}
        />
      ) : null}
    </Dialog>
  );
}
