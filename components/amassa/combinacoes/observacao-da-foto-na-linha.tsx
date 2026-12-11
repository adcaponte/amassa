"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { definirObservacaoDaFoto } from "@/lib/combinacoes/acoes";
import { OBSERVACAO_FOTO_MAXIMO } from "@/lib/combinacoes/esquemas";
import {
  PLACEHOLDER_OBSERVACAO_FOTO,
  ROTULO_ADICIONAR_OBSERVACAO,
  ROTULO_CANCELAR,
  ROTULO_EDITAR_OBSERVACAO,
  ROTULO_SALVANDO,
  ROTULO_SALVAR,
  TOAST_OBSERVACAO_SALVA,
} from "@/lib/combinacoes/textos";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// A observação de UMA foto já enviada, na folha "Fotos" da linha do plano (pedido do Theo, 11/12/2026:
// "o campo da observação não tá subindo junto com a imagem"). A foto sobe no instante em que é
// escolhida, então o texto escrito DEPOIS ficava sem destino. Agora cada foto tem a própria
// observação: mostra o texto, e "Adicionar observação" / "Editar observação" abrem o campo. Grava pela
// mesma ação da ficha (`definirObservacaoDaFoto`).
export function ObservacaoDaFotoNaLinha({
  fotoId,
  observacao,
}: {
  fotoId: string;
  observacao: string | null;
}) {
  const router = useRouter();
  const idCampo = useId();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(observacao ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setOcupado(true);
    setErro(null);
    const resposta = await definirObservacaoDaFoto({ fotoId, observacao: texto });
    setOcupado(false);
    if (!resposta.ok) {
      setErro(resposta.erro);
      return;
    }
    setEditando(false);
    toast.success(TOAST_OBSERVACAO_SALVA);
    router.refresh();
  }

  if (!editando) {
    return (
      <div className="flex flex-col gap-1">
        {observacao ? (
          <p
            data-testid="folha-fotos-foto-observacao"
            className="text-apoio text-tinta whitespace-pre-line [overflow-wrap:anywhere]"
          >
            {observacao}
          </p>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          data-testid="folha-fotos-foto-editar-observacao"
          onClick={() => {
            setTexto(observacao ?? "");
            setEditando(true);
          }}
          className="text-apoio text-acento min-h-[44px] justify-start px-1 font-semibold underline underline-offset-2"
        >
          {observacao ? ROTULO_EDITAR_OBSERVACAO : ROTULO_ADICIONAR_OBSERVACAO}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={idCampo} className="sr-only">
        {ROTULO_EDITAR_OBSERVACAO}
      </label>
      <Textarea
        id={idCampo}
        data-testid="folha-fotos-foto-observacao-campo"
        value={texto}
        maxLength={OBSERVACAO_FOTO_MAXIMO}
        disabled={ocupado}
        placeholder={PLACEHOLDER_OBSERVACAO_FOTO}
        onChange={(evento) => setTexto(evento.target.value)}
        className="min-h-[88px] text-base md:text-base"
        autoFocus
      />
      {erro ? (
        <p role="alert" className="text-apoio text-erro">
          {erro}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          data-testid="folha-fotos-foto-observacao-salvar"
          disabled={ocupado}
          onClick={() => void salvar()}
          className="min-h-[44px]"
        >
          {ocupado ? ROTULO_SALVANDO : ROTULO_SALVAR}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={ocupado}
          onClick={() => {
            setTexto(observacao ?? "");
            setErro(null);
            setEditando(false);
          }}
          className="min-h-[44px]"
        >
          {ROTULO_CANCELAR}
        </Button>
      </div>
    </div>
  );
}
