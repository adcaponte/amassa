"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { criarIndicacao } from "@/lib/indicacoes/acoes";
import type { IndicacaoNaGestao } from "@/lib/indicacoes/consultas";
import {
  CUPOM_MAXIMO,
  dicaDaLoja,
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
  DICA_NOTA,
  EXPLICACAO_AFILIADO,
  EXPLICACAO_FIXAR,
  FRASE_CUPOM_INVALIDO,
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
  ROTULO_FIXAR,
  ROTULO_GRAVANDO,
  ROTULO_GRAVAR,
  ROTULO_LINK,
  ROTULO_MOSTRAR_NO_SITE,
  ROTULO_NOME,
  ROTULO_NOME_DO_NOVO_TIPO,
  ROTULO_NOTA,
  ROTULO_NOVO_TIPO_OPCAO,
  ROTULO_TIPO,
  TITULO_FOLHA_EDITAR,
  TITULO_FOLHA_NOVA,
  TOAST_CRIADA_ESCONDIDA,
  TOAST_CRIADA_NO_SITE,
} from "@/lib/indicacoes/textos";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

const OPCAO_NOVO_TIPO = "__novo";

type Campo = "url" | "titulo" | "nota" | "tipo" | "novoTipo" | "cupom";

// A frase do servidor diz em que campo está o problema — o foco vai para ele.
function campoDaFrase(frase: string): Campo | null {
  if (frase === FRASE_LINK_INVALIDO || frase === FRASE_LINK_LONGO) return "url";
  if (frase === FRASE_NOME_VAZIO || frase === FRASE_NOME_LONGO) return "titulo";
  if (frase === FRASE_NOTA_LONGA) return "nota";
  if (frase === FRASE_TIPO_VAZIO || frase === FRASE_TIPO_LONGO) return "tipo";
  if (frase === FRASE_CUPOM_INVALIDO) return "cupom";
  return null;
}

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
      <label htmlFor={id} className="text-corpo text-tinta flex min-h-[44px] flex-1 cursor-pointer flex-col justify-center">
        <span>{rotulo}</span>
        {explicacao ? <span className="text-apoio text-tinta-fraca">{explicacao}</span> : null}
      </label>
      <Switch id={id} data-testid={testId} checked={ligado} disabled={desabilitado} onCheckedChange={aoMudar} />
    </div>
  );
}

export type FolhaDaIndicacaoProps = {
  aberta: boolean;
  aoFechar: () => void;
  // `null` = nova; senão, a indicação sendo editada.
  indicacao: IndicacaoNaGestao | null;
  tiposUsados: string[];
};

// A folha "Nova indicação" / "Editar indicação" (quick 261215-0og; briefing §5 e o protótipo). Os campos, os
// rótulos e as dicas são os do protótipo. Ao colar ou digitar o link, a dica diz a loja (`dicaDaLoja`) e "Link de
// afiliado" liga sozinho numa das quatro lojas conhecidas (e desliga num site qualquer) — dá para desligar à mão
// (D-10). O servidor valida tudo de novo (Zod) e devolve a frase do campo errado; o foco vai para ele.
export function FolhaDaIndicacao({ aberta, aoFechar, indicacao, tiposUsados }: FolhaDaIndicacaoProps) {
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
    dicaCupom: useId(),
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
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<{ frase: string; campo: Campo | null } | null>(null);

  const refs = {
    url: useRef<HTMLInputElement>(null),
    titulo: useRef<HTMLInputElement>(null),
    nota: useRef<HTMLTextAreaElement>(null),
    tipo: useRef<HTMLSelectElement>(null),
    novoTipo: useRef<HTMLInputElement>(null),
    cupom: useRef<HTMLInputElement>(null),
  };

  function mostrarErro(frase: string) {
    const campo = campoDaFrase(frase);
    const campoReal = campo === "tipo" && tipo === OPCAO_NOVO_TIPO ? "novoTipo" : campo;
    setErro({ frase, campo: campoReal });
    if (campoReal) requestAnimationFrame(() => refs[campoReal].current?.focus());
  }

  function mudarLink(valor: string) {
    setUrl(valor);
    if (erro?.campo === "url") setErro(null);
    const loja = reconhecerLoja(valor);
    if (loja !== null) setAfiliado(loja.conhecida);
  }

  function montarFormulario(): FormData {
    const dados = new FormData();
    dados.set("url", url);
    dados.set("titulo", titulo);
    dados.set("nota", nota);
    dados.set("tipo", tipo === OPCAO_NOVO_TIPO ? novoTipo : tipo);
    dados.set("cupom", cupom);
    dados.set("afiliado", String(afiliado));
    dados.set("fixada", String(fixada));
    dados.set("mostrarNoSite", String(mostrarNoSite));
    dados.set("foto", "manter");
    return dados;
  }

  async function gravar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const resposta = await criarIndicacao(montarFormulario());
      if (!resposta.ok) {
        mostrarErro(resposta.erro);
        return;
      }
      toast.success(mostrarNoSite ? TOAST_CRIADA_NO_SITE : TOAST_CRIADA_ESCONDIDA);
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
                  className="border-input bg-superficie text-tinta min-h-[44px] w-full rounded-md border px-3 text-base focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none"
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
            <div className="flex flex-wrap gap-2">
              <Button type="submit" data-testid="indicacao-gravar" disabled={salvando} className="min-h-[44px]">
                {salvando ? ROTULO_GRAVANDO : ROTULO_GRAVAR}
              </Button>
              <Button type="button" variant="ghost" disabled={salvando} onClick={aoFechar} className="min-h-[44px]">
                {ROTULO_CANCELAR}
              </Button>
            </div>
          </FolhaRodape>
        </form>
      </Folha>
    </Dialog>
  );
}
