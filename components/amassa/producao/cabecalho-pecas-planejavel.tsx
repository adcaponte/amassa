"use client";

import { useState, type ReactNode } from "react";
import { ClipboardList } from "lucide-react";

import type { OpcaoDoPlano } from "@/lib/producao/consultas";
import { ROTULO_PLANEJAR, TITULO_PECAS } from "@/lib/producao/textos";
import { Button } from "@/components/ui/button";

import { EditorDoPlano, type PecaParaPlanejar } from "./editor-do-plano";

// O topo do card "Peças" com o botão "Planejar" no canto de cima (quick 261211-0zn; desenho do Theo,
// 11/12/2026) e a troca entre a vista de texto (`children`, desenhada no servidor) e o modo de edição.
// "Planejar" só aparece com a ordem aguardando o sinal ou em andamento (quem decide é a página; o
// servidor confere de novo, sob a trava).
export function CabecalhoPecasPlanejavel({
  ordemId,
  podePlanejar,
  podeDefinirAMais,
  pecas,
  opcoes,
  children,
}: {
  ordemId: string;
  podePlanejar: boolean;
  podeDefinirAMais: boolean;
  pecas: PecaParaPlanejar[];
  opcoes: OpcaoDoPlano[];
  children: ReactNode;
}) {
  const [editando, setEditando] = useState(false);
  // Cada abertura monta o editor de novo, com o que o servidor tem agora.
  const [abertura, setAbertura] = useState(0);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 id="ordem-pecas-titulo" className="text-titulo text-tinta">
          {TITULO_PECAS}
        </h2>
        {podePlanejar && !editando ? (
          <Button
            type="button"
            variant="outline"
            data-testid="ordem-planejar"
            onClick={() => {
              setAbertura((n) => n + 1);
              setEditando(true);
            }}
            className="text-corpo h-auto min-h-[44px] px-4 font-semibold"
          >
            <ClipboardList aria-hidden="true" className="size-4" />
            {ROTULO_PLANEJAR}
          </Button>
        ) : null}
      </div>
      {editando ? (
        <EditorDoPlano
          key={abertura}
          ordemId={ordemId}
          podeDefinirAMais={podeDefinirAMais}
          pecas={pecas}
          opcoes={opcoes}
          aoTerminar={() => setEditando(false)}
        />
      ) : (
        children
      )}
    </>
  );
}
