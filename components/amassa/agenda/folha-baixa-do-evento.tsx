"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { darBaixaNoEvento } from "@/lib/agenda/acoes";
import { sugestaoDaBaixa } from "@/lib/agenda/baixa-do-evento";
import type { BaixaDoEvento, ItemParaBaixa } from "@/lib/agenda/consultas";
import {
  ariaQuantidadeDaBaixa,
  ariaRemoverDaBaixa,
  ariaValorDoCustoDaBaixa,
  DICA_PESSOAS_DA_AULA,
  DICA_PESSOAS_DO_CONTRATADO,
  FRASE_BAIXA_NAO_SE_DESFAZ,
  FRASE_CONTAS_A_PAGAR_DA_BAIXA,
  FRASE_DESCRICAO_DO_CUSTO,
  FRASE_ESCOLHA_ITEM_DA_BAIXA,
  FRASE_FALHA_AO_DAR_BAIXA,
  FRASE_LINHAS_ZERADAS_NAO_VAO,
  FRASE_PESSOAS_DA_BAIXA,
  FRASE_QUANTIDADE_DA_BAIXA,
  FRASE_SEM_CUSTO_NA_BAIXA,
  FRASE_SEM_MATERIAL_NA_BAIXA,
  FRASE_VALOR_DO_CUSTO,
  resumoDaBaixa,
  ROTULO_ACRESCENTAR,
  ROTULO_ACRESCENTAR_CUSTO_AVULSO,
  ROTULO_ACRESCENTAR_ITEM_DO_ESTOQUE,
  ROTULO_CONFIRMAR_BAIXA,
  ROTULO_CUSTO_AVULSO,
  ROTULO_DANDO_BAIXA,
  ROTULO_DAR_BAIXA,
  ROTULO_DESCRICAO_DO_CUSTO,
  ROTULO_ESCOLHA_UM_ITEM,
  ROTULO_MATERIAL_DA_BAIXA,
  ROTULO_OUTROS_CUSTOS_DA_BAIXA,
  ROTULO_PESSOAS_QUE_VIERAM,
  ROTULO_VALOR_DO_CUSTO,
  ROTULO_VOLTAR_DA_CONFIRMACAO,
  textoDuraveisDaBaixa,
  toastBaixaFeita,
  tituloDaBaixa,
} from "@/lib/agenda/textos-fichas";
import { ROTULO_UNIDADE, type Unidade } from "@/lib/cadastros/catalogo";
import { textoParaMilesimos } from "@/lib/estoque/esquemas";
import { converterReaisParaCentavos } from "@/lib/financeiro/dinheiro";
import { formatarReais } from "@/lib/financeiro/formato";
import { formatarDiaMes } from "@/lib/producao/calendario";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

import { CLASSE_DO_SELECT_DA_AGENDA } from "./campos-ficha-da-aula";
import { CLASSE_DO_CAMPO_DA_AGENDA } from "./campos-turma";

type BaixaAberta = Extract<BaixaDoEvento, { estado: "aberta" }>;

type LinhaDeMaterial = {
  chave: string;
  itemId: string;
  nome: string;
  unidade: string;
  quantidade: string;
  // Índice na sugestão da cópia; `null` = acrescentado à mão. Linha da cópia não editada acompanha as pessoas.
  daCopia: number | null;
  editada: boolean;
};

type LinhaDeCusto = {
  chave: string;
  descricao: string;
  valor: string;
  daCopia: number | null;
  editada: boolean;
};

// Milésimos → o texto do campo ("3", "0,5"), sem separador de milhar — o mesmo formato que `textoParaMilesimos` lê.
function milesimosParaCampo(milesimos: number): string {
  return String(milesimos / 1000).replace(".", ",");
}

// Centavos → o texto do campo ("80,00"), sem separador de milhar.
function centavosParaCampo(centavos: number): string {
  return (centavos / 100).toFixed(2).replace(".", ",");
}

function rotuloDaUnidade(unidade: string): string {
  return ROTULO_UNIDADE[unidade as Unidade] ?? unidade;
}

function pessoasDoCampo(texto: string): number | null {
  const limpo = texto.trim();
  return /^\d{1,3}$/.test(limpo) ? Number(limpo) : null;
}

function novaChave(): string {
  return crypto.randomUUID();
}

function semAsChaves(erros: Record<string, string>, ...chaves: string[]): Record<string, string> {
  return Object.fromEntries(Object.entries(erros).filter(([chave]) => !chaves.includes(chave)));
}

export type FolhaBaixaDoEventoProps = {
  evento: { id: string; tipo: string; data: string; titulo: string };
  baixa: BaixaAberta;
  aoFechar: () => void;
};

// A folha "Aconteceu: dar baixa" (quick 261211-jgz, D-02..D-06): tela toda no celular, `max-w-lg` no `md` (a `Folha`
// comum). Pessoas → material (cópia × pessoas, editável, removível, acrescentar do Estoque; duráveis só informação)
// → outros custos (cópia, editáveis, removíveis, custo avulso) → "Dar baixa" → o passo de confirmação com a frase da
// DP-07 e o resumo → "Confirmar baixa". A chave de envio nasce quando a folha abre: a resposta perdida devolve o mesmo
// resultado; outra aba tem outra chave e o servidor recusa ("já teve baixa"). O servidor refaz e confere tudo.
export function FolhaBaixaDoEvento({ evento, baixa, aoFechar }: FolhaBaixaDoEventoProps) {
  const router = useRouter();
  const [chaveDeEnvio] = useState(() => crypto.randomUUID());
  const sugestaoInicial = useMemo(
    () => sugestaoDaBaixa(baixa.copia, baixa.pessoasSugeridas),
    [baixa.copia, baixa.pessoasSugeridas],
  );
  const [pessoasTexto, setPessoasTexto] = useState(String(baixa.pessoasSugeridas));
  const [materiais, setMateriais] = useState<LinhaDeMaterial[]>(() =>
    sugestaoInicial.materiais.map((material, indice) => ({
      chave: novaChave(),
      itemId: material.itemId,
      nome: material.nome,
      unidade: material.unidade,
      quantidade: milesimosParaCampo(material.quantidadeMilesimos),
      daCopia: indice,
      editada: false,
    })),
  );
  const [custos, setCustos] = useState<LinhaDeCusto[]>(() =>
    sugestaoInicial.custos.map((custo, indice) => ({
      chave: novaChave(),
      descricao: custo.descricao,
      valor: centavosParaCampo(custo.valorCentavos),
      daCopia: indice,
      editada: false,
    })),
  );
  const [itemEscolhido, setItemEscolhido] = useState("");
  const [avulsoDescricao, setAvulsoDescricao] = useState("");
  const [avulsoValor, setAvulsoValor] = useState("");
  const [passo, setPasso] = useState<"editar" | "confirmar">("editar");
  const [enviando, setEnviando] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const refPessoas = useRef<HTMLInputElement>(null);

  const pessoas = pessoasDoCampo(pessoasTexto);
  const duraveis = sugestaoDaBaixa(baixa.copia, pessoas ?? 0).duraveis;
  const parteDosDuraveis = duraveis.reduce((total, duravel) => total + duravel.parteCentavos, 0);
  const itensPorId = useMemo(
    () => new Map<string, ItemParaBaixa>(baixa.itensDoEstoque.map((item) => [item.id, item])),
    [baixa.itensDoEstoque],
  );

  function mudarPessoas(texto: string) {
    setPessoasTexto(texto);
    const n = pessoasDoCampo(texto);
    if (n === null) {
      return;
    }
    // As linhas da cópia ainda não editadas à mão acompanham as pessoas (a mesma `sugestaoDaBaixa` do servidor).
    const nova = sugestaoDaBaixa(baixa.copia, n);
    setMateriais((linhas) =>
      linhas.map((linha) =>
        linha.daCopia !== null && !linha.editada && nova.materiais[linha.daCopia]
          ? { ...linha, quantidade: milesimosParaCampo(nova.materiais[linha.daCopia].quantidadeMilesimos) }
          : linha,
      ),
    );
    setCustos((linhas) =>
      linhas.map((linha) =>
        linha.daCopia !== null && !linha.editada && nova.custos[linha.daCopia]
          ? { ...linha, valor: centavosParaCampo(nova.custos[linha.daCopia].valorCentavos) }
          : linha,
      ),
    );
  }

  function acrescentarItem() {
    const item = itensPorId.get(itemEscolhido);
    if (!item) {
      setErros((atuais) => ({ ...atuais, acrescentarItem: FRASE_ESCOLHA_ITEM_DA_BAIXA }));
      return;
    }
    setErros((atuais) => semAsChaves(atuais, "acrescentarItem"));
    setMateriais((linhas) => [
      ...linhas,
      { chave: novaChave(), itemId: item.id, nome: item.nome, unidade: item.unidade, quantidade: "", daCopia: null, editada: true },
    ]);
    setItemEscolhido("");
  }

  function acrescentarAvulso() {
    const descricao = avulsoDescricao.trim();
    const convertido = converterReaisParaCentavos(avulsoValor);
    const novosErros: Record<string, string> = {};
    if (descricao === "" || [...descricao].length > 120) {
      novosErros.avulsoDescricao = FRASE_DESCRICAO_DO_CUSTO;
    }
    if (!convertido.ok || convertido.centavos === null || convertido.centavos <= 0) {
      novosErros.avulsoValor = FRASE_VALOR_DO_CUSTO;
    }
    if (Object.keys(novosErros).length > 0) {
      setErros((atuais) => ({ ...atuais, ...novosErros }));
      return;
    }
    setErros((atuais) => semAsChaves(atuais, "avulsoDescricao", "avulsoValor"));
    setCustos((linhas) => [
      ...linhas,
      { chave: novaChave(), descricao, valor: avulsoValor.trim(), daCopia: null, editada: true },
    ]);
    setAvulsoDescricao("");
    setAvulsoValor("");
  }

  // O que vai ao servidor: linhas vazias/zeradas ficam de fora (a folha diz isso); texto torto vira erro na linha.
  function montarEnvio():
    | { ok: true; materiais: { itemId: string; quantidade: string; chave: string }[]; custos: { descricao: string; valor: string; chave: string; centavos: number }[] }
    | { ok: false; erros: Record<string, string> } {
    const novosErros: Record<string, string> = {};
    if (pessoas === null) {
      novosErros.pessoas = FRASE_PESSOAS_DA_BAIXA;
    }
    const materiaisDoEnvio: { itemId: string; quantidade: string; chave: string }[] = [];
    for (const linha of materiais) {
      const texto = linha.quantidade.trim();
      if (texto === "") {
        continue;
      }
      const lido = textoParaMilesimos(texto);
      if (lido.ok) {
        materiaisDoEnvio.push({ itemId: linha.itemId, quantidade: texto, chave: linha.chave });
      } else if (Number(texto.replace(",", ".")) !== 0) {
        novosErros[`material-${linha.chave}`] = lido.erro || FRASE_QUANTIDADE_DA_BAIXA;
      }
    }
    const custosDoEnvio: { descricao: string; valor: string; chave: string; centavos: number }[] = [];
    for (const linha of custos) {
      const convertido = converterReaisParaCentavos(linha.valor);
      if (convertido.ok && (convertido.centavos === null || convertido.centavos === 0)) {
        continue;
      }
      if (!convertido.ok || convertido.centavos === null || convertido.centavos < 0) {
        novosErros[`custo-${linha.chave}`] = FRASE_VALOR_DO_CUSTO;
        continue;
      }
      custosDoEnvio.push({ descricao: linha.descricao, valor: linha.valor.trim(), chave: linha.chave, centavos: convertido.centavos });
    }
    if (Object.keys(novosErros).length > 0) {
      return { ok: false, erros: novosErros };
    }
    return { ok: true, materiais: materiaisDoEnvio, custos: custosDoEnvio };
  }

  const envio = montarEnvio();

  function focarPrimeiroErro(chaves: Record<string, string>) {
    const primeira = Object.keys(chaves)[0];
    if (primeira === undefined) {
      return;
    }
    const alvo = document.querySelector<HTMLElement>(`[data-campo-da-baixa="${primeira}"]`);
    (alvo ?? refPessoas.current)?.focus();
  }

  function irParaConfirmacao() {
    setErroGeral(null);
    if (!envio.ok) {
      setErros(envio.erros);
      focarPrimeiroErro(envio.erros);
      return;
    }
    setErros({});
    setPasso("confirmar");
  }

  async function confirmar() {
    if (!envio.ok || pessoas === null) {
      setPasso("editar");
      return;
    }
    setEnviando(true);
    setErroGeral(null);
    try {
      const resposta = await darBaixaNoEvento({
        eventoId: evento.id,
        pessoas,
        materiais: envio.materiais.map(({ itemId, quantidade }) => ({ itemId, quantidade })),
        custos: envio.custos.map(({ descricao, valor }) => ({ descricao, valor })),
        chaveDeEnvio,
      });
      if (resposta.ok) {
        toast.success(toastBaixaFeita(resposta.dados.movimentos, resposta.dados.contas.length));
        aoFechar();
        router.refresh();
        return;
      }
      // Erro de campo do servidor ("materiais.2.quantidade") volta para a linha certa.
      const campos: Record<string, string> = {};
      for (const [caminho, frase] of Object.entries(resposta.campos ?? {})) {
        const [lista, indice] = caminho.split(".");
        const posicao = Number(indice);
        if (caminho === "pessoas") {
          campos.pessoas = frase;
        } else if (lista === "materiais" && envio.materiais[posicao]) {
          campos[`material-${envio.materiais[posicao].chave}`] = frase;
        } else if (lista === "custos" && envio.custos[posicao]) {
          campos[`custo-${envio.custos[posicao].chave}`] = frase;
        }
      }
      if (Object.keys(campos).length > 0) {
        setErros(campos);
        setPasso("editar");
        focarPrimeiroErro(campos);
      }
      setErroGeral(resposta.erro);
    } catch {
      setErroGeral(FRASE_FALHA_AO_DAR_BAIXA);
    } finally {
      setEnviando(false);
    }
  }

  const totalDasContas = envio.ok ? envio.custos.reduce((total, custo) => total + custo.centavos, 0) : 0;

  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto && !enviando) {
          aoFechar();
        }
      }}
    >
      <Folha data-testid="folha-baixa" onOpenAutoFocus={(eventoDeFoco) => eventoDeFoco.preventDefault()}>
        <FolhaCabecalho
          titulo={tituloDaBaixa(evento.titulo, formatarDiaMes(evento.data))}
          descricao={FRASE_CONTAS_A_PAGAR_DA_BAIXA}
          aoFechar={aoFechar}
          fecharDesabilitado={enviando}
          dataTestIdFechar="folha-baixa-fechar"
          classeTitulo="break-words"
        />
        <FolhaCorpo>
          {passo === "editar" ? (
            <div className="flex flex-col gap-6">
              {/* Pessoas (D-02). */}
              <div className="flex flex-col gap-2">
                <label htmlFor="baixa-pessoas" className="text-apoio text-tinta font-semibold">
                  {ROTULO_PESSOAS_QUE_VIERAM}
                </label>
                <Input
                  id="baixa-pessoas"
                  ref={refPessoas}
                  data-testid="baixa-pessoas"
                  data-campo-da-baixa="pessoas"
                  inputMode="numeric"
                  autoComplete="off"
                  value={pessoasTexto}
                  aria-invalid={erros.pessoas !== undefined}
                  aria-describedby="baixa-pessoas-dica"
                  onChange={(e) => mudarPessoas(e.target.value)}
                  className={`${CLASSE_DO_CAMPO_DA_AGENDA} max-w-32 tabular-nums`}
                />
                <p id="baixa-pessoas-dica" className="text-apoio text-tinta-fraca">
                  {evento.tipo === "contratado" ? DICA_PESSOAS_DO_CONTRATADO : DICA_PESSOAS_DA_AULA}
                </p>
                {erros.pessoas ? (
                  <p role="alert" className="text-apoio text-erro">
                    {erros.pessoas}
                  </p>
                ) : null}
              </div>

              {/* Material (D-03, DP-05). */}
              <section className="flex flex-col gap-3" aria-labelledby="baixa-material-titulo">
                <h3 id="baixa-material-titulo" className="text-apoio text-tinta-media font-semibold tracking-[0.06em] uppercase">
                  {ROTULO_MATERIAL_DA_BAIXA}
                </h3>
                {materiais.length === 0 ? (
                  <p data-testid="baixa-sem-material" className="text-corpo text-tinta-fraca">
                    {FRASE_SEM_MATERIAL_NA_BAIXA}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {materiais.map((linha) => {
                      const unidade = rotuloDaUnidade(linha.unidade);
                      const erro = erros[`material-${linha.chave}`];
                      return (
                        <li key={linha.chave} data-testid="baixa-material-linha" data-item-id={linha.itemId} className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="text-corpo text-tinta min-w-0 grow break-words">{linha.nome}</span>
                            <Input
                              data-testid="baixa-material-quantidade"
                              data-campo-da-baixa={`material-${linha.chave}`}
                              aria-label={ariaQuantidadeDaBaixa(linha.nome, unidade)}
                              aria-invalid={erro !== undefined}
                              inputMode="decimal"
                              autoComplete="off"
                              value={linha.quantidade}
                              onChange={(e) =>
                                setMateriais((linhas) =>
                                  linhas.map((l) => (l.chave === linha.chave ? { ...l, quantidade: e.target.value, editada: true } : l)),
                                )
                              }
                              className={`${CLASSE_DO_CAMPO_DA_AGENDA} w-24 shrink-0 tabular-nums`}
                            />
                            <span className="text-apoio text-tinta-fraca w-6 shrink-0">{unidade}</span>
                            <button
                              type="button"
                              aria-label={ariaRemoverDaBaixa(linha.nome)}
                              onClick={() => setMateriais((linhas) => linhas.filter((l) => l.chave !== linha.chave))}
                              className="hover:bg-muted text-tinta-media flex size-11 shrink-0 items-center justify-center rounded-md focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </button>
                          </div>
                          {erro ? (
                            <p role="alert" className="text-apoio text-erro">
                              {erro}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {duraveis.length > 0 ? (
                  <p data-testid="baixa-duraveis" className="text-apoio text-tinta-fraca">
                    {textoDuraveisDaBaixa(
                      duraveis.map((duravel) => duravel.nome),
                      formatarReais(parteDosDuraveis),
                    )}
                  </p>
                ) : null}
                {baixa.itensDoEstoque.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <label htmlFor="baixa-acrescentar-item" className="text-apoio text-tinta font-semibold">
                      {ROTULO_ACRESCENTAR_ITEM_DO_ESTOQUE}
                    </label>
                    <div className="flex items-start gap-2">
                      <select
                        id="baixa-acrescentar-item"
                        data-testid="baixa-acrescentar-item"
                        data-campo-da-baixa="acrescentarItem"
                        value={itemEscolhido}
                        aria-invalid={erros.acrescentarItem !== undefined}
                        onChange={(e) => setItemEscolhido(e.target.value)}
                        className={CLASSE_DO_SELECT_DA_AGENDA}
                      >
                        <option value="">{ROTULO_ESCOLHA_UM_ITEM}</option>
                        {baixa.itensDoEstoque.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.nome} ({rotuloDaUnidade(item.unidade)})
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="outline"
                        data-testid="baixa-acrescentar-item-botao"
                        onClick={acrescentarItem}
                        className="text-corpo h-auto min-h-[44px] shrink-0 px-4 font-semibold"
                      >
                        {ROTULO_ACRESCENTAR}
                      </Button>
                    </div>
                    {erros.acrescentarItem ? (
                      <p role="alert" className="text-apoio text-erro">
                        {erros.acrescentarItem}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </section>

              {/* Outros custos (D-04, DP-06). */}
              <section className="flex flex-col gap-3" aria-labelledby="baixa-custos-titulo">
                <h3 id="baixa-custos-titulo" className="text-apoio text-tinta-media font-semibold tracking-[0.06em] uppercase">
                  {ROTULO_OUTROS_CUSTOS_DA_BAIXA}
                </h3>
                {custos.length === 0 ? (
                  <p data-testid="baixa-sem-custo" className="text-corpo text-tinta-fraca">
                    {FRASE_SEM_CUSTO_NA_BAIXA}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {custos.map((linha) => {
                      const erro = erros[`custo-${linha.chave}`];
                      return (
                        <li key={linha.chave} data-testid="baixa-custo-linha" className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="text-corpo text-tinta min-w-0 grow break-words">{linha.descricao}</span>
                            <span className="text-apoio text-tinta-fraca shrink-0">R$</span>
                            <Input
                              data-testid="baixa-custo-valor"
                              data-campo-da-baixa={`custo-${linha.chave}`}
                              aria-label={ariaValorDoCustoDaBaixa(linha.descricao)}
                              aria-invalid={erro !== undefined}
                              inputMode="decimal"
                              autoComplete="off"
                              value={linha.valor}
                              onChange={(e) =>
                                setCustos((linhas) =>
                                  linhas.map((l) => (l.chave === linha.chave ? { ...l, valor: e.target.value, editada: true } : l)),
                                )
                              }
                              className={`${CLASSE_DO_CAMPO_DA_AGENDA} w-28 shrink-0 tabular-nums`}
                            />
                            <button
                              type="button"
                              aria-label={ariaRemoverDaBaixa(linha.descricao)}
                              onClick={() => setCustos((linhas) => linhas.filter((l) => l.chave !== linha.chave))}
                              className="hover:bg-muted text-tinta-media flex size-11 shrink-0 items-center justify-center rounded-md focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </button>
                          </div>
                          {erro ? (
                            <p role="alert" className="text-apoio text-erro">
                              {erro}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <fieldset className="border-borda flex flex-col gap-2 rounded-md border p-3">
                  <legend className="text-apoio text-tinta px-1 font-semibold">{ROTULO_CUSTO_AVULSO}</legend>
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="flex min-w-0 grow basis-40 flex-col gap-1">
                      <label htmlFor="baixa-avulso-descricao" className="text-apoio text-tinta-media">
                        {ROTULO_DESCRICAO_DO_CUSTO}
                      </label>
                      <Input
                        id="baixa-avulso-descricao"
                        data-testid="baixa-avulso-descricao"
                        data-campo-da-baixa="avulsoDescricao"
                        autoComplete="off"
                        value={avulsoDescricao}
                        aria-invalid={erros.avulsoDescricao !== undefined}
                        onChange={(e) => setAvulsoDescricao(e.target.value)}
                        className={CLASSE_DO_CAMPO_DA_AGENDA}
                      />
                    </div>
                    <div className="flex w-32 flex-col gap-1">
                      <label htmlFor="baixa-avulso-valor" className="text-apoio text-tinta-media">
                        {ROTULO_VALOR_DO_CUSTO}
                      </label>
                      <Input
                        id="baixa-avulso-valor"
                        data-testid="baixa-avulso-valor"
                        data-campo-da-baixa="avulsoValor"
                        inputMode="decimal"
                        autoComplete="off"
                        value={avulsoValor}
                        aria-invalid={erros.avulsoValor !== undefined}
                        onChange={(e) => setAvulsoValor(e.target.value)}
                        className={`${CLASSE_DO_CAMPO_DA_AGENDA} tabular-nums`}
                      />
                    </div>
                  </div>
                  {erros.avulsoDescricao || erros.avulsoValor ? (
                    <p role="alert" className="text-apoio text-erro">
                      {erros.avulsoDescricao ?? erros.avulsoValor}
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="baixa-acrescentar-avulso"
                    onClick={acrescentarAvulso}
                    className="text-corpo h-auto min-h-[44px] self-start px-4 font-semibold"
                  >
                    {ROTULO_ACRESCENTAR_CUSTO_AVULSO}
                  </Button>
                </fieldset>
                <p className="text-apoio text-tinta-fraca">{FRASE_CONTAS_A_PAGAR_DA_BAIXA}</p>
                <p className="text-apoio text-tinta-fraca">{FRASE_LINHAS_ZERADAS_NAO_VAO}</p>
              </section>
            </div>
          ) : (
            <div className="flex flex-col gap-4" data-testid="baixa-confirmacao">
              <p className="bg-atencao-fundo text-atencao text-corpo rounded-md p-4" role="status">
                {FRASE_BAIXA_NAO_SE_DESFAZ}
              </p>
              <p data-testid="baixa-resumo" className="text-corpo text-tinta">
                {resumoDaBaixa(envio.ok ? envio.materiais.length : 0, envio.ok ? envio.custos.length : 0, formatarReais(totalDasContas))}
              </p>
            </div>
          )}
          {erroGeral ? (
            <p role="alert" data-testid="baixa-erro" className="text-corpo text-erro mt-4">
              {erroGeral}
            </p>
          ) : null}
        </FolhaCorpo>
        <FolhaRodape className="flex-row flex-wrap items-start justify-between gap-2">
          {passo === "editar" ? (
            <>
              <span />
              <Button
                type="button"
                data-testid="baixa-dar-baixa"
                onClick={irParaConfirmacao}
                className="text-corpo min-h-[52px] px-6 font-semibold"
              >
                {ROTULO_DAR_BAIXA}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                data-testid="baixa-voltar"
                disabled={enviando}
                onClick={() => setPasso("editar")}
                className="text-corpo h-auto min-h-[44px] px-4 font-semibold"
              >
                {ROTULO_VOLTAR_DA_CONFIRMACAO}
              </Button>
              <Button
                type="button"
                data-testid="baixa-confirmar"
                disabled={enviando}
                onClick={confirmar}
                className="text-corpo min-h-[52px] px-6 font-semibold"
              >
                {enviando ? ROTULO_DANDO_BAIXA : ROTULO_CONFIRMAR_BAIXA}
              </Button>
            </>
          )}
        </FolhaRodape>
      </Folha>
    </Dialog>
  );
}
