"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { definirFotoDoMaterial } from "@/lib/estoque/acoes-foto";
import { FRASE_FALHA_AO_SALVAR_FOTO, TOAST_FOTO_ADICIONADA, TOAST_FOTO_TROCADA } from "@/lib/estoque/textos";
import { reduzirFotoNoNavegador } from "@/lib/fotos/reduzir-no-navegador";

// Pôr ou trocar a foto de um esmalte direto na aba (quick 261221-mri, D-14): reduz no navegador, envia, avisa e
// relê a tela. Um lugar só para o círculo sem foto e para a folha de detalhe. A guarda é síncrona (`useRef`): dois
// toques no mesmo instante não viram dois envios. `enviando` segue verdadeiro até a tela nova chegar.
export function useEnvioDaFoto({ itemId, temFoto }: { itemId: string; temFoto: boolean }) {
  const router = useRouter();
  const [salvando, setSalvando] = useState(false);
  const [relendo, iniciarReleitura] = useTransition();
  const ocupado = useRef(false);

  async function enviar(arquivo: File | undefined) {
    if (!arquivo || ocupado.current) return;
    ocupado.current = true;
    setSalvando(true);
    try {
      const dados = new FormData();
      dados.set("itemId", itemId);
      dados.set("arquivo", await reduzirFotoNoNavegador(arquivo));
      const resposta = await definirFotoDoMaterial(dados);
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      toast.success(temFoto ? TOAST_FOTO_TROCADA : TOAST_FOTO_ADICIONADA);
      iniciarReleitura(() => router.refresh());
    } catch {
      toast.error(FRASE_FALHA_AO_SALVAR_FOTO);
    } finally {
      ocupado.current = false;
      setSalvando(false);
    }
  }

  return { enviando: salvando || relendo, enviar };
}
