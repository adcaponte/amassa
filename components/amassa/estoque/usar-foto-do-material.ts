"use client";

import { useEffect, useState } from "react";

import { reduzirFotoNoNavegador } from "@/lib/fotos/reduzir-no-navegador";

// A foto escolhida numa folha de material (quick 261221-mri, D-15) enquanto ninguém salvou: como está, esta no lugar
// ou tirar. Vive na FOLHA, não no campo: em "Novo material", trocar a categoria desmonta o campo, e voltar para
// Esmalte devolve a prévia.
export type EstadoDaFoto =
  | { acao: "manter" }
  | { acao: "tirar" }
  | { acao: "trocar"; arquivo: File; previa: string };

export type FotoDaFolha = {
  estado: EstadoDaFoto;
  preparando: boolean;
  escolher: (arquivo: File | undefined) => Promise<void>;
  tirar: () => void;
  desfazer: () => void;
};

export function useFotoDoMaterial(temFotoGuardada: boolean): FotoDaFolha {
  const [estado, setEstado] = useState<EstadoDaFoto>({ acao: "manter" });
  const [preparando, setPreparando] = useState(false);

  // Libera o endereço da prévia ao trocar de foto e ao fechar a folha.
  const previa = estado.acao === "trocar" ? estado.previa : null;
  useEffect(() => {
    if (previa === null) return;
    return () => URL.revokeObjectURL(previa);
  }, [previa]);

  return {
    estado,
    preparando,
    async escolher(arquivo) {
      if (!arquivo) return;
      setPreparando(true);
      try {
        const reduzida = await reduzirFotoNoNavegador(arquivo);
        setEstado({ acao: "trocar", arquivo: reduzida, previa: URL.createObjectURL(reduzida) });
      } finally {
        setPreparando(false);
      }
    },
    // Sem foto guardada, "tirar" é só esquecer a que foi escolhida agora.
    tirar: () => setEstado(temFotoGuardada ? { acao: "tirar" } : { acao: "manter" }),
    desfazer: () => setEstado({ acao: "manter" }),
  };
}

// O que a folha manda ao servidor: sem mexer na foto, o objeto de sempre; senão, um `FormData` com os mesmos campos em
// texto mais a ação e o arquivo (`lerEntradaDoMaterial`, lib/estoque/esquemas.ts, lê os dois).
export function envioDoMaterial(
  campos: Record<string, string | null>,
  foto: EstadoDaFoto,
): Record<string, string | null> | FormData {
  if (foto.acao === "manter") return campos;
  const dados = new FormData();
  for (const [nome, valor] of Object.entries(campos)) dados.set(nome, valor ?? "");
  dados.set("foto", foto.acao);
  if (foto.acao === "trocar") dados.set("arquivo", foto.arquivo);
  return dados;
}
