"use client";

import { useRef, useState } from "react";

import { ROTULO_UNIDADE, type Unidade } from "@/lib/cadastros/catalogo";
import { textoDeMilesimos } from "@/lib/estoque/saldo";
import {
  miligramasPorMilesimo,
  type MaterialDaOrdem,
  type MaterialPrevisto,
  type SituacaoDoMaterial,
} from "@/lib/producao/material";
import { textoDePeso } from "@/lib/producao/peso";
import {
  DICA_MATERIAL,
  FRASE_SEM_MATERIAL_PREVISTO,
  ROTULO_BAIXA_DE_OUTRO_MATERIAL,
  ROTULO_BAIXA_PARCIAL,
  ROTULO_BAIXA_TOTAL,
  ROTULO_DESFAZER_UMA_BAIXA,
  TEXTO_OUTRO_MATERIAL,
  TEXTO_PREVISTO_TODO_BAIXADO,
  TEXTO_SEM_PREVISTO_DO_ITEM,
  TITULO_MATERIAL,
  ariaLabelBaixa,
  ariaLabelBaixaDoItem,
  textoBaixadoDoPrevisto,
  textoBaixasEmOutrasUnidades,
  textoFaltamDoPrevisto,
  textoGastouAMais,
  textoPecasSemFichaNoPrevisto,
  textoSoOBaixado,
} from "@/lib/producao/textos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { FolhaBaixa, type PedidoDeBaixa } from "./folha-baixa";
import { FolhaDesfazerBaixa, type BaixaNaTela } from "./folha-desfazer-baixa";

// Uma linha do "Material usado" pronta para a tela (quick 261211-0zn): a genérica "Argila"/"Esmalte"
// (`itemId` nulo), a de um item do plano ("MA · Marfim", "B07 · Verde lago") ou a de um "outro material"
// (`material` nulo — reagente e o que mais saiu por "+ Dar baixa de outro material"). O rótulo vem do
// servidor. Nada de lista de baixas: o total e o "faltam" bastam (Theo, 11/12/2026).
export type LinhaDoMaterialNaTela = {
  chave: string;
  material: MaterialDaOrdem | null;
  itemId: string | null;
  rotulo: string;
  // A unidade do item (só nas linhas de um item): em un/ml/l/m o total sai na unidade dele.
  unidade: Unidade | null;
  previstoMg: number;
  baixadoMg: number;
  baixadoMilesimos: number;
  foraDaConta: number;
  situacao: SituacaoDoMaterial | null;
};

export type BlocoMaterialProps = {
  ordemId: string;
  // Aguardando ou ativa: os botões de baixa aparecem. Concluída e cancelada: só leitura.
  emAberto: boolean;
  previsto: MaterialPrevisto;
  algumaPecaComFicha: boolean;
  linhas: LinhaDoMaterialNaTela[];
  ultimoItem: Record<MaterialDaOrdem, string | null>;
  // As baixas que ainda valem, na ordem do livro — só para "Desfazer uma baixa" (quick 261226-dbx).
  baixas: BaixaNaTela[];
};

const CLASSE_BOTAO = "text-corpo h-auto min-h-[44px] px-4 font-semibold";
// Os dois botões de cada linha (quick 261211-cj7, Theo: "um pouco menores"): rótulo e folga menores, o
// alvo de toque continua com 44px de altura (regra do projeto).
const CLASSE_BOTAO_DA_LINHA = "text-apoio h-auto min-h-[44px] px-3 font-semibold";

function textoDaSituacao(situacao: SituacaoDoMaterial): string {
  if (situacao.tipo === "completo") {
    return TEXTO_PREVISTO_TODO_BAIXADO;
  }
  return situacao.tipo === "passou"
    ? textoGastouAMais(textoDePeso(situacao.diferencaMg))
    : textoFaltamDoPrevisto(textoDePeso(situacao.diferencaMg));
}

// O total baixado de uma linha: em peso ("850 g", "1,25 kg") — ou, na linha de um item contado em un/ml/
// l/m, na unidade dele ("3 un").
function textoDoBaixado(linha: LinhaDoMaterialNaTela): string {
  if (linha.unidade !== null && miligramasPorMilesimo(linha.unidade) === null) {
    return `${textoDeMilesimos(linha.baixadoMilesimos)} ${ROTULO_UNIDADE[linha.unidade]}`;
  }
  return textoDePeso(linha.baixadoMg);
}

function testIdDaLinha(linha: LinhaDoMaterialNaTela): string {
  if (linha.material === null) {
    return "ordem-material-outro";
  }
  return linha.itemId === null ? `ordem-material-${linha.material}` : "ordem-material-item";
}

// O bloco "Material usado" da ordem (UI-SPEC §"Coluna da direita — Bloco Material usado"; por item do
// plano desde a quick 261211-0zn): a dica e uma linha por material — Argila e Esmalte genéricos (o que
// não tem item escolhido no plano; ordem sem plano fica igual a antes), uma por argila e uma por esmalte
// do plano e, no fim, uma por "outro material" baixado. Com previsto: "{X} de {Y}" e a situação; sem
// previsto (peça sem ficha, biscoito comprado): só o real. "Baixa parcial" e "Baixa total" (`outline`
// os dois, UI-D5; total desabilitado quando nada falta) abrem a folha com o item da linha já escolhido;
// "+ Dar baixa de outro material" continua. Concluída e cancelada: só leitura.
export function BlocoMaterial({
  ordemId,
  emAberto,
  previsto,
  algumaPecaComFicha,
  linhas,
  ultimoItem,
  baixas,
}: BlocoMaterialProps) {
  const [folha, setFolha] = useState<{ pedido: PedidoDeBaixa; chave: number } | null>(null);
  const [desfazendo, setDesfazendo] = useState(false);
  const ultimaChave = useRef(0);

  // A nota "baixas em outras unidades" só vale para as genéricas (misturam itens); a linha de um item
  // já mostra o total na unidade dele.
  const foraDaConta = linhas
    .filter((linha) => linha.itemId === null)
    .reduce((total, linha) => total + linha.foraDaConta, 0);

  function abrir(pedido: PedidoDeBaixa) {
    ultimaChave.current += 1;
    setFolha({ pedido, chave: ultimaChave.current });
  }

  function pedidoDaLinha(linha: LinhaDoMaterialNaTela, modo: "total" | "parcial"): PedidoDeBaixa | null {
    if (linha.material === null) {
      return null;
    }
    return {
      modo,
      material: linha.material,
      previstoMg: linha.previstoMg,
      baixadoMg: linha.baixadoMg,
      itemPreEscolhidoId: linha.itemId ?? ultimoItem[linha.material],
      itemDaLinhaId: linha.itemId,
      rotuloDoItem: linha.itemId === null ? null : linha.rotulo,
    };
  }

  return (
    <section
      aria-labelledby="ordem-material-titulo"
      data-testid="ordem-material"
      className="bg-superficie border-borda flex flex-col gap-2 rounded-lg border p-4"
    >
      <h2 id="ordem-material-titulo" className="text-titulo text-tinta">
        {TITULO_MATERIAL}
      </h2>
      <p className="text-apoio text-tinta-fraca">{DICA_MATERIAL}</p>

      {linhas.length > 0 ? (
        <ul className="flex flex-col">
          {linhas.map((linha) => {
            const parcial = pedidoDaLinha(linha, "parcial");
            const total = pedidoDaLinha(linha, "total");
            const ariaParcial =
              linha.material === null
                ? ROTULO_BAIXA_PARCIAL
                : linha.itemId === null
                  ? ariaLabelBaixa(ROTULO_BAIXA_PARCIAL, linha.material)
                  : ariaLabelBaixaDoItem(ROTULO_BAIXA_PARCIAL, linha.rotulo);
            const ariaTotal =
              linha.material === null
                ? ROTULO_BAIXA_TOTAL
                : linha.itemId === null
                  ? ariaLabelBaixa(ROTULO_BAIXA_TOTAL, linha.material)
                  : ariaLabelBaixaDoItem(ROTULO_BAIXA_TOTAL, linha.rotulo);
            const sufixo = linha.itemId === null && linha.material !== null ? `-${linha.material}` : "-item";
            return (
              <li
                key={linha.chave}
                data-testid={testIdDaLinha(linha)}
                data-material={linha.material ?? "outro"}
                data-item-id={linha.itemId ?? undefined}
                data-situacao={linha.situacao?.tipo ?? "sem-previsto"}
                className="border-borda flex flex-col gap-2 border-b py-3 last:border-b-0"
              >
                {/* Quick 261211-cj7 (Theo): nome, situação e conta numa linha só — "LO · Londres — previsto
                    todo baixado … 9 kg de 9 kg". A conta fica sempre à direita, sem quebrar; num celular de
                    320–375px é o nome e a situação que quebram, entre palavras, na coluna da esquerda. */}
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span data-testid="ordem-material-rotulo" className="text-corpo text-tinta font-semibold">
                      {linha.rotulo}
                    </span>
                    <span aria-hidden="true" className="text-apoio text-tinta-fraca">
                      {" — "}
                    </span>
                    <span
                      data-testid="ordem-material-situacao"
                      className={cn(
                        "text-apoio",
                        linha.situacao?.tipo === "passou" ? "text-atencao font-semibold" : "text-tinta-media",
                      )}
                    >
                      {linha.situacao
                        ? textoDaSituacao(linha.situacao)
                        : linha.material === null
                          ? TEXTO_OUTRO_MATERIAL
                          : TEXTO_SEM_PREVISTO_DO_ITEM}
                    </span>
                  </p>
                  <span
                    data-testid="ordem-material-conta"
                    className="text-corpo text-tinta shrink-0 font-semibold whitespace-nowrap tabular-nums"
                  >
                    {linha.situacao
                      ? textoBaixadoDoPrevisto(textoDoBaixado(linha), textoDePeso(linha.previstoMg))
                      : textoSoOBaixado(textoDoBaixado(linha))}
                  </span>
                </div>
                {emAberto && parcial && total ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      data-testid={`ordem-baixa-parcial${sufixo}`}
                      aria-label={ariaParcial}
                      onClick={() => abrir(parcial)}
                      className={CLASSE_BOTAO_DA_LINHA}
                    >
                      {ROTULO_BAIXA_PARCIAL}
                    </Button>
                    {linha.situacao ? (
                      <Button
                        type="button"
                        variant="outline"
                        data-testid={`ordem-baixa-total${sufixo}`}
                        aria-label={ariaTotal}
                        disabled={linha.situacao.tipo !== "faltam"}
                        onClick={() => abrir(total)}
                        className={CLASSE_BOTAO_DA_LINHA}
                      >
                        {ROTULO_BAIXA_TOTAL}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {!algumaPecaComFicha ? (
        <p data-testid="ordem-material-sem-previsto" className="text-apoio text-tinta-media">
          {FRASE_SEM_MATERIAL_PREVISTO}
        </p>
      ) : previsto.pecasSemFicha > 0 ? (
        <p data-testid="ordem-material-sem-ficha" className="text-apoio text-tinta-fraca">
          {textoPecasSemFichaNoPrevisto(previsto.pecasSemFicha)}
        </p>
      ) : null}
      {foraDaConta > 0 ? (
        <p data-testid="ordem-material-outras-unidades" className="text-apoio text-tinta-fraca">
          {textoBaixasEmOutrasUnidades(foraDaConta)}
        </p>
      ) : null}

      {emAberto ? (
        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            data-testid="ordem-baixa-outro"
            onClick={() =>
              abrir({
                modo: "outro",
                material: null,
                previstoMg: 0,
                baixadoMg: 0,
                itemPreEscolhidoId: null,
                itemDaLinhaId: null,
                rotuloDoItem: null,
              })
            }
            className={cn(CLASSE_BOTAO, "whitespace-normal")}
          >
            {ROTULO_BAIXA_DE_OUTRO_MATERIAL}
          </Button>
          {baixas.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              data-testid="ordem-desfazer-baixa"
              onClick={() => setDesfazendo(true)}
              className={cn(CLASSE_BOTAO, "whitespace-normal")}
            >
              {ROTULO_DESFAZER_UMA_BAIXA}
            </Button>
          ) : null}
        </div>
      ) : null}

      {desfazendo ? (
        <FolhaDesfazerBaixa ordemId={ordemId} baixas={baixas} aoFechar={() => setDesfazendo(false)} />
      ) : null}

      {folha ? (
        <FolhaBaixa
          key={folha.chave}
          ordemId={ordemId}
          pedido={folha.pedido}
          aoFechar={() => setFolha(null)}
        />
      ) : null}
    </section>
  );
}
