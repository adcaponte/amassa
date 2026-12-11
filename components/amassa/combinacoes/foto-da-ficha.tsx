"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Star } from "lucide-react";
import { toast } from "sonner";

import { definirObservacaoDaFoto, usarFotoComoCapa } from "@/lib/combinacoes/acoes";
import type { FotoDaFicha } from "@/lib/combinacoes/consultas";
import { OBSERVACAO_FOTO_MAXIMO } from "@/lib/combinacoes/esquemas";
import {
  PLACEHOLDER_OBSERVACAO_FOTO,
  ROTULO_CANCELAR,
  ROTULO_CAPA,
  ROTULO_EDITAR_OBSERVACAO,
  ROTULO_SALVANDO,
  ROTULO_SALVAR,
  ROTULO_USAR_COMO_CAPA,
  TOAST_CAPA_DEFINIDA,
  TOAST_OBSERVACAO_SALVA,
  textoEnviadaEm,
  textoOrdemDaFoto,
} from "@/lib/combinacoes/textos";
import { hrefDaOrdem, urlDaFotoDeCombinacao } from "@/lib/combinacoes/urls";
import { formatarInstanteCurto } from "@/lib/financeiro/formato";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { ConfirmarRemoverFoto } from "./confirmar-remover-foto";

// Uma foto na galeria da ficha (quick 261211-1tx): a imagem (abre inteira em nova aba), a data, a ordem
// (link), a peça e a observação; "Usar como capa" (ou o selo "Capa"), editar a observação e remover (com
// confirmação). Cada foto é um Client Component com o próprio estado de edição.
export function FotoNaFicha({
  combinacaoId,
  codigo,
  foto,
  ehCapa,
}: {
  combinacaoId: string;
  codigo: string;
  foto: FotoDaFicha;
  ehCapa: boolean;
}) {
  const router = useRouter();
  const idCampo = useId();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(foto.observacao ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const data = formatarInstanteCurto(foto.criadoEm);

  async function salvarObservacao() {
    setOcupado(true);
    setErro(null);
    const resposta = await definirObservacaoDaFoto({ fotoId: foto.id, observacao: texto });
    setOcupado(false);
    if (!resposta.ok) {
      setErro(resposta.erro);
      return;
    }
    setEditando(false);
    toast.success(TOAST_OBSERVACAO_SALVA);
    router.refresh();
  }

  async function usarComoCapa() {
    setOcupado(true);
    const resposta = await usarFotoComoCapa({ combinacaoId, fotoId: foto.id });
    setOcupado(false);
    if (!resposta.ok) {
      toast.error(resposta.erro);
      return;
    }
    toast.success(TOAST_CAPA_DEFINIDA);
    router.refresh();
  }

  return (
    <li
      data-testid="ficha-foto"
      data-foto-id={foto.id}
      className="bg-superficie border-borda flex flex-col gap-2 overflow-hidden rounded-lg border"
    >
      <a
        href={urlDaFotoDeCombinacao(foto.id)}
        target="_blank"
        rel="noopener"
        className="focus-visible:ring-ring relative block focus-visible:ring-2 focus-visible:outline-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={urlDaFotoDeCombinacao(foto.id)}
          alt={foto.observacao ?? `${codigo} — ${foto.descricaoPeca}, ${data}`}
          loading="lazy"
          className="bg-superficie-2 aspect-square w-full object-cover"
        />
        {ehCapa ? (
          <span
            data-testid="ficha-foto-selo-capa"
            className="bg-acento text-apoio absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold text-white"
          >
            <Star aria-hidden="true" className="size-3.5" />
            {ROTULO_CAPA}
          </span>
        ) : null}
      </a>
      <div className="flex flex-col gap-1 px-3">
        <p className="text-apoio text-tinta-fraca">{textoEnviadaEm(data)}</p>
        <Link
          href={hrefDaOrdem(foto.ordem.id)}
          data-testid="ficha-foto-ordem"
          className="text-corpo text-acento font-semibold underline underline-offset-2 [overflow-wrap:anywhere]"
        >
          {textoOrdemDaFoto(foto.ordem.numero, foto.ordem.nome)}
        </Link>
        <p className="text-corpo text-tinta [overflow-wrap:anywhere]">{foto.descricaoPeca}</p>
        {editando ? (
          <div className="flex flex-col gap-2 pt-1">
            <label htmlFor={idCampo} className="sr-only">
              {ROTULO_EDITAR_OBSERVACAO}
            </label>
            <Textarea
              id={idCampo}
              data-testid="ficha-foto-observacao-campo"
              value={texto}
              maxLength={OBSERVACAO_FOTO_MAXIMO}
              disabled={ocupado}
              placeholder={PLACEHOLDER_OBSERVACAO_FOTO}
              onChange={(evento) => setTexto(evento.target.value)}
              className="min-h-[88px] text-base md:text-base"
            />
            {erro ? (
              <p role="alert" className="text-apoio text-erro">
                {erro}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                data-testid="ficha-foto-observacao-salvar"
                disabled={ocupado}
                onClick={() => void salvarObservacao()}
                className="min-h-[44px]"
              >
                {ocupado ? ROTULO_SALVANDO : ROTULO_SALVAR}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={ocupado}
                onClick={() => {
                  setTexto(foto.observacao ?? "");
                  setErro(null);
                  setEditando(false);
                }}
                className="min-h-[44px]"
              >
                {ROTULO_CANCELAR}
              </Button>
            </div>
          </div>
        ) : foto.observacao ? (
          <p data-testid="ficha-foto-observacao" className="text-corpo text-tinta-media whitespace-pre-line [overflow-wrap:anywhere]">
            {foto.observacao}
          </p>
        ) : null}
      </div>
      <div className="border-borda mt-auto flex flex-wrap items-center gap-1 border-t px-1 py-1">
        {!ehCapa ? (
          <Button
            type="button"
            variant="ghost"
            data-testid="ficha-foto-usar-como-capa"
            disabled={ocupado}
            onClick={() => void usarComoCapa()}
            className="min-h-[44px]"
          >
            <Star aria-hidden="true" className="size-4" />
            {ROTULO_USAR_COMO_CAPA}
          </Button>
        ) : null}
        {!editando ? (
          <Button
            type="button"
            variant="ghost"
            data-testid="ficha-foto-editar"
            aria-label={ROTULO_EDITAR_OBSERVACAO}
            disabled={ocupado}
            onClick={() => setEditando(true)}
            className="min-h-[44px] min-w-[44px]"
          >
            <Pencil aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
        <span className="ml-auto">
          <ConfirmarRemoverFoto fotoId={foto.id} />
        </span>
      </div>
    </li>
  );
}
