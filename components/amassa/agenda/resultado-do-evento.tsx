import Link from "next/link";

import type { ChaveDoComparativo, LinhaDoComparativo } from "@/lib/agenda/baixa-do-evento";
import type { BaixaDoEvento } from "@/lib/agenda/consultas";
import {
  FRASE_NADA_SAIU_DO_ESTOQUE,
  FRASE_NENHUMA_CONTA_LANCADA,
  FRASE_SEM_FICHA_SEM_PREVISTO,
  ROTULO_DIFERENCA,
  ROTULO_MATERIAL,
  ROTULO_OUTROS,
  ROTULO_PESSOAS,
  ROTULO_PREVISTO,
  ROTULO_REALIZADO,
  ROTULO_RECEITA,
  ROTULO_SOBRA,
  ROTULO_SOBRA_POR_PESSOA,
  ROTULO_TAXA_DO_CARTAO,
  rotuloAbrirConta,
  textoAindaEmAReceber,
  textoContaDoEvento,
  textoParteDosDuraveis,
  TITULO_CONTAS_LANCADAS,
  TITULO_PREVISTO_X_REALIZADO,
  TITULO_SAIU_DO_ESTOQUE,
} from "@/lib/agenda/textos-fichas";
import { ROTULO_UNIDADE, type Unidade } from "@/lib/cadastros/catalogo";
import { formatarReais } from "@/lib/financeiro/formato";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";

type BaixaFeita = Extract<BaixaDoEvento, { estado: "feita" }>;

const ROTULO_DA_LINHA: Record<ChaveDoComparativo, string> = {
  pessoas: ROTULO_PESSOAS,
  receita: ROTULO_RECEITA,
  material: ROTULO_MATERIAL,
  outros: ROTULO_OUTROS,
  taxa: ROTULO_TAXA_DO_CARTAO,
  sobra: ROTULO_SOBRA,
  sobraPorPessoa: ROTULO_SOBRA_POR_PESSOA,
};

function valor(chave: ChaveDoComparativo, numero: number | null): string {
  if (numero === null) {
    return "—";
  }
  return chave === "pessoas" ? String(numero) : formatarReais(numero);
}

// A diferença sempre com sinal ("+", "−") — nunca só pela cor.
function diferenca(chave: ChaveDoComparativo, numero: number | null): string {
  if (numero === null) {
    return "—";
  }
  const sinal = numero > 0 ? "+" : numero < 0 ? "−" : "";
  const absoluto = chave === "pessoas" ? String(Math.abs(numero)) : formatarReais(Math.abs(numero));
  return `${sinal}${absoluto}`;
}

function quantidade(milesimos: number, unidade: string): string {
  const texto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(milesimos / 1000);
  return `${texto} ${ROTULO_UNIDADE[unidade as Unidade] ?? unidade}`;
}

function Linha({ linha, semFicha, destaque }: { linha: LinhaDoComparativo; semFicha: boolean; destaque?: boolean }) {
  // A sobra que ficou ABAIXO do previsto ganha o fundo de atenção (AA), além do sinal "−".
  const alerta = (linha.chave === "sobra" || linha.chave === "sobraPorPessoa") && (linha.diferenca ?? 0) < 0;
  return (
    <tr data-linha={linha.chave} className={cn("border-borda border-b last:border-b-0", destaque && "font-semibold")}>
      <th scope="row" className="text-apoio text-tinta py-2 pr-2 text-left font-semibold">
        {ROTULO_DA_LINHA[linha.chave]}
      </th>
      {semFicha ? null : <td className="text-apoio text-tinta-media py-2 pr-2 text-right tabular-nums">{valor(linha.chave, linha.previsto)}</td>}
      <td className="text-apoio text-tinta py-2 pr-2 text-right tabular-nums">{valor(linha.chave, linha.realizado)}</td>
      {semFicha ? null : (
        <td className="py-2 text-right tabular-nums">
          <span className={cn("text-apoio rounded-sm px-1", alerta ? "bg-atencao-fundo text-atencao font-semibold" : "text-tinta-media")}>
            {diferenca(linha.chave, linha.diferenca)}
          </span>
        </td>
      )}
    </tr>
  );
}

// Previsto × realizado na folha do evento baixado (quick 261211-jgz, D-07, DP-10). A conta é do módulo puro
// (`previstoXRealizado`); aqui só a tabela, o que saiu do Estoque e as contas lançadas, com o link para o Caixa.
export function ResultadoDoEvento({ baixa }: { baixa: BaixaFeita }) {
  const { resultado, semFicha } = baixa;
  return (
    <section data-testid="resultado-do-evento" className="flex flex-col gap-3" aria-labelledby="resultado-do-evento-titulo">
      <h3
        id="resultado-do-evento-titulo"
        className="text-apoio text-tinta-media font-semibold tracking-[0.06em] uppercase"
      >
        {TITULO_PREVISTO_X_REALIZADO}
      </h3>
      {semFicha ? <p className="text-apoio text-tinta-fraca">{FRASE_SEM_FICHA_SEM_PREVISTO}</p> : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[18rem] border-collapse">
          <thead>
            <tr className="border-borda border-b">
              <td />
              {semFicha ? null : (
                <th scope="col" className="text-apoio text-tinta-fraca py-2 pr-2 text-right font-semibold">
                  {ROTULO_PREVISTO}
                </th>
              )}
              <th scope="col" className="text-apoio text-tinta-fraca py-2 pr-2 text-right font-semibold">
                {ROTULO_REALIZADO}
              </th>
              {semFicha ? null : (
                <th scope="col" className="text-apoio text-tinta-fraca py-2 text-right font-semibold">
                  {ROTULO_DIFERENCA}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {resultado.linhas.map((linha) => (
              <Linha key={linha.chave} linha={linha} semFicha={semFicha} destaque={linha.chave === "sobra"} />
            ))}
            <Linha linha={resultado.porPessoa} semFicha={semFicha} />
          </tbody>
        </table>
      </div>
      {resultado.parteDosDuraveisCentavos > 0 ? (
        <p className="text-apoio text-tinta-fraca">{textoParteDosDuraveis(formatarReais(resultado.parteDosDuraveisCentavos))}</p>
      ) : null}
      {resultado.aReceberCentavos > 0 ? (
        <p data-testid="resultado-a-receber" className="text-apoio text-atencao">
          {textoAindaEmAReceber(formatarReais(resultado.aReceberCentavos))}
        </p>
      ) : null}

      <h4 className="text-apoio text-tinta font-semibold">{TITULO_SAIU_DO_ESTOQUE}</h4>
      {baixa.materiais.length === 0 ? (
        <p className="text-apoio text-tinta-fraca">{FRASE_NADA_SAIU_DO_ESTOQUE}</p>
      ) : (
        <ul data-testid="resultado-materiais" className="flex flex-col gap-1">
          {baixa.materiais.map((material, indice) => (
            <li key={`${material.nome}-${indice}`} className="text-apoio text-tinta flex justify-between gap-2">
              <span className="min-w-0 break-words">
                {material.nome} · {quantidade(material.quantidadeMilesimos, material.unidade)}
              </span>
              <span className="shrink-0 tabular-nums">{formatarReais(material.valorCentavos)}</span>
            </li>
          ))}
        </ul>
      )}

      <h4 className="text-apoio text-tinta font-semibold">{TITULO_CONTAS_LANCADAS}</h4>
      {baixa.contas.length === 0 ? (
        <p className="text-apoio text-tinta-fraca">{FRASE_NENHUMA_CONTA_LANCADA}</p>
      ) : (
        <ul data-testid="resultado-contas" className="flex flex-col gap-1">
          {baixa.contas.map((conta) => (
            <li key={conta.documentoId} className="flex flex-col">
              <span className="text-apoio text-tinta break-words">{conta.descricao}</span>
              <Link
                href={rotaDeGestao(`/financeiro?aba=caixa&documentoId=${conta.documentoId}`)}
                aria-label={rotuloAbrirConta(conta.numero)}
                className={cn(
                  "text-apoio inline-flex min-h-[44px] items-center self-start rounded-md font-semibold underline underline-offset-4 focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                  conta.cancelada ? "text-tinta-fraca line-through" : "text-acento",
                )}
              >
                {textoContaDoEvento(
                  conta.numero,
                  formatarReais(conta.valorCentavos),
                  conta.cancelada ? "cancelada" : conta.paga ? "paga" : "a_pagar",
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
