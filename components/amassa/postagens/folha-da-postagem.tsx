"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { criarPostagem, editarPostagem } from "@/lib/postagens/acoes";
import type { AssuntoDaTela } from "@/lib/postagens/consultas";
import type { CampoComErro } from "@/lib/postagens/esquemas";
import {
  contarCaracteres,
  FORMATOS,
  LEGENDA_DO_INSTAGRAM,
  SITUACOES,
  TITULO_MAXIMO,
  type Formato,
  type Situacao,
} from "@/lib/postagens/regras";
import {
  corpoApagar,
  CORPO_SAIR,
  DESCRICAO_FOLHA,
  FRASE_ESCOLHA_O_DIA,
  FRASE_FALHA_AO_SALVAR,
  FRASE_HORA_INVALIDA,
  FRASE_TITULO_VAZIO,
  PLACEHOLDER_LEGENDA,
  PLACEHOLDER_LINK,
  PLACEHOLDER_TITULO,
  ROTULO_APAGAR,
  ROTULO_APAGAR_POST,
  ROTULO_ASSUNTO,
  ROTULO_CANCELAR,
  ROTULO_CONTINUAR,
  ROTULO_COPIAR_LEGENDA,
  ROTULO_DA_SITUACAO,
  ROTULO_DIA,
  ROTULO_DO_FORMATO,
  ROTULO_FORMATO,
  ROTULO_HORA,
  ROTULO_LEGENDA,
  ROTULO_LINK,
  ROTULO_MANTER,
  ROTULO_QUEM_FAZ,
  ROTULO_SAIR,
  ROTULO_SALVANDO,
  ROTULO_SALVAR,
  ROTULO_SEM_DATA,
  ROTULO_SITUACAO,
  ROTULO_TITULO,
  textoDoContador,
  tituloApagar,
  TITULO_FOLHA_EDITAR,
  TITULO_FOLHA_NOVA,
  TITULO_SAIR,
  TOAST_COPIADA,
  TOAST_NAO_COPIOU,
} from "@/lib/postagens/textos";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

import { IconeDoFormato } from "./icone-do-formato";

// O que a folha abre: um post que existe (`id`) ou um novo já com o que a tela sabe (dia, assunto, evento…).
export type Rascunho = {
  id: string | null;
  titulo: string;
  formato: Formato;
  data: string | null;
  hora: string | null;
  assuntoId: string;
  legenda: string;
  responsavelId: string;
  situacao: Situacao;
  link: string | null;
  eventoId: string | null;
};

export type PostSalvo = { id: string; data: string | null; hora: string | null; assuntoId: string };

const CLASSE_DO_ROTULO = "text-apoio text-tinta-media font-semibold";
const CLASSE_DO_CAMPO = "min-h-[44px] min-w-0 text-base md:text-base";
// Lado a lado a 320 px, a data inteira só cabe com o recuo menor.
const CLASSE_DO_DIA_E_DA_HORA = cn(CLASSE_DO_CAMPO, "max-[421px]:px-1.5");
const CLASSE_DO_SELECT =
  "border-input bg-superficie text-tinta focus-visible:ring-ring min-h-[44px] w-full rounded-md border px-3 text-base focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50";

// Uma fileira de botões de escolha única (formato e situação), como no protótipo.
function Escolha<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
  desabilitado,
  testId,
}: {
  rotulo: string;
  opcoes: readonly { valor: T; rotulo: string; icone?: ReactNode }[];
  valor: T;
  aoMudar: (valor: T) => void;
  desabilitado: boolean;
  testId: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <p id={id} className={CLASSE_DO_ROTULO}>
        {rotulo}
      </p>
      <div role="group" aria-labelledby={id} data-testid={testId} className="flex flex-wrap gap-1.5">
        {opcoes.map((opcao) => (
          <button
            key={opcao.valor}
            type="button"
            aria-pressed={opcao.valor === valor}
            disabled={desabilitado}
            onClick={() => aoMudar(opcao.valor)}
            className={cn(
              "text-apoio focus-visible:ring-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50",
              opcao.valor === valor
                ? "bg-tinta border-tinta text-white"
                : "bg-superficie border-borda-forte text-tinta",
            )}
          >
            {opcao.icone}
            {opcao.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

function Confirmacao({
  aberta,
  aoMudarAberta,
  titulo,
  corpo,
  ficar,
  seguir,
  aoSeguir,
  testId,
}: {
  aberta: boolean;
  aoMudarAberta: (aberta: boolean) => void;
  titulo: string;
  corpo: string;
  ficar: string;
  seguir: string;
  aoSeguir: () => void;
  testId: string;
}) {
  return (
    <AlertDialog open={aberta} onOpenChange={aoMudarAberta}>
      <AlertDialogContent data-testid={testId} className="max-h-[85svh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle className="max-w-full break-words">{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{corpo}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-[44px]">{ficar}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={aoSeguir} className="min-h-[44px]">
            {seguir}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// A folha "Novo post" / "Post" (quick 261223-2bh; briefing §3 e o protótipo). Sair com mudança não salva — Cancelar, o
// X, Esc ou tocar fora — pergunta antes; o dia sugerido pela tela não conta como mudança. O servidor valida tudo de
// novo (Zod) e devolve a frase e o campo; o foco vai para ele.
export function FolhaDaPostagem({
  inicial,
  foco,
  assuntos,
  pessoas,
  sugerirDia,
  aoFechar,
  aoSalvar,
  aoApagar,
  aoDevolverFoco,
}: {
  inicial: Rascunho;
  foco: "titulo" | "data" | "folha";
  assuntos: AssuntoDaTela[];
  pessoas: { id: string; nome: string }[];
  sugerirDia: () => string;
  aoFechar: () => void;
  aoSalvar: (salvo: PostSalvo) => void;
  aoApagar: (id: string) => void;
  aoDevolverFoco: () => void;
}) {
  const ids = {
    titulo: useId(),
    data: useId(),
    hora: useId(),
    assuntoId: useId(),
    legenda: useId(),
    contador: useId(),
    responsavelId: useId(),
    link: useId(),
    erro: useId(),
  };
  const refs = {
    titulo: useRef<HTMLInputElement>(null),
    data: useRef<HTMLInputElement>(null),
    hora: useRef<HTMLInputElement>(null),
    assuntoId: useRef<HTMLSelectElement>(null),
    legenda: useRef<HTMLTextAreaElement>(null),
    responsavelId: useRef<HTMLSelectElement>(null),
    link: useRef<HTMLInputElement>(null),
  };

  const [titulo, setTitulo] = useState(inicial.titulo);
  const [formato, setFormato] = useState(inicial.formato);
  const [semData, setSemData] = useState(inicial.data === null);
  // O que está nos campos de dia e hora; com "Ainda sem data" eles ficam vazios na tela e valem nada, mas desmarcar
  // devolve o que a pessoa já tinha escolhido.
  const [dataEscrita, setDataEscrita] = useState(inicial.data ?? "");
  const [horaEscrita, setHoraEscrita] = useState(inicial.hora ?? "");
  const [assuntoId, setAssuntoId] = useState(inicial.assuntoId);
  const [legenda, setLegenda] = useState(inicial.legenda);
  const [responsavelId, setResponsavelId] = useState(inicial.responsavelId);
  const [situacao, setSituacao] = useState(inicial.situacao);
  const [linkEscrito, setLinkEscrito] = useState(inicial.link ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<{ frase: string; campo: CampoComErro | null } | null>(null);
  const [confirmando, setConfirmando] = useState<"sair" | "apagar" | null>(null);
  const campoParaFocar = useRef<CampoComErro | null>(null);

  const postado = situacao === "postado";
  const valores = {
    titulo,
    formato,
    data: semData ? null : dataEscrita || null,
    hora: semData ? null : horaEscrita || null,
    assuntoId,
    legenda,
    responsavelId,
    situacao,
    // O campo do link só existe com a situação Postado: fora dela, vale o que já estava guardado.
    link: postado ? linkEscrito || null : inicial.link,
  };
  const mudou =
    semData !== (inicial.data === null) ||
    (Object.keys(valores) as (keyof typeof valores)[]).some((campo) => valores[campo] !== inicial[campo]);
  const quantosNaLegenda = contarCaracteres(legenda);

  function mostrarErro(frase: string, campo: CampoComErro | null) {
    setErro({ frase, campo });
    campoParaFocar.current = campo;
  }

  // O foco espera o "salvando" acabar: campo `disabled` não recebe foco (o mesmo cuidado de `folha-da-indicacao.tsx`).
  useEffect(() => {
    if (salvando || campoParaFocar.current === null) return;
    refs[campoParaFocar.current].current?.focus();
    campoParaFocar.current = null;
  });

  function tentarFechar() {
    if (salvando) return;
    if (mudou) setConfirmando("sair");
    else aoFechar();
  }

  function mudarSemData(marcado: boolean) {
    setSemData(marcado);
    if (!marcado && dataEscrita === "") setDataEscrita(sugerirDia());
    if (erro?.campo === "data" || erro?.campo === "hora") setErro(null);
  }

  async function copiarLegenda() {
    let copiou = false;
    try {
      await navigator.clipboard.writeText(legenda);
      copiou = true;
    } catch {
      // Sem permissão ou sem a API (http, navegador antigo): seleciona o texto e tenta pelo comando de sempre.
      refs.legenda.current?.focus();
      refs.legenda.current?.select();
      copiou = document.execCommand("copy");
    }
    if (copiou) toast.success(TOAST_COPIADA);
    else toast.error(TOAST_NAO_COPIOU);
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) return;
    if (titulo.trim() === "") return mostrarErro(FRASE_TITULO_VAZIO, "titulo");
    if (!semData && valores.data === null) return mostrarErro(FRASE_ESCOLHA_O_DIA, "data");
    // Hora escrita pela metade chega vazia do navegador: sem isto ela sumiria em silêncio.
    if (!semData && refs.hora.current?.validity.badInput) return mostrarErro(FRASE_HORA_INVALIDA, "hora");
    setSalvando(true);
    setErro(null);
    try {
      const resposta = inicial.id
        ? await editarPostagem({ ...valores, id: inicial.id, situacaoNaTela: inicial.situacao })
        : await criarPostagem({ ...valores, eventoId: inicial.eventoId });
      if (!resposta.ok) {
        mostrarErro(resposta.erro, resposta.campo);
        return;
      }
      aoSalvar({ id: resposta.dados.id, data: valores.data, hora: valores.hora, assuntoId });
    } catch {
      mostrarErro(FRASE_FALHA_AO_SALVAR, null);
    } finally {
      setSalvando(false);
    }
  }

  const doCampo = (campo: CampoComErro) => ({
    id: ids[campo],
    disabled: salvando,
    "aria-invalid": erro?.campo === campo,
    "aria-describedby": erro?.campo === campo ? ids.erro : undefined,
  });

  return (
    <Dialog
      open
      onOpenChange={(aberta) => {
        if (!aberta) tentarFechar();
      }}
    >
      <Folha
        data-testid="folha-da-postagem"
        onOpenAutoFocus={(evento) => {
          evento.preventDefault();
          if (foco === "folha") (evento.target as HTMLElement | null)?.focus();
          else refs[foco].current?.focus();
        }}
        onCloseAutoFocus={(evento) => {
          evento.preventDefault();
          aoDevolverFoco();
        }}
      >
        <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
          <FolhaCabecalho
            titulo={inicial.id ? TITULO_FOLHA_EDITAR : TITULO_FOLHA_NOVA}
            descricao={DESCRICAO_FOLHA}
            aoFechar={tentarFechar}
            fecharDesabilitado={salvando}
          />
          <FolhaCorpo className="gap-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.titulo} className={CLASSE_DO_ROTULO}>
                {ROTULO_TITULO}
              </label>
              <Input
                {...doCampo("titulo")}
                ref={refs.titulo}
                data-testid="postagem-campo-titulo"
                value={titulo}
                maxLength={TITULO_MAXIMO}
                placeholder={PLACEHOLDER_TITULO}
                autoComplete="off"
                onChange={(evento) => setTitulo(evento.target.value)}
                className={CLASSE_DO_CAMPO}
              />
            </div>

            <Escolha
              rotulo={ROTULO_FORMATO}
              opcoes={FORMATOS.map((opcao) => ({
                valor: opcao,
                rotulo: ROTULO_DO_FORMATO[opcao],
                icone: <IconeDoFormato formato={opcao} className="size-4" />,
              }))}
              valor={formato}
              aoMudar={setFormato}
              desabilitado={salvando}
              testId="postagem-formatos"
            />

            <div className="flex flex-col gap-1">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={ids.data} className={CLASSE_DO_ROTULO}>
                    {ROTULO_DIA}
                  </label>
                  <Input
                    {...doCampo("data")}
                    ref={refs.data}
                    type="date"
                    data-testid="postagem-campo-dia"
                    value={semData ? "" : dataEscrita}
                    disabled={salvando || semData}
                    onChange={(evento) => setDataEscrita(evento.target.value)}
                    className={CLASSE_DO_DIA_E_DA_HORA}
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={ids.hora} className={CLASSE_DO_ROTULO}>
                    {ROTULO_HORA}
                  </label>
                  <Input
                    {...doCampo("hora")}
                    ref={refs.hora}
                    type="time"
                    data-testid="postagem-campo-hora"
                    value={semData ? "" : horaEscrita}
                    disabled={salvando || semData}
                    onChange={(evento) => setHoraEscrita(evento.target.value)}
                    className={CLASSE_DO_DIA_E_DA_HORA}
                  />
                </div>
              </div>
              <label className="text-corpo text-tinta flex min-h-[44px] cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  data-testid="postagem-sem-data"
                  checked={semData}
                  disabled={salvando}
                  onChange={(evento) => mudarSemData(evento.target.checked)}
                  className="accent-acento size-[22px] shrink-0"
                />
                {ROTULO_SEM_DATA}
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.assuntoId} className={CLASSE_DO_ROTULO}>
                {ROTULO_ASSUNTO}
              </label>
              <select
                {...doCampo("assuntoId")}
                ref={refs.assuntoId}
                data-testid="postagem-campo-assunto"
                value={assuntoId}
                onChange={(evento) => setAssuntoId(evento.target.value)}
                className={CLASSE_DO_SELECT}
              >
                {assuntos.map((assunto) => (
                  <option key={assunto.id} value={assunto.id}>
                    {assunto.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.legenda} className={CLASSE_DO_ROTULO}>
                {ROTULO_LEGENDA}
              </label>
              <Textarea
                {...doCampo("legenda")}
                ref={refs.legenda}
                data-testid="postagem-campo-legenda"
                aria-describedby={cn(ids.contador, erro?.campo === "legenda" && ids.erro)}
                value={legenda}
                rows={5}
                placeholder={PLACEHOLDER_LEGENDA}
                onChange={(evento) => setLegenda(evento.target.value)}
                className="max-h-[40svh] min-h-[130px] text-base md:text-base"
              />
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <p
                  id={ids.contador}
                  data-testid="postagem-contador"
                  className={cn(
                    "text-[13px]",
                    quantosNaLegenda > LEGENDA_DO_INSTAGRAM ? "text-erro font-semibold" : "text-tinta-fraca",
                  )}
                >
                  {textoDoContador(quantosNaLegenda)}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  data-testid="postagem-copiar-legenda"
                  disabled={legenda === ""}
                  onClick={() => void copiarLegenda()}
                  className="text-acento min-h-[44px] font-semibold"
                >
                  {ROTULO_COPIAR_LEGENDA}
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.responsavelId} className={CLASSE_DO_ROTULO}>
                {ROTULO_QUEM_FAZ}
              </label>
              <select
                {...doCampo("responsavelId")}
                ref={refs.responsavelId}
                data-testid="postagem-campo-quem"
                value={responsavelId}
                onChange={(evento) => setResponsavelId(evento.target.value)}
                className={CLASSE_DO_SELECT}
              >
                {pessoas.map((pessoa) => (
                  <option key={pessoa.id} value={pessoa.id}>
                    {pessoa.nome}
                  </option>
                ))}
              </select>
            </div>

            <Escolha
              rotulo={ROTULO_SITUACAO}
              opcoes={SITUACOES.map((opcao) => ({ valor: opcao, rotulo: ROTULO_DA_SITUACAO[opcao] }))}
              valor={situacao}
              aoMudar={setSituacao}
              desabilitado={salvando}
              testId="postagem-situacoes"
            />

            {postado ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={ids.link} className={CLASSE_DO_ROTULO}>
                  {ROTULO_LINK}
                </label>
                <Input
                  {...doCampo("link")}
                  ref={refs.link}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  data-testid="postagem-campo-link"
                  value={linkEscrito}
                  placeholder={PLACEHOLDER_LINK}
                  onChange={(evento) => setLinkEscrito(evento.target.value)}
                  className={CLASSE_DO_CAMPO}
                />
              </div>
            ) : null}
          </FolhaCorpo>
          <FolhaRodape erro={erro?.frase ?? null} idErro={ids.erro} dataTestIdErro="folha-da-postagem-erro">
            <div className="flex w-full flex-wrap items-center gap-2">
              {inicial.id ? (
                <Button
                  type="button"
                  variant="ghost"
                  data-testid="postagem-apagar"
                  disabled={salvando}
                  onClick={() => setConfirmando("apagar")}
                  className="text-erro hover:bg-erro-fundo hover:text-erro min-h-[44px]"
                >
                  {ROTULO_APAGAR}
                </Button>
              ) : null}
              <div className="ml-auto flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  data-testid="postagem-cancelar"
                  disabled={salvando}
                  onClick={tentarFechar}
                  className="min-h-[44px] px-4"
                >
                  {ROTULO_CANCELAR}
                </Button>
                <Button
                  type="submit"
                  data-testid="postagem-salvar"
                  disabled={salvando}
                  className="min-h-[44px] px-4"
                >
                  {salvando ? ROTULO_SALVANDO : ROTULO_SALVAR}
                </Button>
              </div>
            </div>
          </FolhaRodape>
        </form>
      </Folha>

      <Confirmacao
        aberta={confirmando === "sair"}
        aoMudarAberta={(aberta) => setConfirmando(aberta ? "sair" : null)}
        titulo={TITULO_SAIR}
        corpo={CORPO_SAIR}
        ficar={ROTULO_CONTINUAR}
        seguir={ROTULO_SAIR}
        aoSeguir={aoFechar}
        testId="dialogo-sair-da-postagem"
      />
      {/* Confirmar não chama o servidor: quem abriu a folha esconde o post e só apaga quando o aviso com "Desfazer"
          termina (`gestao-das-postagens.tsx`). */}
      <Confirmacao
        aberta={confirmando === "apagar"}
        aoMudarAberta={(aberta) => setConfirmando(aberta ? "apagar" : null)}
        titulo={tituloApagar(inicial.titulo)}
        corpo={corpoApagar(inicial.link !== null)}
        ficar={ROTULO_MANTER}
        seguir={ROTULO_APAGAR_POST}
        aoSeguir={() => {
          if (inicial.id) aoApagar(inicial.id);
        }}
        testId="dialogo-apagar-postagem"
      />
    </Dialog>
  );
}
