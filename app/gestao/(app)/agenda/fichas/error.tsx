"use client";

import { useEffect } from "react";

import { FRASE_ERRO_CARREGAR_FICHA, ROTULO_TENTAR_DE_NOVO, TITULO_ERRO_FICHA } from "@/lib/agenda/textos-fichas";
import { Button } from "@/components/ui/button";
import { EstadoErro } from "@/components/amassa/estado-erro";

// Boundary de erro do editor da ficha de evento (ficha inexistente vai ao `notFound()`, não aqui) — molde de
// `combinacoes/[id]/error.tsx`: nada de `error` chega à tela, só ao console; `retry` busca de novo no servidor.
export default function ErroFichaEvento({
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
      titulo={TITULO_ERRO_FICHA}
      corpo={FRASE_ERRO_CARREGAR_FICHA}
      acao={
        <Button type="button" variant="default" className="min-h-[44px]" onClick={() => retry()}>
          {ROTULO_TENTAR_DE_NOVO}
        </Button>
      }
    />
  );
}
