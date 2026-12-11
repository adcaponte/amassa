"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import type { OpcaoDoPlano } from "@/lib/producao/consultas";
import { salvarPlanoDaOrdem } from "@/lib/producao/acoes";
import {
  CODIGO_DO_TRANSPARENTE,
  ajustar,
  dividir,
  linhasParaEditar,
  marcarPintada,
  reequilibrar,
  remover,
  rotuloDoItem,
  validarPlano,
  type ItemDoPlano,
  type LinhaDoPlano,
} from "@/lib/producao/plano";
import {
  DICA_PINTADA,
  DICA_PLANEJAR,
  FRASE_A_MAIS_INVALIDO,
  FRASE_FALHA_AO_SALVAR_PLANO,
  GRUPO_ARGILAS,
  GRUPO_ESMALTES,
  GRUPO_OUTROS_MATERIAIS,
  OPCAO_SEM_ARGILA,
  OPCAO_SEM_ESMALTE,
  ROTULO_ARGILA_DA_LINHA,
  ROTULO_CANCELAR_PLANO,
  ROTULO_DIVIDIR_LINHA,
  ROTULO_ESMALTE_DA_LINHA,
  ROTULO_MANTER_LINHA,
  ROTULO_PECAS_DE_SEGURANCA,
  ROTULO_PINTADA,
  ROTULO_REMOVER_LINHA_CONFIRMAR,
  ROTULO_SALVANDO_PLANO,
  ROTULO_SALVAR_PLANO,
  TEXTO_PRIMEIRA_LINHA,
  TITULO_REMOVER_LINHA,
  TOAST_PLANO_SALVO,
  ariaLabelMaisNaLinha,
  ariaLabelMenosNaLinha,
  ariaLabelPecasDeSeguranca,
  ariaLabelRemoverLinha,
  fraseNoPlanoDaPeca,
  textoFazerNoPlano,
  textoLinhaDaPeca,
  textoQuantidadeDaLinha,
  textoRemoverLinha,
  tituloDaLinhaDoPlano,
} from "@/lib/producao/textos";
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

// Uma peça no que o "Planejar" precisa: o pedido, as a mais e as linhas gravadas (com o nome e o código
// dos materiais, para o seletor mostrar mesmo um item que saiu da lista — desativado no Estoque).
export type PecaParaPlanejar = {
  id: string;
  descricao: string;
  quantidade: number;
  aMais: number;
  linhas: (LinhaDoPlano & { argila: (ItemDoPlano & { id: string }) | null; esmalte: (ItemDoPlano & { id: string }) | null })[];
};

type EstadoDaPeca = {
  aMais: number;
  // O que está no campo das peças de segurança (pode ser um texto inválido enquanto a pessoa digita).
  aMaisTexto: string;
  linhas: LinhaDoPlano[];
  erro: string | null;
};

type Opcao = { id: string; rotulo: string };

const CLASSE_STEPPER =
  "bg-superficie-2 border-borda-forte text-tinta size-11 shrink-0 rounded-sm border [&_svg]:size-5";
const CLASSE_SELECT =
  "border-borda-forte bg-superficie text-tinta focus-visible:ring-ring h-11 w-full min-w-0 rounded-md border px-3 text-base focus-visible:ring-2 focus-visible:outline-none";

function estadoInicial(pecas: readonly PecaParaPlanejar[]): Record<string, EstadoDaPeca> {
  return Object.fromEntries(
    pecas.map((peca) => [
      peca.id,
      {
        aMais: peca.aMais,
        aMaisTexto: String(peca.aMais),
        linhas: linhasParaEditar(
          peca.linhas.map(({ id, quantidade, argilaItemId, esmalteItemId, pintada }) => ({
            id,
            quantidade,
            argilaItemId,
            esmalteItemId,
            pintada,
          })),
          peca.quantidade + peca.aMais,
        ),
        erro: null,
      },
    ]),
  );
}

function opcao(item: ItemDoPlano & { id: string }): Opcao {
  return { id: item.id, rotulo: rotuloDoItem(item) };
}

// O modo de edição do card Peças (quick 261211-0zn; desenho do Theo, 11/12/2026): por peça, as peças de
// segurança (o a mais — só encomenda), as linhas com o −/+ (a primeira fica com o resto), a argila, o
// esmalte, "Pintada" (põe o T00), "+ Dividir em outra linha" e remover linha (com confirmação). Nada
// grava até "Salvar", que manda o plano inteiro numa ação só; "Cancelar" descarta. A regra é a do módulo
// puro (`lib/producao/plano.ts`) — a mesma que o servidor confere sob a trava.
export function EditorDoPlano({
  ordemId,
  podeDefinirAMais,
  pecas,
  opcoes,
  aoTerminar,
}: {
  ordemId: string;
  podeDefinirAMais: boolean;
  pecas: PecaParaPlanejar[];
  opcoes: OpcaoDoPlano[];
  aoTerminar: () => void;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState<Record<string, EstadoDaPeca>>(() => estadoInicial(pecas));
  const [remocao, setRemocao] = useState<{ pecaId: string; indice: number } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const emVoo = useRef(false);

  const argilasTipadas = opcoes.filter((item) => item.tipo === "argila");
  const opcoesDeArgila = (argilasTipadas.length > 0 ? argilasTipadas : opcoes).map(opcao);
  const esmaltes = opcoes.filter((item) => item.tipo === "esmalte").map(opcao);
  const outrosParaEsmalte = opcoes
    .filter((item) => item.tipo !== "esmalte" && (argilasTipadas.length === 0 || item.tipo !== "argila"))
    .map(opcao);
  const transparenteId = opcoes.find((item) => item.codigo === CODIGO_DO_TRANSPARENTE)?.id ?? null;

  // O item gravado que não está mais na lista (desativado) continua aparecendo no seletor dele.
  function opcaoExtra(lista: readonly Opcao[], item: (ItemDoPlano & { id: string }) | null, id: string | null): Opcao | null {
    if (id === null || lista.some((o) => o.id === id)) {
      return null;
    }
    if (item && item.id === id) {
      return opcao(item);
    }
    const daLista = opcoes.find((o) => o.id === id);
    return daLista ? opcao(daLista) : null;
  }

  function mudarPeca(pecaId: string, mudar: (atual: EstadoDaPeca) => EstadoDaPeca) {
    setEstado((anterior) => ({ ...anterior, [pecaId]: mudar(anterior[pecaId]) }));
    setErroGeral(null);
  }

  function aplicar(pecaId: string, resultado: ReturnType<typeof dividir>) {
    mudarPeca(pecaId, (atual) =>
      resultado.ok ? { ...atual, linhas: resultado.linhas, erro: null } : { ...atual, erro: resultado.erro },
    );
  }

  function mudarAMais(peca: PecaParaPlanejar, texto: string) {
    const limpo = texto.trim();
    const numero = limpo === "" ? 0 : /^\d{1,6}$/.test(limpo) ? Number(limpo) : null;
    mudarPeca(peca.id, (atual) => {
      if (numero === null) {
        return { ...atual, aMaisTexto: texto, erro: FRASE_A_MAIS_INVALIDO };
      }
      const resultado = reequilibrar(atual.linhas, peca.quantidade + numero);
      if (!resultado.ok) {
        return { ...atual, aMaisTexto: texto, erro: resultado.erro };
      }
      return { ...atual, aMais: numero, aMaisTexto: texto, linhas: resultado.linhas, erro: null };
    });
  }

  function mudarLinha(pecaId: string, indice: number, mudar: (linha: LinhaDoPlano) => LinhaDoPlano) {
    mudarPeca(pecaId, (atual) => ({
      ...atual,
      linhas: atual.linhas.map((linha, i) => (i === indice ? mudar(linha) : linha)),
    }));
  }

  async function salvar() {
    if (emVoo.current) {
      return;
    }
    // A mesma conferência do servidor, antes de mandar — a frase fica embaixo da peça.
    let algumErro = false;
    const conferido: Record<string, EstadoDaPeca> = { ...estado };
    for (const peca of pecas) {
      const atual = estado[peca.id];
      if (atual.erro) {
        algumErro = true;
        continue;
      }
      const valido = validarPlano(atual.linhas, peca.quantidade + atual.aMais);
      if (!valido.ok) {
        conferido[peca.id] = { ...atual, erro: valido.erro };
        algumErro = true;
      }
    }
    if (algumErro) {
      setEstado(conferido);
      return;
    }

    emVoo.current = true;
    setSalvando(true);
    setErroGeral(null);
    try {
      const resposta = await salvarPlanoDaOrdem({
        ordemId,
        pecas: pecas.map((peca) => ({
          pecaId: peca.id,
          aMaisTexto: podeDefinirAMais ? String(estado[peca.id].aMais) : null,
          linhas: estado[peca.id].linhas,
        })),
      });
      if (resposta.ok) {
        toast.success(TOAST_PLANO_SALVO);
        // A ação já revalida a página; a vista de texto volta com o plano gravado.
        aoTerminar();
        return;
      }
      if (resposta.recarregar) {
        toast.error(resposta.erro);
        aoTerminar();
        router.refresh();
        return;
      }
      setErroGeral(resposta.erro);
    } catch (falha) {
      console.error("Falha ao salvar o plano da ordem:", falha);
      setErroGeral(FRASE_FALHA_AO_SALVAR_PLANO);
    } finally {
      emVoo.current = false;
      setSalvando(false);
    }
  }

  const pecaDaRemocao = remocao ? pecas.find((peca) => peca.id === remocao.pecaId) : undefined;
  const linhaDaRemocao = remocao ? estado[remocao.pecaId]?.linhas[remocao.indice] : undefined;

  return (
    <div data-testid="ordem-plano-editor" className="flex flex-col gap-4">
      <p className="text-apoio text-tinta-fraca">{DICA_PLANEJAR}</p>

      <ul className="flex flex-col gap-4">
        {pecas.map((peca) => {
          const atual = estado[peca.id];
          const idErro = `plano-erro-${peca.id}`;
          return (
            <li
              key={peca.id}
              data-testid="ordem-plano-peca"
              data-peca-id={peca.id}
              aria-describedby={atual.erro ? idErro : undefined}
              className="border-borda flex flex-col gap-3 border-b pb-4 last:border-b-0"
            >
              <div className="flex flex-col gap-1">
                <span className="text-corpo text-tinta font-semibold [overflow-wrap:anywhere]">
                  {textoLinhaDaPeca(peca.quantidade, peca.descricao)}
                </span>
                <span data-testid="ordem-plano-fazer" className="text-apoio text-tinta-media tabular-nums">
                  {textoFazerNoPlano(peca.quantidade, atual.aMais)}
                </span>
              </div>

              {podeDefinirAMais ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={`plano-a-mais-${peca.id}`} className="text-apoio text-tinta-media">
                    {ROTULO_PECAS_DE_SEGURANCA}
                  </label>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`${ariaLabelPecasDeSeguranca(peca.descricao)}: uma a menos`}
                      disabled={salvando || atual.aMais <= 0}
                      onClick={() => mudarAMais(peca, String(Math.max(0, atual.aMais - 1)))}
                      className={CLASSE_STEPPER}
                    >
                      <Minus aria-hidden="true" />
                    </Button>
                    <input
                      id={`plano-a-mais-${peca.id}`}
                      data-testid="ordem-plano-a-mais"
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="done"
                      autoComplete="off"
                      aria-label={ariaLabelPecasDeSeguranca(peca.descricao)}
                      value={atual.aMaisTexto}
                      disabled={salvando}
                      onChange={(evento) => mudarAMais(peca, evento.target.value)}
                      className="border-borda-forte bg-superficie text-tinta focus-visible:ring-ring h-11 w-16 rounded-md border px-2 text-center text-base tabular-nums focus-visible:ring-2 focus-visible:outline-none"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`${ariaLabelPecasDeSeguranca(peca.descricao)}: uma a mais`}
                      disabled={salvando}
                      onClick={() => mudarAMais(peca, String(atual.aMais + 1))}
                      className={CLASSE_STEPPER}
                    >
                      <Plus aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ) : null}

              <ol className="flex flex-col gap-3">
                {atual.linhas.map((linha, indice) => {
                  const numero = indice + 1;
                  const gravada = peca.linhas.find((l) => l.id !== null && l.id === linha.id);
                  const extraArgila = opcaoExtra(opcoesDeArgila, gravada?.argila ?? null, linha.argilaItemId);
                  const extraEsmalte = opcaoExtra(
                    [...esmaltes, ...outrosParaEsmalte],
                    gravada?.esmalte ?? null,
                    linha.esmalteItemId,
                  );
                  return (
                    <li
                      key={indice}
                      data-testid="ordem-plano-linha"
                      className="bg-superficie-2 flex flex-col gap-3 rounded-md p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-corpo text-tinta font-semibold">
                          {tituloDaLinhaDoPlano(numero)}
                        </span>
                        {indice === 0 ? (
                          <span data-testid="ordem-plano-quantidade" className="text-corpo text-tinta tabular-nums">
                            {textoQuantidadeDaLinha(linha.quantidade)}{" "}
                            <span className="text-apoio text-tinta-fraca">· {TEXTO_PRIMEIRA_LINHA}</span>
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              data-testid="ordem-plano-menos"
                              aria-label={ariaLabelMenosNaLinha(numero)}
                              disabled={salvando || linha.quantidade <= 1}
                              onClick={() => aplicar(peca.id, ajustar(atual.linhas, indice, -1))}
                              className={CLASSE_STEPPER}
                            >
                              <Minus aria-hidden="true" />
                            </Button>
                            <span
                              data-testid="ordem-plano-quantidade"
                              className="text-corpo text-tinta min-w-[4.5rem] text-center tabular-nums"
                            >
                              {textoQuantidadeDaLinha(linha.quantidade)}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              data-testid="ordem-plano-mais"
                              aria-label={ariaLabelMaisNaLinha(numero)}
                              disabled={salvando || atual.linhas[0].quantidade <= 1}
                              onClick={() => aplicar(peca.id, ajustar(atual.linhas, indice, 1))}
                              className={CLASSE_STEPPER}
                            >
                              <Plus aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              data-testid="ordem-plano-remover"
                              aria-label={ariaLabelRemoverLinha(numero)}
                              disabled={salvando}
                              onClick={() => setRemocao({ pecaId: peca.id, indice })}
                              className={CLASSE_STEPPER}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-apoio text-tinta-media flex min-w-0 flex-col gap-1">
                          {ROTULO_ARGILA_DA_LINHA}
                          <select
                            data-testid="ordem-plano-argila"
                            value={linha.argilaItemId ?? ""}
                            disabled={salvando}
                            onChange={(evento) =>
                              mudarLinha(peca.id, indice, (atualLinha) => ({
                                ...atualLinha,
                                argilaItemId: evento.target.value === "" ? null : evento.target.value,
                              }))
                            }
                            className={CLASSE_SELECT}
                          >
                            <option value="">{OPCAO_SEM_ARGILA}</option>
                            {extraArgila ? <option value={extraArgila.id}>{extraArgila.rotulo}</option> : null}
                            {argilasTipadas.length > 0 ? (
                              <optgroup label={GRUPO_ARGILAS}>
                                {opcoesDeArgila.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.rotulo}
                                  </option>
                                ))}
                              </optgroup>
                            ) : (
                              opcoesDeArgila.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.rotulo}
                                </option>
                              ))
                            )}
                          </select>
                        </label>
                        <label className="text-apoio text-tinta-media flex min-w-0 flex-col gap-1">
                          {ROTULO_ESMALTE_DA_LINHA}
                          <select
                            data-testid="ordem-plano-esmalte"
                            value={linha.esmalteItemId ?? ""}
                            disabled={salvando}
                            onChange={(evento) =>
                              mudarLinha(peca.id, indice, (atualLinha) => ({
                                ...atualLinha,
                                esmalteItemId: evento.target.value === "" ? null : evento.target.value,
                              }))
                            }
                            className={CLASSE_SELECT}
                          >
                            <option value="">{OPCAO_SEM_ESMALTE}</option>
                            {extraEsmalte ? <option value={extraEsmalte.id}>{extraEsmalte.rotulo}</option> : null}
                            {esmaltes.length > 0 ? (
                              <>
                                <optgroup label={GRUPO_ESMALTES}>
                                  {esmaltes.map((o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.rotulo}
                                    </option>
                                  ))}
                                </optgroup>
                                {outrosParaEsmalte.length > 0 ? (
                                  <optgroup label={GRUPO_OUTROS_MATERIAIS}>
                                    {outrosParaEsmalte.map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.rotulo}
                                      </option>
                                    ))}
                                  </optgroup>
                                ) : null}
                              </>
                            ) : (
                              outrosParaEsmalte.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.rotulo}
                                </option>
                              ))
                            )}
                          </select>
                        </label>
                      </div>

                      <label className="text-corpo text-tinta flex min-h-[44px] cursor-pointer items-center gap-3 self-start">
                        <input
                          type="checkbox"
                          data-testid="ordem-plano-pintada"
                          checked={linha.pintada}
                          disabled={salvando}
                          onChange={(evento) =>
                            mudarLinha(peca.id, indice, (atualLinha) =>
                              marcarPintada(atualLinha, evento.target.checked, transparenteId),
                            )
                          }
                          className="accent-primary size-5"
                        />
                        <span>
                          {ROTULO_PINTADA}{" "}
                          {transparenteId ? <span className="text-apoio text-tinta-fraca">({DICA_PINTADA})</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ol>

              <div className="flex">
                <Button
                  type="button"
                  variant="outline"
                  data-testid="ordem-plano-dividir"
                  disabled={salvando || atual.linhas[0].quantidade <= 1}
                  onClick={() => aplicar(peca.id, dividir(atual.linhas))}
                  className="text-corpo h-auto min-h-[44px] px-4 font-semibold whitespace-normal"
                >
                  {ROTULO_DIVIDIR_LINHA}
                </Button>
              </div>

              {atual.erro ? (
                <p id={idErro} data-testid="ordem-plano-erro" role="alert" className="text-apoio text-erro">
                  {fraseNoPlanoDaPeca(peca.descricao, atual.erro)}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      {/* Rodapé preso embaixo enquanto rola (no celular o plano do lote de 73 é comprido). */}
      <div className="bg-superficie border-borda sticky bottom-0 -mx-4 -mb-4 flex flex-col gap-2 rounded-b-lg border-t px-4 py-3">
        {erroGeral ? (
          <p data-testid="ordem-plano-erro-geral" role="alert" className="text-apoio text-erro">
            {erroGeral}
          </p>
        ) : null}
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            data-testid="ordem-plano-cancelar"
            disabled={salvando}
            onClick={aoTerminar}
            className="text-corpo h-auto min-h-[52px] px-4 font-semibold"
          >
            {ROTULO_CANCELAR_PLANO}
          </Button>
          <button
            type="button"
            data-testid="ordem-plano-salvar"
            disabled={salvando}
            aria-busy={salvando}
            onClick={() => void salvar()}
            className="bg-primary text-primary-foreground hover:bg-primary/80 text-corpo flex min-h-[52px] flex-1 items-center justify-center rounded-md px-4 font-semibold focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            {salvando ? ROTULO_SALVANDO_PLANO : ROTULO_SALVAR_PLANO}
          </button>
        </div>
      </div>

      <AlertDialog
        open={remocao !== null}
        onOpenChange={(aberto) => {
          if (!aberto) {
            setRemocao(null);
          }
        }}
      >
        <AlertDialogContent data-testid="ordem-plano-confirmar-remover">
          <AlertDialogHeader>
            <AlertDialogTitle>{TITULO_REMOVER_LINHA}</AlertDialogTitle>
            <AlertDialogDescription>
              {pecaDaRemocao && linhaDaRemocao
                ? textoRemoverLinha(linhaDaRemocao.quantidade, pecaDaRemocao.descricao)
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px]">{ROTULO_MANTER_LINHA}</AlertDialogCancel>
            <AlertDialogAction
              data-testid="ordem-plano-confirmar-remover-sim"
              className="min-h-[44px]"
              onClick={() => {
                if (remocao) {
                  aplicar(remocao.pecaId, remover(estado[remocao.pecaId].linhas, remocao.indice));
                }
                setRemocao(null);
              }}
            >
              {ROTULO_REMOVER_LINHA_CONFIRMAR}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
