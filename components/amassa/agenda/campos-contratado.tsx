"use client";

import type { CobrancaDoContratado } from "@/lib/agenda/evento-pela-ficha";
import { ROTULO_COMECA, ROTULO_DATA, ROTULO_TERMINA } from "@/lib/agenda/textos";
import {
  DICA_USAR_UMA_FICHA,
  DICA_VENDA_DO_CONTRATADO,
  FRASE_NENHUMA_FICHA_DE_CONTRATADO,
  PLACEHOLDER_ENDERECO,
  PLACEHOLDER_TEMA,
  PLACEHOLDER_TITULO_DO_CONTRATADO,
  ROTULO_CLIENTE_DO_EVENTO,
  ROTULO_COBRANCA,
  ROTULO_CONVIDADOS,
  ROTULO_DE_UMA_VEZ,
  ROTULO_ENDERECO,
  ROTULO_LOCAL_DO_EVENTO,
  ROTULO_NO_ATELIE,
  ROTULO_NO_LOCAL_DO_CLIENTE,
  ROTULO_NUMERO_DE_VEZES,
  ROTULO_PARCELADO,
  ROTULO_TEMA,
  ROTULO_TITULO_DO_CONTRATADO,
  ROTULO_VALOR_DO_EVENTO,
  textoValorPelaFicha,
  TITULO_PREVIA_DAS_PARCELAS,
} from "@/lib/agenda/textos-fichas";
import { formatarReais } from "@/lib/financeiro/formato";
import { formatarDiaMes } from "@/lib/producao/calendario";
import { cn } from "@/lib/utils";

import { CampoUsarFicha, type CampoFicha } from "./campos-ficha-da-aula";
import { CampoDeTexto, type CampoControlado } from "./campos-turma";
import type { CampoQuem } from "./campos-uso-livre";
import { SeletorPessoa } from "./seletor-pessoa";

export type LocalDoEvento = "atelie" | "cliente";
export type ModoDeCobranca = "uma" | "parcelado";

// Molde de `classeDaPilula` da folha Lançar: marcada em `acento-fundo`, borda e texto `acento`, 600.
function classeDaPilula(marcada: boolean): string {
  return cn(
    "text-apoio focus-visible:ring-ring inline-flex min-h-[44px] items-center gap-1 rounded-full border px-4 py-2 transition-colors focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none",
    marcada
      ? "border-acento bg-acento-fundo text-acento font-semibold"
      : "border-borda bg-superficie text-tinta hover:bg-superficie-2 font-normal",
  );
}

function Pilulas<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
  prefixoDoTestId,
  registrar,
  erro,
  chaveDoErro,
}: {
  rotulo: string;
  opcoes: readonly { valor: T; rotulo: string }[];
  valor: T;
  aoMudar: (valor: T) => void;
  prefixoDoTestId: string;
  registrar?: (elemento: HTMLElement | null) => void;
  erro?: string;
  chaveDoErro: string;
}) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <span id={`${prefixoDoTestId}-rotulo`} className="text-apoio text-tinta font-semibold">
        {rotulo}
      </span>
      <div role="radiogroup" aria-labelledby={`${prefixoDoTestId}-rotulo`} className="flex flex-wrap gap-2">
        {opcoes.map((opcao, indice) => {
          const marcada = opcao.valor === valor;
          return (
            <button
              key={opcao.valor}
              ref={indice === 0 ? registrar : undefined}
              type="button"
              role="radio"
              aria-checked={marcada}
              data-testid={`${prefixoDoTestId}-${opcao.valor}`}
              onClick={() => aoMudar(opcao.valor)}
              className={classeDaPilula(marcada)}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </div>
      {erro === undefined ? null : (
        <p id={`lancar-erro-${chaveDoErro}`} role="alert" data-testid={`lancar-erro-${chaveDoErro}`} className="text-apoio text-erro">
          {erro}
        </p>
      )}
    </div>
  );
}

const LOCAIS: readonly { valor: LocalDoEvento; rotulo: string }[] = [
  { valor: "atelie", rotulo: ROTULO_NO_ATELIE },
  { valor: "cliente", rotulo: ROTULO_NO_LOCAL_DO_CLIENTE },
];

const MODOS: readonly { valor: ModoDeCobranca; rotulo: string }[] = [
  { valor: "uma", rotulo: ROTULO_DE_UMA_VEZ },
  { valor: "parcelado", rotulo: ROTULO_PARCELADO },
];

export type CamposContratadoProps = {
  ficha: Omit<CampoFicha, "fraseNenhuma">;
  cliente: CampoQuem;
  titulo: CampoControlado;
  tema: CampoControlado;
  data: CampoControlado;
  inicio: CampoControlado;
  fim: CampoControlado;
  convidados: CampoControlado;
  local: { valor: LocalDoEvento; aoMudar: (local: LocalDoEvento) => void; erro?: string; registrar: (elemento: HTMLElement | null) => void };
  endereco: CampoControlado;
  valor: CampoControlado;
  // O valor pela ficha para os convidados de agora (`valorSugeridoDoContratado`); `null` sem ficha.
  valorPelaFichaCentavos: number | null;
  // O valor do campo difere do da ficha (editado à mão) — a dica "pela ficha: R$ X" aparece.
  valorDiferenteDaFicha: boolean;
  cobranca: { valor: ModoDeCobranca; aoMudar: (modo: ModoDeCobranca) => void };
  vezes: CampoControlado;
  // A prévia das parcelas, pela MESMA função pura do servidor (`planejarCobrancaDoContratado`); `null` enquanto
  // falta o valor ou a data.
  previa: CobrancaDoContratado | null;
};

// Os campos da pílula "Evento contratado" (quick 261211-guo, D-04..D-06): ficha (opcional), cliente (escolher
// ou cadastrar), título, tema, data e horário, convidados, onde (+ endereço no local do cliente), valor
// (sugerido pela ficha enquanto não editado) e a cobrança — de uma vez (véspera) ou parcelada até a véspera,
// com a prévia das parcelas. O estado é da folha (trocar de pílula não apaga o que foi digitado).
export function CamposContratado({
  ficha,
  cliente,
  titulo,
  tema,
  data,
  inicio,
  fim,
  convidados,
  local,
  endereco,
  valor,
  valorPelaFichaCentavos,
  valorDiferenteDaFicha,
  cobranca,
  vezes,
  previa,
}: CamposContratadoProps) {
  return (
    <div className="flex flex-wrap gap-4" data-testid="campos-contratado">
      <CampoUsarFicha campo={{ ...ficha, fraseNenhuma: FRASE_NENHUMA_FICHA_DE_CONTRATADO }} dica={DICA_USAR_UMA_FICHA} />
      <div
        className="flex w-full min-w-0 flex-col gap-2"
        ref={(caixa) => cliente.registrar(caixa?.querySelector<HTMLInputElement>('input[role="combobox"]') ?? null)}
      >
        <SeletorPessoa
          rotulo={ROTULO_CLIENTE_DO_EVENTO}
          textoInicial={cliente.nomeEscolhido}
          aoEscolher={cliente.aoEscolher}
          aoDigitar={cliente.aoDigitar}
        />
        {cliente.erro === undefined ? null : (
          <p id="lancar-erro-clienteId" role="alert" data-testid="lancar-erro-clienteId" className="text-apoio text-erro">
            {cliente.erro}
          </p>
        )}
      </div>
      <CampoDeTexto
        chave="titulo"
        id="lancar-titulo-contratado"
        testId="lancar-nome"
        rotulo={ROTULO_TITULO_DO_CONTRATADO}
        placeholder={PLACEHOLDER_TITULO_DO_CONTRATADO}
        larguraTotal
        campo={titulo}
      />
      <CampoDeTexto
        chave="tema"
        id="lancar-tema"
        testId="lancar-tema"
        rotulo={ROTULO_TEMA}
        placeholder={PLACEHOLDER_TEMA}
        larguraTotal
        campo={tema}
      />
      <CampoDeTexto chave="data" id="lancar-data" testId="lancar-data" rotulo={ROTULO_DATA} tipo="date" campo={data} />
      <CampoDeTexto chave="inicio" id="lancar-inicio" testId="lancar-inicio" rotulo={ROTULO_COMECA} tipo="time" campo={inicio} />
      <CampoDeTexto chave="fim" id="lancar-fim" testId="lancar-fim" rotulo={ROTULO_TERMINA} tipo="time" campo={fim} />
      <CampoDeTexto
        chave="convidados"
        id="lancar-convidados"
        testId="lancar-convidados"
        rotulo={ROTULO_CONVIDADOS}
        modoDeEntrada="numeric"
        numerico
        campo={convidados}
      />
      <Pilulas
        rotulo={ROTULO_LOCAL_DO_EVENTO}
        opcoes={LOCAIS}
        valor={local.valor}
        aoMudar={local.aoMudar}
        prefixoDoTestId="lancar-local"
        registrar={local.registrar}
        erro={local.erro}
        chaveDoErro="local"
      />
      {local.valor === "cliente" ? (
        <CampoDeTexto
          chave="endereco"
          id="lancar-endereco"
          testId="lancar-endereco"
          rotulo={ROTULO_ENDERECO}
          placeholder={PLACEHOLDER_ENDERECO}
          larguraTotal
          campo={endereco}
        />
      ) : null}
      <CampoDeTexto
        chave="valor"
        id="lancar-valor"
        testId="lancar-valor"
        rotulo={ROTULO_VALOR_DO_EVENTO}
        modoDeEntrada="decimal"
        numerico
        dica={
          valorDiferenteDaFicha && valorPelaFichaCentavos !== null
            ? textoValorPelaFicha(formatarReais(valorPelaFichaCentavos))
            : undefined
        }
        campo={valor}
      />
      <Pilulas
        rotulo={ROTULO_COBRANCA}
        opcoes={MODOS}
        valor={cobranca.valor}
        aoMudar={cobranca.aoMudar}
        prefixoDoTestId="lancar-cobranca"
        chaveDoErro="cobranca"
      />
      {cobranca.valor === "parcelado" ? (
        <CampoDeTexto
          chave="vezes"
          id="lancar-vezes"
          testId="lancar-vezes"
          rotulo={ROTULO_NUMERO_DE_VEZES}
          modoDeEntrada="numeric"
          numerico
          campo={vezes}
        />
      ) : null}
      {cobranca.valor === "uma" && vezes.erro !== undefined ? (
        <p id="lancar-erro-vezes" role="alert" data-testid="lancar-erro-vezes" className="text-apoio text-erro w-full">
          {vezes.erro}
        </p>
      ) : null}
      <div className="flex w-full min-w-0 flex-col gap-2" data-testid="lancar-previa">
        <span className="text-apoio text-tinta-media font-semibold tracking-[0.06em] uppercase">
          {TITULO_PREVIA_DAS_PARCELAS}
        </span>
        <div role="status" aria-live="polite">
          {previa === null ? null : previa.ok ? (
            <ul className="flex flex-col" data-testid="lancar-previa-parcelas">
              {previa.parcelas.map((parcela) => (
                <li
                  key={parcela.numero}
                  data-testid="lancar-previa-parcela"
                  data-vencimento={parcela.vencimento}
                  className="text-apoio text-tinta flex justify-between gap-3 tabular-nums"
                >
                  <span>{`${parcela.numero}ª · vence ${formatarDiaMes(parcela.vencimento)}`}</span>
                  <span className="font-semibold">{formatarReais(parcela.valorCentavos)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p data-testid="lancar-previa-erro" className="text-apoio text-atencao">
              {previa.erro}
            </p>
          )}
        </div>
        <p className="text-apoio text-tinta-fraca">{DICA_VENDA_DO_CONTRATADO}</p>
      </div>
    </div>
  );
}
