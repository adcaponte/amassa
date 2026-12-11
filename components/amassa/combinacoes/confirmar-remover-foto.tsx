"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { removerFotoDeCombinacao } from "@/lib/combinacoes/acoes";
import {
  CORPO_CONFIRMAR_REMOVER_FOTO,
  ROTULO_REMOVENDO,
  ROTULO_REMOVER_FOTO,
  ROTULO_VOLTAR,
  TITULO_CONFIRMAR_REMOVER_FOTO,
  TOAST_FOTO_REMOVIDA,
} from "@/lib/combinacoes/textos";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

// "Remover foto" com a confirmação que diz o que se perde (CLAUDE.md: nada de exclusão silenciosa). Usado
// na folha de fotos da linha (página da ordem) e na galeria da ficha. `comTexto` = botão com rótulo; sem,
// só o ícone (com `aria-label`), 44 px.
export function ConfirmarRemoverFoto({ fotoId, comTexto = false }: { fotoId: string; comTexto?: boolean }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [removendo, setRemovendo] = useState(false);

  async function confirmar(evento: { preventDefault: () => void }) {
    // Sem isto o Radix fecha o diálogo antes da resposta do servidor.
    evento.preventDefault();
    setRemovendo(true);
    const resposta = await removerFotoDeCombinacao({ fotoId });
    setRemovendo(false);
    if (!resposta.ok) {
      toast.error(resposta.erro);
      return;
    }
    setAberto(false);
    toast.success(TOAST_FOTO_REMOVIDA);
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        data-testid="foto-combinacao-remover"
        aria-label={comTexto ? undefined : ROTULO_REMOVER_FOTO}
        onClick={() => setAberto(true)}
        className="text-erro hover:bg-erro-fundo min-h-[44px] min-w-[44px]"
      >
        <Trash2 aria-hidden="true" className="size-5" />
        {comTexto ? ROTULO_REMOVER_FOTO : null}
      </Button>
      <AlertDialog
        open={aberto}
        onOpenChange={(novoValor) => {
          if (!removendo) setAberto(novoValor);
        }}
      >
        <AlertDialogContent data-testid="dialogo-remover-foto-combinacao" className="max-h-[85svh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>{TITULO_CONFIRMAR_REMOVER_FOTO}</AlertDialogTitle>
            <AlertDialogDescription>{CORPO_CONFIRMAR_REMOVER_FOTO}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removendo} className="min-h-[44px]">
              {ROTULO_VOLTAR}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removendo}
              onClick={confirmar}
              className="min-h-[44px]"
            >
              {removendo ? ROTULO_REMOVENDO : ROTULO_REMOVER_FOTO}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
