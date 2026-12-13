"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { removerAlbumDeOficina } from "@/lib/portfolio/acoes";
import {
  corpoConfirmarRemoverAlbum,
  ROTULO_REMOVENDO,
  ROTULO_REMOVER_ALBUM,
  ROTULO_VOLTAR,
  TITULO_CONFIRMAR_REMOVER_ALBUM,
  TOAST_ALBUM_REMOVIDO,
} from "@/lib/portfolio/textos";
import { hrefDoPortfolio } from "@/lib/portfolio/urls";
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

// "Remover álbum" — SÓ para álbum de oficina (quick 261213-2vu, D-03/`podeRemoverAlbum`): o de aula é da
// turma e Pinturas/Peças são fixos. A confirmação diz quantas fotos saem junto e que saem do site.
export function RemoverAlbum({
  albumId,
  titulo,
  quantidadeDeFotos,
}: {
  albumId: string;
  titulo: string;
  quantidadeDeFotos: number;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [removendo, setRemovendo] = useState(false);

  async function confirmar(evento: { preventDefault: () => void }) {
    evento.preventDefault();
    setRemovendo(true);
    try {
      const resposta = await removerAlbumDeOficina({ albumId });
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      setAberto(false);
      toast.success(TOAST_ALBUM_REMOVIDO);
      router.push(hrefDoPortfolio());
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
        data-testid="portfolio-remover-album"
        onClick={() => setAberto(true)}
        className="text-erro hover:bg-erro-fundo min-h-[44px]"
      >
        <Trash2 aria-hidden="true" className="size-5" />
        {ROTULO_REMOVER_ALBUM}
      </Button>
      <AlertDialog
        open={aberto}
        onOpenChange={(novoValor) => {
          if (!removendo) setAberto(novoValor);
        }}
      >
        <AlertDialogContent data-testid="dialogo-remover-album" className="max-h-[85svh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>{TITULO_CONFIRMAR_REMOVER_ALBUM}</AlertDialogTitle>
            <AlertDialogDescription>{corpoConfirmarRemoverAlbum(titulo, quantidadeDeFotos)}</AlertDialogDescription>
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
              {removendo ? ROTULO_REMOVENDO : ROTULO_REMOVER_ALBUM}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
