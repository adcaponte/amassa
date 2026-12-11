"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Archive, ArchiveRestore, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { arquivarFichaEvento, desarquivarFichaEvento, salvarFichaEvento } from "@/lib/agenda/acoes-fichas";
import type { FichaEvento } from "@/lib/agenda/consultas-fichas";
import type { EntradaSalvarFichaEvento } from "@/lib/agenda/esquemas-fichas";
import {
  BASES_DE_CUSTO,
  LIMITE_DE_PESSOAS,
  MEIOS_ESTIMADOS,
  MODELOS_DE_PRECO,
  TIPOS_DE_FICHA_EVENTO,
  custoDaLinhaPorPessoa,
  resumoDaFicha,
  type BaseDoCusto,
  type FichaParaConta,
  type LinhaDeMaterialParaConta,
  type MeioEstimado,
  type ModeloDePreco,
  type ModeloDePrecoDaFicha,
  type TipoDeFichaEvento,
} from "@/lib/agenda/ficha-evento";
import {
  ARIA_COMO_COBRA,
  ARIA_TAXA_ESTIMADA,
  ARIA_TIPO_DA_FICHA,
  DICA_MATERIAL_DA_FICHA,
  DICA_MINIMO_DE_PESSOAS,
  DICA_OUTROS_CUSTOS,
  DICA_TAXA_ESTIMADA,
  DICA_VAGAS_DA_FICHA,
  FRASE_DESCRICAO_DO_CUSTO,
  FRASE_EXTRA_POR_PESSOA,
  FRASE_FALHA_AO_ARQUIVAR,
  FRASE_FALHA_AO_DESARQUIVAR,
  FRASE_FALHA_AO_SALVAR_FICHA,
  FRASE_ITEM_FORA_DA_LISTA,
  FRASE_ITEM_SEM_CUSTO,
  FRASE_MINIMO_DE_PESSOAS,
  FRASE_MINIMO_PASSA_DAS_VAGAS,
  FRASE_NOME_DA_FICHA,
  FRASE_OBSERVACAO_LONGA,
  FRASE_PACOTE_ATE,
  FRASE_PACOTE_DA_FICHA,
  FRASE_PACOTE_PASSA_DAS_VAGAS,
  FRASE_PRECO_POR_PESSOA_DA_FICHA,
  FRASE_QUANTIDADE_DA_LINHA,
  FRASE_TAXA_ZERO,
  FRASE_USOS_DA_LINHA,
  FRASE_VAGAS_DA_FICHA,
  FRASE_VALOR_DO_CUSTO,
  PLACEHOLDER_NOME_DA_FICHA,
  ROTULO_ARQUIVAR_FICHA,
  ROTULO_BASE_DO_CUSTO,
  ROTULO_COMO_COBRA,
  ROTULO_DESARQUIVAR_FICHA,
  ROTULO_DESCRICAO_DO_CUSTO,
  ROTULO_DURAVEL,
  ROTULO_EXTRA_POR_PESSOA,
  ROTULO_MAIS_MATERIAL_DA_FICHA,
  ROTULO_MAIS_OUTRO_CUSTO,
  ROTULO_MEIO_ESTIMADO,
  ROTULO_MINIMO_DE_PESSOAS,
  ROTULO_MODELO_DE_PRECO,
  ROTULO_NOME_DA_FICHA,
  ROTULO_NUMERO_DE_USOS,
  ROTULO_OBSERVACAO_DA_FICHA,
  ROTULO_PACOTE,
  ROTULO_PACOTE_ATE,
  ROTULO_PRECO_POR_PESSOA,
  ROTULO_QUANTIDADE_POR_PESSOA,
  ROTULO_SALVANDO_FICHA,
  ROTULO_SALVAR_FICHA,
  ROTULO_TIPO_DA_FICHA,
  ROTULO_TIPO_DE_FICHA,
  ROTULO_VAGAS_DA_FICHA,
  ROTULO_VALOR_DO_CUSTO,
  TEXTO_SEM_MATERIAL_NA_FICHA,
  TEXTO_SEM_OUTRO_CUSTO,
  TITULO_MATERIAL_DA_FICHA,
  TITULO_OUTROS_CUSTOS,
  TITULO_TAXA_ESTIMADA,
  TOAST_FICHA_ARQUIVADA,
  TOAST_FICHA_CRIADA,
  TOAST_FICHA_DESARQUIVADA,
  TOAST_FICHA_SALVA,
  ariaBaseDoCusto,
  ariaRemoverCusto,
  ariaRemoverMaterial,
  rotuloTaxaDoCartao,
  textoArquivadaEm,
  textoCustoDaLinha,
} from "@/lib/agenda/textos-fichas";
import { ROTULO_UNIDADE, type Unidade } from "@/lib/cadastros/catalogo";
import type { EstadoDoItem } from "@/lib/estoque/custo";
import { textoParaMilesimos } from "@/lib/estoque/esquemas";
import { textoDeMilesimos } from "@/lib/estoque/saldo";
import { centavosParaCampo, converterReaisParaCentavos } from "@/lib/financeiro/dinheiro";
import { formatarReais, hojeEmBrasilia } from "@/lib/financeiro/formato";
import type { AreaFinanceira } from "@/lib/financeiro/textos";
import { formatarDiaMes } from "@/lib/producao/calendario";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useEstoque } from "@/components/amassa/estoque/provedor-estoque";
import { SeletorMaterial } from "@/components/amassa/estoque/seletor-material";

import { CLASSE_DO_CAMPO_DA_AGENDA } from "./campos-turma";
import { ConfirmarApagarFicha } from "./confirmar-apagar-ficha";
import { ResultadoFichaEvento, type EstadoDoCustoDoEstoque } from "./resultado-ficha-evento";

export type EditorFichaEventoProps = {
  // `null` = ficha nova.
  ficha: FichaEvento | null;
  taxaCartaoPontosBase: number;
};

type LinhaDeMaterialNoEditor = {
  chave: string;
  itemId: string;
  nome: string;
  codigo: string | null;
  unidade: Unidade;
  quantidade: string;
  duravel: boolean;
  usos: string;
};

type LinhaDeCustoNoEditor = {
  chave: string;
  descricao: string;
  valor: string;
  base: BaseDoCusto;
};

const CLASSE_CAMPO = `${CLASSE_DO_CAMPO_DA_AGENDA} min-h-[52px] bg-superficie`;
const CLASSE_ROTULO = "text-apoio text-tinta font-semibold";
const CLASSE_DICA = "text-apoio text-tinta-fraca";
const CLASSE_ERRO = "text-apoio text-erro";

// O id do campo no DOM a partir da chave de erro ("preco.minimoPessoas" → "ficha-preco-minimoPessoas").
function idDoCampo(chave: string): string {
  return `ficha-${chave.replace(/\./g, "-")}`;
}

function inteiroDoTexto(texto: string): number | null {
  const limpo = texto.trim();
  return /^\d{1,9}$/.test(limpo) ? Number(limpo) : null;
}

function centavosDoTexto(texto: string): number | null {
  const convertido = converterReaisParaCentavos(texto);
  return convertido.ok ? convertido.centavos : null;
}

function milesimosDoTexto(texto: string): number | null {
  const convertido = textoParaMilesimos(texto);
  return convertido.ok ? convertido.milesimos : null;
}

// Um grupo de escolha única (rádio): 44px, setas movem a escolha — o molde de `EscolhaExperimental`.
function GrupoDeEscolha<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
  prefixoTestId,
  colunas,
  desabilitado,
}: {
  rotulo: string;
  opcoes: readonly { valor: T; rotulo: string }[];
  valor: T;
  aoEscolher: (novo: T) => void;
  prefixoTestId: string;
  colunas: string;
  desabilitado: boolean;
}) {
  const botoes = useRef<Partial<Record<string, HTMLButtonElement | null>>>({});

  function aoTeclar(evento: KeyboardEvent<HTMLButtonElement>) {
    const passo =
      evento.key === "ArrowRight" || evento.key === "ArrowDown"
        ? 1
        : evento.key === "ArrowLeft" || evento.key === "ArrowUp"
          ? -1
          : 0;
    if (passo === 0) {
      return;
    }
    evento.preventDefault();
    const indice = opcoes.findIndex((opcao) => opcao.valor === valor);
    const nova = opcoes[(indice + passo + opcoes.length) % opcoes.length];
    aoEscolher(nova.valor);
    botoes.current[nova.valor]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={rotulo} className={cn("grid gap-2", colunas)}>
      {opcoes.map((opcao) => {
        const marcado = opcao.valor === valor;
        return (
          <button
            key={opcao.valor}
            ref={(elemento) => {
              botoes.current[opcao.valor] = elemento;
            }}
            type="button"
            role="radio"
            aria-checked={marcado}
            tabIndex={marcado ? 0 : -1}
            disabled={desabilitado}
            data-testid={`${prefixoTestId}-${opcao.valor}`}
            onClick={() => aoEscolher(opcao.valor)}
            onKeyDown={aoTeclar}
            className={cn(
              "text-corpo min-h-[44px] rounded-md border px-3 py-2 font-semibold focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50",
              marcado ? "bg-acento border-acento text-white" : "bg-superficie border-borda-forte text-tinta-media",
            )}
          >
            {opcao.rotulo}
          </button>
        );
      })}
    </div>
  );
}

function Secao({ titulo, dica, children, testId }: { titulo: string; dica?: string; children: ReactNode; testId?: string }) {
  return (
    <fieldset data-testid={testId} className="border-borda flex min-w-0 flex-col gap-3 border-t pt-4">
      <legend className="text-titulo text-tinta float-left mb-1 w-full">{titulo}</legend>
      {dica ? <p className={cn(CLASSE_DICA, "-mt-1")}>{dica}</p> : null}
      {children}
    </fieldset>
  );
}

// O editor da ficha de evento (quick 261211-fa2, D-03..D-08): o formulário e, ao lado (a partir de `lg`)
// ou abaixo (celular), o painel do resultado — recalculado a cada tecla pelo MESMO `resumoDaFicha` que a
// aba Fichas usa no servidor, com o custo médio de agora de cada material (a lista do Estoque do
// `ProvedorDoEstoque`). Texto vira centavos e milésimos aqui por conveniência; o servidor valida de novo
// (Zod). Remover uma linha é rascunho — nada se perde até "Salvar ficha".
export function EditorFichaEvento({ ficha, taxaCartaoPontosBase }: EditorFichaEventoProps) {
  const router = useRouter();
  const { lista } = useEstoque();
  const proximaChave = useRef(0);
  const novaChave = () => {
    proximaChave.current += 1;
    return `linha-${proximaChave.current}`;
  };

  const [nome, setNome] = useState(ficha?.nome ?? "");
  const [tipo, setTipo] = useState<TipoDeFichaEvento>(ficha?.tipo ?? "aula_avulsa");
  const [vagas, setVagas] = useState(ficha ? String(ficha.vagas) : "");
  const [modelo, setModelo] = useState<ModeloDePrecoDaFicha>(ficha?.modeloPreco ?? "por_pessoa");
  const [precoPessoa, setPrecoPessoa] = useState(centavosParaCampo(ficha?.precoPessoaCentavos ?? null));
  const [minimo, setMinimo] = useState(ficha?.minimoPessoas ? String(ficha.minimoPessoas) : "");
  const [pacote, setPacote] = useState(centavosParaCampo(ficha?.pacoteCentavos ?? null));
  const [pacoteAte, setPacoteAte] = useState(ficha?.pacoteAtePessoas ? String(ficha.pacoteAtePessoas) : "");
  const [extra, setExtra] = useState(centavosParaCampo(ficha?.extraPessoaCentavos ?? null));
  const [materiais, setMateriais] = useState<LinhaDeMaterialNoEditor[]>(() =>
    (ficha?.materiais ?? []).map((linha, indice) => ({
      chave: `salva-${indice}`,
      itemId: linha.itemId,
      nome: linha.nome,
      codigo: linha.codigo,
      unidade: linha.unidade,
      quantidade: textoDeMilesimos(linha.quantidadeMilesimos),
      duravel: linha.duravel,
      usos: linha.usos ? String(linha.usos) : "",
    })),
  );
  const [custos, setCustos] = useState<LinhaDeCustoNoEditor[]>(() =>
    (ficha?.custos ?? []).map((custo, indice) => ({
      chave: `salvo-${indice}`,
      descricao: custo.descricao,
      valor: centavosParaCampo(custo.valorCentavos),
      base: custo.base,
    })),
  );
  const [meio, setMeio] = useState<MeioEstimado>(ficha?.meioEstimado ?? "pix");
  const [observacao, setObservacao] = useState(ficha?.observacao ?? "");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [mexendoNoArquivo, setMexendoNoArquivo] = useState(false);
  const [seletorAberto, setSeletorAberto] = useState(false);
  const [area, setArea] = useState<AreaFinanceira | null>("espaco");
  const emVoo = useRef(false);
  const formulario = useRef<HTMLFormElement>(null);
  // O campo da linha recém-criada recebe o foco DEPOIS de a linha existir (efeito pós-commit), nunca num
  // `requestAnimationFrame` solto: o quadro podia chegar quando a pessoa já digitava no campo seguinte e
  // roubar o foco no meio da digitação (o valor ia parar na descrição).
  const focarDepoisDoCommit = useRef<string | null>(null);
  useEffect(() => {
    if (focarDepoisDoCommit.current !== null) {
      document.getElementById(focarDepoisDoCommit.current)?.focus();
      focarDepoisDoCommit.current = null;
    }
  });

  // O estado de cada item no Estoque agora (o custo médio, D-05) — só com a lista pronta.
  const estados = useMemo(() => {
    const mapa = new Map<string, EstadoDoItem>();
    if (lista.estado === "pronta") {
      for (const saldo of lista.saldos) {
        mapa.set(saldo.id, {
          saldoMilesimos: saldo.saldoMilesimos,
          valorCentavos: saldo.valorCentavos,
          ultimaEntradaComPreco: saldo.ultimaEntradaComPreco,
        });
      }
    }
    return mapa;
  }, [lista]);

  const vagasNumero = inteiroDoTexto(vagas);
  const vagasValidas = vagasNumero !== null && vagasNumero >= 1 && vagasNumero <= LIMITE_DE_PESSOAS ? vagasNumero : 0;

  const linhasParaConta: (LinhaDeMaterialParaConta | null)[] = materiais.map((linha) => {
    const milesimos = milesimosDoTexto(linha.quantidade);
    if (milesimos === null) {
      return null;
    }
    const usos = inteiroDoTexto(linha.usos);
    const duravel = linha.duravel && usos !== null && usos >= 2;
    return {
      quantidadeMilesimos: milesimos,
      duravel,
      usos: duravel ? usos : null,
      estado: estados.get(linha.itemId) ?? null,
    };
  });

  const precoAoVivo: ModeloDePreco =
    modelo === "pacote"
      ? {
          modelo: "pacote",
          pacoteCentavos: centavosDoTexto(pacote) ?? 0,
          pacoteAtePessoas: Math.max(1, inteiroDoTexto(pacoteAte) ?? 1),
          extraPessoaCentavos: centavosDoTexto(extra) ?? 0,
        }
      : {
          modelo: "por_pessoa",
          precoPessoaCentavos: centavosDoTexto(precoPessoa) ?? 0,
          minimoPessoas: (() => {
            const valor = inteiroDoTexto(minimo);
            return valor !== null && valor >= 1 ? valor : null;
          })(),
        };

  const fichaAoVivo: FichaParaConta = {
    vagas: vagasValidas,
    preco: precoAoVivo,
    materiais: linhasParaConta.filter((linha): linha is LinhaDeMaterialParaConta => linha !== null),
    custos: custos.flatMap((custo) => {
      const valor = centavosDoTexto(custo.valor);
      return valor !== null && valor > 0 ? [{ valorCentavos: valor, base: custo.base }] : [];
    }),
    meio,
  };
  const resumo = resumoDaFicha(fichaAoVivo, taxaCartaoPontosBase);
  const estadoDoCusto: EstadoDoCustoDoEstoque =
    materiais.length === 0 ? "pronto" : lista.estado === "pronta" ? "pronto" : lista.estado === "erro" ? "erro" : "carregando";

  function limparErro(chave: string) {
    if (chave in erros) {
      setErros((anteriores) => {
        const proximos = { ...anteriores };
        delete proximos[chave];
        return proximos;
      });
    }
  }

  function focarPrimeiroErro() {
    window.requestAnimationFrame(() => {
      formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
  }

  function focarCampo(id: string) {
    window.requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  function escolherMaterial(itemId: string) {
    setSeletorAberto(false);
    const existente = materiais.findIndex((linha) => linha.itemId === itemId);
    if (existente !== -1) {
      // O mesmo item não entra duas vezes: foca a quantidade da linha que já existe.
      focarCampo(idDoCampo(`materiais.${existente}.quantidadeMilesimos`));
      return;
    }
    const saldo = lista.estado === "pronta" ? lista.saldos.find((linha) => linha.id === itemId) : undefined;
    if (!saldo) {
      return;
    }
    const indice = materiais.length;
    const chave = novaChave();
    setMateriais((anteriores) => [
      ...anteriores,
      {
        chave,
        itemId,
        nome: saldo.nome,
        codigo: saldo.codigo,
        unidade: saldo.unidade,
        quantidade: "",
        duravel: false,
        usos: "",
      },
    ]);
    focarCampo(idDoCampo(`materiais.${indice}.quantidadeMilesimos`));
  }

  function mudarMaterial(indice: number, mudanca: Partial<LinhaDeMaterialNoEditor>) {
    setMateriais((anteriores) => anteriores.map((linha, i) => (i === indice ? { ...linha, ...mudanca } : linha)));
  }

  function mudarCusto(indice: number, mudanca: Partial<LinhaDeCustoNoEditor>) {
    setCustos((anteriores) => anteriores.map((custo, i) => (i === indice ? { ...custo, ...mudanca } : custo)));
  }

  // Tirar uma linha muda os índices: os erros por linha deixam de casar — somem todos os das linhas.
  function semErrosDeLinhas(prefixo: "materiais" | "custos") {
    setErros((anteriores) =>
      Object.fromEntries(Object.entries(anteriores).filter(([chave]) => !chave.startsWith(`${prefixo}.`))),
    );
  }

  // Confere no cliente (conveniência) e monta o que vai ao servidor; `null` quando há erro.
  function montarEntrada(): EntradaSalvarFichaEvento | null {
    const novos: Record<string, string> = {};
    const nomeAparado = nome.trim();
    if (nomeAparado.length < 1 || nomeAparado.length > 120) {
      novos.nome = FRASE_NOME_DA_FICHA;
    }
    const vagasLidas = inteiroDoTexto(vagas);
    if (vagasLidas === null || vagasLidas < 1 || vagasLidas > LIMITE_DE_PESSOAS) {
      novos.vagas = FRASE_VAGAS_DA_FICHA;
    }

    let preco: EntradaSalvarFichaEvento["preco"] | null = null;
    if (modelo === "por_pessoa") {
      const centavos = centavosDoTexto(precoPessoa);
      if (centavos === null || centavos < 1) {
        novos["preco.precoPessoaCentavos"] = FRASE_PRECO_POR_PESSOA_DA_FICHA;
      }
      let minimoLido: number | null = null;
      if (minimo.trim() !== "") {
        minimoLido = inteiroDoTexto(minimo);
        if (minimoLido === null || minimoLido < 1 || minimoLido > LIMITE_DE_PESSOAS) {
          novos["preco.minimoPessoas"] = FRASE_MINIMO_DE_PESSOAS;
        } else if (vagasLidas !== null && minimoLido > vagasLidas) {
          novos["preco.minimoPessoas"] = FRASE_MINIMO_PASSA_DAS_VAGAS;
        }
      }
      preco = { modelo: "por_pessoa", precoPessoaCentavos: centavos ?? 0, minimoPessoas: minimoLido };
    } else {
      const centavos = centavosDoTexto(pacote);
      if (centavos === null || centavos < 1) {
        novos["preco.pacoteCentavos"] = FRASE_PACOTE_DA_FICHA;
      }
      const ate = inteiroDoTexto(pacoteAte);
      if (ate === null || ate < 1 || ate > LIMITE_DE_PESSOAS) {
        novos["preco.pacoteAtePessoas"] = FRASE_PACOTE_ATE;
      } else if (vagasLidas !== null && ate > vagasLidas) {
        novos["preco.pacoteAtePessoas"] = FRASE_PACOTE_PASSA_DAS_VAGAS;
      }
      const aMais = centavosDoTexto(extra);
      if (aMais === null) {
        novos["preco.extraPessoaCentavos"] = FRASE_EXTRA_POR_PESSOA;
      }
      preco = {
        modelo: "pacote",
        pacoteCentavos: centavos ?? 0,
        pacoteAtePessoas: ate ?? 0,
        extraPessoaCentavos: aMais ?? 0,
      };
    }

    const materiaisDaEntrada = materiais.map((linha, indice) => {
      const milesimos = milesimosDoTexto(linha.quantidade);
      if (milesimos === null) {
        novos[`materiais.${indice}.quantidadeMilesimos`] = FRASE_QUANTIDADE_DA_LINHA;
      }
      const usos = linha.duravel ? inteiroDoTexto(linha.usos) : null;
      if (linha.duravel && (usos === null || usos < 2 || usos > 100_000)) {
        novos[`materiais.${indice}.usos`] = FRASE_USOS_DA_LINHA;
      }
      return { itemId: linha.itemId, quantidadeMilesimos: milesimos ?? 0, duravel: linha.duravel, usos };
    });

    const custosDaEntrada = custos.map((custo, indice) => {
      const descricao = custo.descricao.trim();
      if (descricao.length < 1 || descricao.length > 120) {
        novos[`custos.${indice}.descricao`] = FRASE_DESCRICAO_DO_CUSTO;
      }
      const valor = centavosDoTexto(custo.valor);
      if (valor === null || valor < 1) {
        novos[`custos.${indice}.valorCentavos`] = FRASE_VALOR_DO_CUSTO;
      }
      return { descricao, valorCentavos: valor ?? 0, base: custo.base };
    });

    if (observacao.trim().length > 500) {
      novos.observacao = FRASE_OBSERVACAO_LONGA;
    }

    setErros(novos);
    if (Object.keys(novos).length > 0) {
      focarPrimeiroErro();
      return null;
    }
    return {
      ...(ficha ? { id: ficha.id } : {}),
      nome: nomeAparado,
      tipo,
      vagas: vagasLidas ?? 0,
      preco: preco as EntradaSalvarFichaEvento["preco"],
      materiais: materiaisDaEntrada,
      custos: custosDaEntrada,
      meioEstimado: meio,
      observacao,
    };
  }

  async function salvar() {
    if (emVoo.current) {
      return;
    }
    setErroGeral(null);
    const entrada = montarEntrada();
    if (!entrada) {
      return;
    }
    emVoo.current = true;
    setEnviando(true);
    try {
      const resposta = await salvarFichaEvento(entrada);
      if (!resposta.ok) {
        if (resposta.campos && Object.keys(resposta.campos).length > 0) {
          setErros(resposta.campos);
          focarPrimeiroErro();
        }
        setErroGeral(resposta.erro);
        return;
      }
      if (ficha) {
        toast.success(TOAST_FICHA_SALVA);
        router.refresh();
      } else {
        toast.success(TOAST_FICHA_CRIADA);
        router.replace(rotaDeGestao(`/agenda/fichas/${resposta.dados.id}`));
      }
    } catch {
      setErroGeral(FRASE_FALHA_AO_SALVAR_FICHA);
    } finally {
      emVoo.current = false;
      setEnviando(false);
    }
  }

  async function mexerNoArquivo(arquivar: boolean) {
    if (!ficha || mexendoNoArquivo) {
      return;
    }
    setMexendoNoArquivo(true);
    setErroGeral(null);
    try {
      const resposta = arquivar
        ? await arquivarFichaEvento({ id: ficha.id })
        : await desarquivarFichaEvento({ id: ficha.id });
      if (!resposta.ok) {
        setErroGeral(resposta.erro);
        return;
      }
      toast.success(arquivar ? TOAST_FICHA_ARQUIVADA : TOAST_FICHA_DESARQUIVADA);
      router.refresh();
    } catch {
      setErroGeral(arquivar ? FRASE_FALHA_AO_ARQUIVAR : FRASE_FALHA_AO_DESARQUIVAR);
    } finally {
      setMexendoNoArquivo(false);
    }
  }

  function erroDe(chave: string) {
    const mensagem = erros[chave];
    return mensagem ? (
      <p id={`${idDoCampo(chave)}-erro`} role="alert" data-testid="ficha-erro" data-campo={chave} className={CLASSE_ERRO}>
        {mensagem}
      </p>
    ) : null;
  }

  // As props de um campo de texto ligado à chave de erro.
  function ligado(chave: string, dica?: string) {
    const descritores = [dica, erros[chave] ? `${idDoCampo(chave)}-erro` : null].filter(Boolean).join(" ");
    return {
      id: idDoCampo(chave),
      "aria-invalid": chave in erros,
      "aria-describedby": descritores || undefined,
    };
  }

  const travado = enviando;
  const arquivadaEm = ficha?.arquivadaEm ? formatarDiaMes(hojeEmBrasilia(new Date(ficha.arquivadaEm))) : null;
  const opcoesDeMeio = MEIOS_ESTIMADOS.map((valor) => ({
    valor,
    rotulo: valor === "cartao" ? rotuloTaxaDoCartao(taxaCartaoPontosBase) : ROTULO_MEIO_ESTIMADO[valor],
  }));

  return (
    <div className="grid max-w-6xl grid-cols-1 items-start gap-6 px-6 py-6 md:px-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form
        id="ficha-formulario"
        ref={formulario}
        noValidate
        data-testid="editor-ficha"
        onSubmit={(evento) => {
          evento.preventDefault();
          if (evento.target !== evento.currentTarget) {
            return;
          }
          void salvar();
        }}
        className="flex min-w-0 flex-col gap-6"
      >
        {arquivadaEm ? (
          <p
            data-testid="ficha-arquivada"
            role="status"
            className="bg-atencao-fundo text-tinta text-corpo flex items-start gap-2 rounded-md px-4 py-3"
          >
            <Archive aria-hidden="true" className="text-atencao mt-0.5 size-5 shrink-0" />
            {textoArquivadaEm(arquivadaEm)}
          </p>
        ) : null}

        <div className="flex flex-col gap-2">
          <label htmlFor={idDoCampo("nome")} className={CLASSE_ROTULO}>
            {ROTULO_NOME_DA_FICHA}
          </label>
          <Input
            {...ligado("nome")}
            data-testid="ficha-nome"
            autoComplete="off"
            maxLength={120}
            placeholder={PLACEHOLDER_NOME_DA_FICHA}
            disabled={travado}
            value={nome}
            onChange={(evento) => {
              setNome(evento.target.value);
              limparErro("nome");
            }}
            className={CLASSE_CAMPO}
          />
          {erroDe("nome")}
        </div>

        <div className="flex flex-col gap-2">
          <p className={CLASSE_ROTULO}>{ROTULO_TIPO_DA_FICHA}</p>
          <GrupoDeEscolha
            rotulo={ARIA_TIPO_DA_FICHA}
            opcoes={TIPOS_DE_FICHA_EVENTO.map((valor) => ({ valor, rotulo: ROTULO_TIPO_DE_FICHA[valor] }))}
            valor={tipo}
            aoEscolher={setTipo}
            prefixoTestId="ficha-tipo"
            colunas="grid-cols-2"
            desabilitado={travado}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={idDoCampo("vagas")} className={CLASSE_ROTULO}>
            {ROTULO_VAGAS_DA_FICHA}
          </label>
          <Input
            {...ligado("vagas", "ficha-vagas-dica")}
            data-testid="ficha-vagas"
            inputMode="numeric"
            autoComplete="off"
            disabled={travado}
            value={vagas}
            onChange={(evento) => {
              setVagas(evento.target.value);
              limparErro("vagas");
            }}
            className={`${CLASSE_CAMPO} w-28 tabular-nums`}
          />
          <p id="ficha-vagas-dica" className={CLASSE_DICA}>
            {DICA_VAGAS_DA_FICHA}
          </p>
          {erroDe("vagas")}
        </div>

        <Secao titulo={ROTULO_COMO_COBRA} testId="ficha-como-cobra">
          <GrupoDeEscolha
            rotulo={ARIA_COMO_COBRA}
            opcoes={MODELOS_DE_PRECO.map((valor) => ({ valor, rotulo: ROTULO_MODELO_DE_PRECO[valor] }))}
            valor={modelo}
            aoEscolher={(novo) => {
              setModelo(novo);
              setErros((anteriores) =>
                Object.fromEntries(Object.entries(anteriores).filter(([chave]) => !chave.startsWith("preco."))),
              );
            }}
            prefixoTestId="ficha-modelo"
            colunas="grid-cols-2"
            desabilitado={travado}
          />
          {modelo === "por_pessoa" ? (
            <div className="flex flex-wrap gap-4">
              <div className="flex flex-col gap-2">
                <label htmlFor={idDoCampo("preco.precoPessoaCentavos")} className={CLASSE_ROTULO}>
                  {ROTULO_PRECO_POR_PESSOA}
                </label>
                <Input
                  {...ligado("preco.precoPessoaCentavos")}
                  data-testid="ficha-preco-pessoa"
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={travado}
                  value={precoPessoa}
                  onChange={(evento) => {
                    setPrecoPessoa(evento.target.value);
                    limparErro("preco.precoPessoaCentavos");
                  }}
                  className={`${CLASSE_CAMPO} w-36 tabular-nums`}
                />
                {erroDe("preco.precoPessoaCentavos")}
              </div>
              <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-2">
                <label htmlFor={idDoCampo("preco.minimoPessoas")} className={CLASSE_ROTULO}>
                  {ROTULO_MINIMO_DE_PESSOAS}
                </label>
                <Input
                  {...ligado("preco.minimoPessoas", "ficha-minimo-dica")}
                  data-testid="ficha-minimo"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={travado}
                  value={minimo}
                  onChange={(evento) => {
                    setMinimo(evento.target.value);
                    limparErro("preco.minimoPessoas");
                  }}
                  className={`${CLASSE_CAMPO} w-28 tabular-nums`}
                />
                <p id="ficha-minimo-dica" className={CLASSE_DICA}>
                  {DICA_MINIMO_DE_PESSOAS}
                </p>
                {erroDe("preco.minimoPessoas")}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-4">
              <div className="flex flex-col gap-2">
                <label htmlFor={idDoCampo("preco.pacoteCentavos")} className={CLASSE_ROTULO}>
                  {ROTULO_PACOTE}
                </label>
                <Input
                  {...ligado("preco.pacoteCentavos")}
                  data-testid="ficha-pacote"
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={travado}
                  value={pacote}
                  onChange={(evento) => {
                    setPacote(evento.target.value);
                    limparErro("preco.pacoteCentavos");
                  }}
                  className={`${CLASSE_CAMPO} w-36 tabular-nums`}
                />
                {erroDe("preco.pacoteCentavos")}
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor={idDoCampo("preco.pacoteAtePessoas")} className={CLASSE_ROTULO}>
                  {ROTULO_PACOTE_ATE}
                </label>
                <Input
                  {...ligado("preco.pacoteAtePessoas")}
                  data-testid="ficha-pacote-ate"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={travado}
                  value={pacoteAte}
                  onChange={(evento) => {
                    setPacoteAte(evento.target.value);
                    limparErro("preco.pacoteAtePessoas");
                  }}
                  className={`${CLASSE_CAMPO} w-28 tabular-nums`}
                />
                {erroDe("preco.pacoteAtePessoas")}
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor={idDoCampo("preco.extraPessoaCentavos")} className={CLASSE_ROTULO}>
                  {ROTULO_EXTRA_POR_PESSOA}
                </label>
                <Input
                  {...ligado("preco.extraPessoaCentavos")}
                  data-testid="ficha-extra"
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={travado}
                  value={extra}
                  onChange={(evento) => {
                    setExtra(evento.target.value);
                    limparErro("preco.extraPessoaCentavos");
                  }}
                  className={`${CLASSE_CAMPO} w-36 tabular-nums`}
                />
                {erroDe("preco.extraPessoaCentavos")}
              </div>
            </div>
          )}
        </Secao>

        <Secao titulo={TITULO_MATERIAL_DA_FICHA} dica={DICA_MATERIAL_DA_FICHA} testId="ficha-materiais">
          {materiais.length === 0 ? <p className={CLASSE_DICA}>{TEXTO_SEM_MATERIAL_NA_FICHA}</p> : null}
          <ul className="flex flex-col gap-3">
            {materiais.map((linha, indice) => {
              const unidade = ROTULO_UNIDADE[linha.unidade];
              const conta = linhasParaConta[indice];
              const custo = conta ? custoDaLinhaPorPessoa(conta) : null;
              const naLista = lista.estado === "pronta" ? estados.has(linha.itemId) : true;
              const chaveQuantidade = `materiais.${indice}.quantidadeMilesimos`;
              const chaveUsos = `materiais.${indice}.usos`;
              return (
                <li
                  key={linha.chave}
                  data-testid="ficha-material"
                  data-item-id={linha.itemId}
                  className="bg-superficie-2 flex flex-col gap-3 rounded-lg p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="text-corpo text-tinta font-semibold [overflow-wrap:anywhere]">{linha.nome}</span>
                      <span className="text-apoio text-tinta-media">
                        {[linha.codigo, unidade].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="ficha-material-remover"
                      aria-label={ariaRemoverMaterial(linha.nome)}
                      disabled={travado}
                      onClick={() => {
                        setMateriais((anteriores) => anteriores.filter((_, i) => i !== indice));
                        semErrosDeLinhas("materiais");
                      }}
                      className="text-tinta-media hover:bg-superficie hover:text-erro focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
                    >
                      <Trash2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-end gap-4">
                    <div className="flex flex-col gap-2">
                      <label htmlFor={idDoCampo(chaveQuantidade)} className={CLASSE_ROTULO}>
                        {ROTULO_QUANTIDADE_POR_PESSOA} ({unidade})
                      </label>
                      <Input
                        {...ligado(chaveQuantidade)}
                        data-testid="ficha-material-quantidade"
                        inputMode="decimal"
                        autoComplete="off"
                        disabled={travado}
                        value={linha.quantidade}
                        onChange={(evento) => {
                          mudarMaterial(indice, { quantidade: evento.target.value });
                          limparErro(chaveQuantidade);
                        }}
                        className={`${CLASSE_CAMPO} w-28 tabular-nums`}
                      />
                    </div>
                    <label className="text-corpo text-tinta flex min-h-[52px] cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        data-testid="ficha-material-duravel"
                        checked={linha.duravel}
                        disabled={travado}
                        onChange={(evento) => {
                          mudarMaterial(indice, { duravel: evento.target.checked });
                          limparErro(chaveUsos);
                        }}
                        className="accent-acento size-5"
                      />
                      {ROTULO_DURAVEL}
                    </label>
                    {linha.duravel ? (
                      <div className="flex flex-col gap-2">
                        <label htmlFor={idDoCampo(chaveUsos)} className={CLASSE_ROTULO}>
                          {ROTULO_NUMERO_DE_USOS}
                        </label>
                        <Input
                          {...ligado(chaveUsos)}
                          data-testid="ficha-material-usos"
                          inputMode="numeric"
                          autoComplete="off"
                          disabled={travado}
                          value={linha.usos}
                          onChange={(evento) => {
                            mudarMaterial(indice, { usos: evento.target.value });
                            limparErro(chaveUsos);
                          }}
                          className={`${CLASSE_CAMPO} w-28 tabular-nums`}
                        />
                      </div>
                    ) : null}
                    <div className="text-corpo text-tinta flex min-h-[52px] items-center tabular-nums" data-testid="ficha-material-custo">
                      {lista.estado === "carregando" ? (
                        <Skeleton className="h-5 w-28" />
                      ) : custo && !custo.semCusto ? (
                        textoCustoDaLinha(formatarReais(custo.centavos))
                      ) : null}
                    </div>
                  </div>
                  {erroDe(chaveQuantidade)}
                  {erroDe(chaveUsos)}
                  {erroDe(`materiais.${indice}.itemId`)}
                  {lista.estado === "pronta" && !naLista ? (
                    <p data-testid="ficha-material-fora" className="text-apoio text-erro flex items-start gap-1">
                      <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {FRASE_ITEM_FORA_DA_LISTA}
                    </p>
                  ) : lista.estado === "pronta" && custo?.semCusto ? (
                    <p data-testid="ficha-material-sem-custo" className="text-apoio text-tinta-media flex items-start gap-1">
                      <AlertTriangle aria-hidden="true" className="text-atencao mt-0.5 size-4 shrink-0" />
                      {FRASE_ITEM_SEM_CUSTO}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            data-testid="ficha-mais-material"
            disabled={travado}
            onClick={() => setSeletorAberto(true)}
            className="text-corpo h-auto min-h-[52px] self-start px-4 font-semibold whitespace-normal"
          >
            <Plus aria-hidden="true" className="size-5" />
            {ROTULO_MAIS_MATERIAL_DA_FICHA}
          </Button>
        </Secao>

        <Secao titulo={TITULO_OUTROS_CUSTOS} dica={DICA_OUTROS_CUSTOS} testId="ficha-custos">
          {custos.length === 0 ? <p className={CLASSE_DICA}>{TEXTO_SEM_OUTRO_CUSTO}</p> : null}
          <ul className="flex flex-col gap-3">
            {custos.map((custo, indice) => {
              const chaveDescricao = `custos.${indice}.descricao`;
              const chaveValor = `custos.${indice}.valorCentavos`;
              return (
                <li key={custo.chave} data-testid="ficha-custo" className="bg-superficie-2 flex flex-col gap-3 rounded-lg p-3">
                  <div className="flex flex-wrap items-end gap-4">
                    <div className="flex min-w-0 flex-[1_1_12rem] flex-col gap-2">
                      <label htmlFor={idDoCampo(chaveDescricao)} className={CLASSE_ROTULO}>
                        {ROTULO_DESCRICAO_DO_CUSTO}
                      </label>
                      <Input
                        {...ligado(chaveDescricao)}
                        data-testid="ficha-custo-descricao"
                        autoComplete="off"
                        maxLength={120}
                        disabled={travado}
                        value={custo.descricao}
                        onChange={(evento) => {
                          mudarCusto(indice, { descricao: evento.target.value });
                          limparErro(chaveDescricao);
                        }}
                        className={CLASSE_CAMPO}
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label htmlFor={idDoCampo(chaveValor)} className={CLASSE_ROTULO}>
                        {ROTULO_VALOR_DO_CUSTO}
                      </label>
                      <Input
                        {...ligado(chaveValor)}
                        data-testid="ficha-custo-valor"
                        inputMode="decimal"
                        autoComplete="off"
                        disabled={travado}
                        value={custo.valor}
                        onChange={(evento) => {
                          mudarCusto(indice, { valor: evento.target.value });
                          limparErro(chaveValor);
                        }}
                        className={`${CLASSE_CAMPO} w-32 tabular-nums`}
                      />
                    </div>
                    <button
                      type="button"
                      data-testid="ficha-custo-remover"
                      aria-label={ariaRemoverCusto(custo.descricao)}
                      disabled={travado}
                      onClick={() => {
                        setCustos((anteriores) => anteriores.filter((_, i) => i !== indice));
                        semErrosDeLinhas("custos");
                      }}
                      className="text-tinta-media hover:bg-superficie hover:text-erro focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center self-end rounded-md focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
                    >
                      <Trash2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                  <GrupoDeEscolha
                    rotulo={ariaBaseDoCusto(indice)}
                    opcoes={BASES_DE_CUSTO.map((valor) => ({ valor, rotulo: ROTULO_BASE_DO_CUSTO[valor] }))}
                    valor={custo.base}
                    aoEscolher={(base) => mudarCusto(indice, { base })}
                    prefixoTestId="ficha-custo-base"
                    colunas="grid-cols-2"
                    desabilitado={travado}
                  />
                  {erroDe(chaveDescricao)}
                  {erroDe(chaveValor)}
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            data-testid="ficha-mais-custo"
            disabled={travado}
            onClick={() => {
              const indice = custos.length;
              const chave = novaChave();
              setCustos((anteriores) => [...anteriores, { chave, descricao: "", valor: "", base: "evento" }]);
              focarDepoisDoCommit.current = idDoCampo(`custos.${indice}.descricao`);
            }}
            className="text-corpo h-auto min-h-[52px] self-start px-4 font-semibold whitespace-normal"
          >
            <Plus aria-hidden="true" className="size-5" />
            {ROTULO_MAIS_OUTRO_CUSTO}
          </Button>
        </Secao>

        <Secao titulo={TITULO_TAXA_ESTIMADA} dica={DICA_TAXA_ESTIMADA} testId="ficha-taxa">
          <GrupoDeEscolha
            rotulo={ARIA_TAXA_ESTIMADA}
            opcoes={opcoesDeMeio}
            valor={meio}
            aoEscolher={setMeio}
            prefixoTestId="ficha-meio"
            colunas="grid-cols-3"
            desabilitado={travado}
          />
          {meio === "cartao" && taxaCartaoPontosBase === 0 ? (
            <p data-testid="ficha-taxa-zero" className="text-apoio text-tinta-media flex items-start gap-1">
              <AlertTriangle aria-hidden="true" className="text-atencao mt-0.5 size-4 shrink-0" />
              {FRASE_TAXA_ZERO}
            </p>
          ) : null}
        </Secao>

        <div className="border-borda flex flex-col gap-2 border-t pt-4">
          <label htmlFor={idDoCampo("observacao")} className={CLASSE_ROTULO}>
            {ROTULO_OBSERVACAO_DA_FICHA}
          </label>
          <Textarea
            {...ligado("observacao")}
            data-testid="ficha-observacao"
            maxLength={500}
            rows={3}
            disabled={travado}
            value={observacao}
            onChange={(evento) => {
              setObservacao(evento.target.value);
              limparErro("observacao");
            }}
            className="text-corpo md:text-corpo bg-superficie min-h-[88px]"
          />
          {erroDe("observacao")}
        </div>
      </form>

      <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6">
        <ResultadoFichaEvento
          resumo={resumo}
          vagas={vagasValidas}
          estado={estadoDoCusto}
          rodape={
            <div className="flex flex-col gap-2">
              {erroGeral ? (
                <p data-testid="ficha-erro-geral" role="alert" className={CLASSE_ERRO}>
                  {erroGeral}
                </p>
              ) : null}
              <Button
                type="submit"
                form="ficha-formulario"
                data-testid="salvar-ficha"
                disabled={enviando}
                aria-busy={enviando ? "true" : undefined}
                className="text-corpo h-auto min-h-[52px] w-full px-4 font-semibold"
              >
                {enviando ? ROTULO_SALVANDO_FICHA : ROTULO_SALVAR_FICHA}
              </Button>
            </div>
          }
        />
        {ficha ? (
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              data-testid={ficha.arquivadaEm ? "desarquivar-ficha" : "arquivar-ficha"}
              disabled={mexendoNoArquivo || enviando}
              aria-busy={mexendoNoArquivo ? "true" : undefined}
              onClick={() => void mexerNoArquivo(!ficha.arquivadaEm)}
              className="text-corpo h-auto min-h-[44px] px-4 font-semibold whitespace-normal"
            >
              {ficha.arquivadaEm ? (
                <ArchiveRestore aria-hidden="true" className="size-5" />
              ) : (
                <Archive aria-hidden="true" className="size-5" />
              )}
              {ficha.arquivadaEm ? ROTULO_DESARQUIVAR_FICHA : ROTULO_ARQUIVAR_FICHA}
            </Button>
            <ConfirmarApagarFicha
              fichaId={ficha.id}
              nome={ficha.nome}
              materiais={ficha.materiais.length}
              custos={ficha.custos.length}
            />
          </div>
        ) : null}
      </aside>

      {seletorAberto ? (
        <SeletorMaterial
          lista={lista}
          area={area}
          aoMudarArea={setArea}
          aoEscolher={escolherMaterial}
          aoFechar={() => setSeletorAberto(false)}
        />
      ) : null}
    </div>
  );
}
