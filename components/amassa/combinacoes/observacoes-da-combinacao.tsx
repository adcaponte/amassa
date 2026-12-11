"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { salvarObservacoesDaCombinacao } from "@/lib/combinacoes/acoes";
import { OBSERVACOES_GERAIS_MAXIMO } from "@/lib/combinacoes/esquemas";
import {
  DICA_OBSERVACOES_GERAIS,
  PLACEHOLDER_OBSERVACOES_GERAIS,
  ROTULO_SALVANDO,
  ROTULO_SALVAR,
  TITULO_OBSERVACOES_GERAIS,
  TOAST_OBSERVACOES_SALVAS,
} from "@/lib/combinacoes/textos";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// A observação geral da ficha ("com Laguna R40 por cima fica azulado" — o reagente é observação, não
// combinação própria, decisão do Theo). "Salvar" só aparece quando o texto mudou.
export function ObservacoesDaCombinacao({
  combinacaoId,
  observacoes,
}: {
  combinacaoId: string;
  observacoes: string | null;
}) {
  const router = useRouter();
  const idCampo = useId();
  const idDica = useId();
  const [texto, setTexto] = useState(observacoes ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const mudou = texto.trim() !== (observacoes ?? "").trim();

  async function salvar() {
    setSalvando(true);
    setErro(null);
    const resposta = await salvarObservacoesDaCombinacao({ combinacaoId, observacoes: texto });
    setSalvando(false);
    if (!resposta.ok) {
      setErro(resposta.erro);
      return;
    }
    toast.success(TOAST_OBSERVACOES_SALVAS);
    router.refresh();
  }

  return (
    <section
      aria-labelledby={`${idCampo}-titulo`}
      data-testid="ficha-observacoes"
      className="bg-superficie border-borda flex flex-col gap-2 rounded-lg border p-4"
    >
      <h2 id={`${idCampo}-titulo`} className="text-titulo text-tinta">
        <label htmlFor={idCampo}>{TITULO_OBSERVACOES_GERAIS}</label>
      </h2>
      <p id={idDica} className="text-apoio text-tinta-fraca">
        {DICA_OBSERVACOES_GERAIS}
      </p>
      <Textarea
        id={idCampo}
        aria-describedby={idDica}
        data-testid="ficha-observacoes-campo"
        value={texto}
        maxLength={OBSERVACOES_GERAIS_MAXIMO}
        disabled={salvando}
        placeholder={PLACEHOLDER_OBSERVACOES_GERAIS}
        onChange={(evento) => setTexto(evento.target.value)}
        className="min-h-[88px] text-base md:text-base"
      />
      {erro ? (
        <p role="alert" className="text-apoio text-erro">
          {erro}
        </p>
      ) : null}
      {mudou ? (
        <Button
          type="button"
          data-testid="ficha-observacoes-salvar"
          disabled={salvando}
          onClick={() => void salvar()}
          className="min-h-[44px] self-start"
        >
          {salvando ? ROTULO_SALVANDO : ROTULO_SALVAR}
        </Button>
      ) : null}
    </section>
  );
}
