"use client";

import { useId, useState } from "react";

import type { EsmalteDaAba } from "@/lib/estoque/consultas-esmaltes";
import { diasQueRestam, situacaoDoEsmalte, textoDosDias } from "@/lib/estoque/esmaltes";
import {
  META_SEM_MINIMO,
  ROTULO_ABRINDO_EDICAO,
  ROTULO_ADICIONAR_FOTO,
  ROTULO_CUSTO_MEDIO,
  ROTULO_DA_PARA,
  ROTULO_EDITAR_MATERIAL_CURTO,
  ROTULO_FECHAR,
  ROTULO_GASTOU,
  ROTULO_MINIMO,
  ROTULO_REGISTRAR_MOVIMENTACAO,
  ROTULO_SITUACAO,
  ROTULO_TEM_AGORA,
  ROTULO_TIRAR_FOTO,
  ROTULO_TROCAR_FOTO,
  ROTULO_ULTIMA_ENTRADA,
  rotuloAmpliarFotoDe,
  SEM_CODIGO,
  TEXTO_ENVIANDO_FOTO,
  TEXTO_NENHUMA_ENTRADA,
  TITULO_NO_ESTOQUE,
  TITULO_USO,
} from "@/lib/estoque/textos";
import { formatarInstanteCurto } from "@/lib/financeiro/formato";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

import { LinhaDeNumero, numerosDoEsmalte } from "./cartao-esmalte";
import { textoDoCustoMedio } from "./cartao-saldo";
import { ConfirmarTirarFoto } from "./confirmar-tirar-foto";
import { FotoAmpliada } from "./foto-ampliada";
import { CirculoSemFoto, ImagemDoEsmalte } from "./foto-do-esmalte";
import { useEstoque } from "./provedor-estoque";
import { SeloDoEsmalte } from "./selo-do-esmalte";
import { useEnvioDaFoto } from "./usar-envio-da-foto";

// O detalhe de um esmalte (quick 261221-mri; briefing §3, D-14, D-17, D-18): a foto grande, que amplia; adicionar,
// trocar e tirar; No estoque; Uso; e o caminho para registrar e editar — as folhas de hoje, abertas pelo provedor.
// Esta fecha antes de a outra abrir: uma folha por vez.
export function FolhaEsmalte({ esmalte, aoFechar }: { esmalte: EsmalteDaAba; aoFechar: () => void }) {
  const idArquivo = useId();
  const { lista, abrirFolha, abrirSeletor, abrirEdicaoDoMaterial } = useEstoque();
  const { enviando, enviar } = useEnvioDaFoto({ itemId: esmalte.id, temFoto: esmalte.fotoId !== null });
  const [ampliada, setAmpliada] = useState(false);
  const [tirando, setTirando] = useState(false);
  const [lendoEdicao, setLendoEdicao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const numeros = numerosDoEsmalte(esmalte);
  const dias = diasQueRestam(esmalte.saldoMilesimos, esmalte.gastouMilesimos);

  function registrar() {
    aoFechar();
    // Sem a lista do provedor não há folha a abrir: o seletor mostra o erro dela, com "Tentar de novo".
    if (lista.estado === "erro") abrirSeletor("saida");
    else abrirFolha({ itemId: esmalte.id, tipo: "saida" });
  }

  async function editar() {
    if (lendoEdicao) return;
    setLendoEdicao(true);
    setErro(null);
    const falha = await abrirEdicaoDoMaterial(esmalte.id, aoFechar);
    if (falha !== null) {
      setErro(falha);
      setLendoEdicao(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto && !lendoEdicao) aoFechar();
      }}
    >
      <Folha
        data-testid="folha-esmalte"
        data-item-id={esmalte.id}
        onOpenAutoFocus={(evento) => evento.preventDefault()}
      >
        <FolhaCabecalho
          titulo={esmalte.nome}
          classeTitulo="[overflow-wrap:anywhere]"
          descricao={esmalte.codigo ?? SEM_CODIGO}
          descricaoVisivel
          aoFechar={aoFechar}
          fecharDesabilitado={lendoEdicao}
        />

        <FolhaCorpo className="md:grid md:grid-cols-[200px_minmax(0,1fr)] md:items-start">
          <div className="flex flex-col items-center gap-3">
            {esmalte.fotoId ? (
              <button
                type="button"
                onClick={() => setAmpliada(true)}
                aria-label={rotuloAmpliarFotoDe(esmalte.nome)}
                data-testid="folha-esmalte-foto"
                className="border-borda bg-superficie-2 focus-visible:ring-ring relative block aspect-square w-full max-w-60 shrink-0 overflow-hidden rounded-full border focus-visible:ring-2 focus-visible:outline-none"
              >
                <ImagemDoEsmalte key={esmalte.fotoId} fotoId={esmalte.fotoId} />
              </button>
            ) : (
              <CirculoSemFoto
                nome={esmalte.nome}
                enviando={enviando}
                aoEscolher={(arquivo) => void enviar(arquivo)}
                className="w-full max-w-60 shrink-0"
              />
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <label
                htmlFor={idArquivo}
                className={cn(
                  "border-borda-forte text-apoio text-tinta focus-within:ring-ring inline-flex min-h-[44px] cursor-pointer items-center rounded-md border px-3 font-semibold focus-within:ring-2",
                  enviando && "pointer-events-none opacity-50",
                )}
              >
                {enviando ? TEXTO_ENVIANDO_FOTO : esmalte.fotoId ? ROTULO_TROCAR_FOTO : ROTULO_ADICIONAR_FOTO}
                <input
                  id={idArquivo}
                  type="file"
                  accept="image/*"
                  data-testid="folha-esmalte-foto-entrada"
                  disabled={enviando}
                  onChange={(evento) => {
                    const arquivo = evento.target.files?.[0];
                    void enviar(arquivo);
                    evento.target.value = "";
                  }}
                  className="sr-only"
                />
              </label>
              {esmalte.fotoId ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={enviando}
                  onClick={() => setTirando(true)}
                  data-testid="folha-esmalte-tirar-foto"
                  className="text-apoio min-h-[44px] px-3 font-semibold"
                >
                  {ROTULO_TIRAR_FOTO}
                </Button>
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <section className="flex flex-col gap-1.5">
              <h3 className="text-corpo text-tinta-media font-semibold">{TITULO_NO_ESTOQUE}</h3>
              <dl className="flex flex-col gap-1.5">
                <LinhaDeNumero rotulo={ROTULO_TEM_AGORA} dataTestId="folha-esmalte-tem">
                  {numeros.tem}
                </LinhaDeNumero>
                <LinhaDeNumero rotulo={ROTULO_MINIMO} dataTestId="folha-esmalte-minimo">
                  {numeros.minimo ?? META_SEM_MINIMO}
                </LinhaDeNumero>
                <LinhaDeNumero rotulo={ROTULO_SITUACAO}>
                  <SeloDoEsmalte situacao={situacaoDoEsmalte(esmalte)} />
                </LinhaDeNumero>
                <LinhaDeNumero rotulo={ROTULO_CUSTO_MEDIO} dataTestId="folha-esmalte-custo">
                  {textoDoCustoMedio(esmalte)}
                </LinhaDeNumero>
              </dl>
            </section>
            <section className="border-borda flex flex-col gap-1.5 border-t pt-3">
              <h3 className="text-corpo text-tinta-media font-semibold">{TITULO_USO}</h3>
              <dl className="flex flex-col gap-1.5">
                <LinhaDeNumero rotulo={ROTULO_GASTOU} dataTestId="folha-esmalte-gastou">
                  {numeros.gastou}
                </LinhaDeNumero>
                {dias === null ? null : (
                  <LinhaDeNumero rotulo={ROTULO_DA_PARA} dataTestId="folha-esmalte-dias">
                    {textoDosDias(dias)}
                  </LinhaDeNumero>
                )}
                <LinhaDeNumero rotulo={ROTULO_ULTIMA_ENTRADA} dataTestId="folha-esmalte-ultima-entrada">
                  {esmalte.ultimaEntradaEm
                    ? formatarInstanteCurto(esmalte.ultimaEntradaEm)
                    : TEXTO_NENHUMA_ENTRADA}
                </LinhaDeNumero>
              </dl>
            </section>
          </div>
        </FolhaCorpo>

        <FolhaRodape erro={erro} dataTestIdErro="folha-esmalte-erro">
          <Button
            type="button"
            disabled={lendoEdicao}
            onClick={registrar}
            data-testid="folha-esmalte-registrar"
            className="text-corpo min-h-[44px] px-4 font-semibold"
          >
            {ROTULO_REGISTRAR_MOVIMENTACAO}
          </Button>
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={lendoEdicao}
              onClick={() => void editar()}
              data-testid="folha-esmalte-editar"
              className="text-corpo min-h-[44px] px-4 font-semibold"
            >
              {lendoEdicao ? ROTULO_ABRINDO_EDICAO : ROTULO_EDITAR_MATERIAL_CURTO}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={lendoEdicao}
              onClick={aoFechar}
              data-testid="folha-esmalte-fechar"
              className="text-corpo min-h-[44px] px-4 font-semibold"
            >
              {ROTULO_FECHAR}
            </Button>
          </div>
        </FolhaRodape>

        {ampliada && esmalte.fotoId ? (
          <FotoAmpliada
            nome={esmalte.nome}
            codigo={esmalte.codigo}
            fotoId={esmalte.fotoId}
            aoFechar={() => setAmpliada(false)}
          />
        ) : null}
        {tirando ? (
          <ConfirmarTirarFoto itemId={esmalte.id} nome={esmalte.nome} aoFechar={() => setTirando(false)} />
        ) : null}
      </Folha>
    </Dialog>
  );
}
