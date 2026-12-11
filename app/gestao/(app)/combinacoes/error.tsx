"use client";

import { useEffect } from "react";

import {
  FRASE_ERRO_CARREGAR_COMBINACOES,
  ROTULO_TENTAR_DE_NOVO,
  TITULO_ERRO,
} from "@/lib/combinacoes/textos";
import { Button } from "@/components/ui/button";
import { EstadoErro } from "@/components/amassa/estado-erro";

// Boundary de erro de `/gestao/combinacoes` — molde de `producao/[id]/error.tsx`: nada de `error` chega à
// tela, só ao console; `retry` busca de novo no servidor.
export default function ErroCombinacoes({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EstadoErro
      titulo={TITULO_ERRO}
      corpo={FRASE_ERRO_CARREGAR_COMBINACOES}
      acao={
        <Button type="button" variant="default" className="min-h-[44px]" onClick={() => retry()}>
          {ROTULO_TENTAR_DE_NOVO}
        </Button>
      }
    />
  );
}
