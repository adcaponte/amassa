"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { removerFotoDoPortfolio } from "@/lib/portfolio/acoes";
import {
  CORPO_CONFIRMAR_REMOVER_FOTO,
  ROTULO_REMOVENDO,
  ROTULO_REMOVER_FOTO,
  ROTULO_VOLTAR,
  TITULO_CONFIRMAR_REMOVER_FOTO,
  TOAST_FOTO_REMOVIDA,
} from "@/lib/portfolio/textos";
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

// "Remover foto" de um álbum do portfólio (quick 261213-2vu, D-06), no molde de `confirmar-remover-foto.tsx`
// das combinações: a confirmação diz o que se perde (CLAUDE.md: nada de exclusão silenciosa). Só o ícone,
// com `aria-label`, 44 px.
export function ConfirmarRemoverFotoDoAlbum({ fotoId }: { fotoId: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [removendo, setRemovendo] = useState(false);

  async function confirmar(evento: { preventDefault: () => void }) {
    // Sem isto o Radix fecha o diálogo antes da resposta do servidor.
    evento.preventDefault();
    setRemovendo(true);
    try {
      const resposta = await removerFotoDoPortfolio({ fotoId });
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      setAberto(false);
      toast.success(TOAST_FOTO_REMOVIDA);
      router.refresh();
    } catch {
      toast.error("Não deu para remover. Confira a conexão e tente de novo.");
    } finally {
      setRemovendo(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        data-testid="portfolio-foto-remover"
        aria-label={ROTULO_REMOVER_FOTO}
        onClick={() => setAberto(true)}
        className="text-erro hover:bg-erro-fundo min-h-[44px] min-w-[44px]"
      >
        <Trash2 aria-hidden="true" className="size-5" />
      </Button>
      <AlertDialog
        open={aberto}
        onOpenChange={(novoValor) => {
          if (!removendo) setAberto(novoValor);
        }}
      >
        <AlertDialogContent data-testid="dialogo-remover-foto-do-album" className="max-h-[85svh] overflow-y-auto">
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
