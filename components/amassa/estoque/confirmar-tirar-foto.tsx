"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { tirarFotoDoMaterial } from "@/lib/estoque/acoes-foto";
import {
  CORPO_TIRAR_FOTO,
  FRASE_FALHA_AO_TIRAR_FOTO,
  ROTULO_CANCELAR,
  ROTULO_TIRANDO_FOTO,
  ROTULO_TIRAR_FOTO,
  tituloTirarFoto,
  TOAST_FOTO_TIRADA,
} from "@/lib/estoque/textos";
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

// "Tirar foto" pela aba Esmaltes (quick 261221-mri, D-14): a confirmação diz o que se perde — a foto, que sai do
// disco — e o que fica (CLAUDE.md: nada de exclusão silenciosa). A confirmação só fecha quando o servidor responde;
// se falhar, o aviso traz a frase e ela continua aberta para tentar de novo.
export function ConfirmarTirarFoto({
  itemId,
  nome,
  aoFechar,
}: {
  itemId: string;
  nome: string;
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [tirando, setTirando] = useState(false);
  const emVoo = useRef(false);

  async function tirar() {
    if (emVoo.current) return;
    emVoo.current = true;
    setTirando(true);
    try {
      const resposta = await tirarFotoDoMaterial({ itemId });
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      toast.success(TOAST_FOTO_TIRADA);
      router.refresh();
      aoFechar();
    } catch {
      toast.error(FRASE_FALHA_AO_TIRAR_FOTO);
    } finally {
      emVoo.current = false;
      setTirando(false);
    }
  }

  return (
    <AlertDialog
      open
      onOpenChange={(aberto) => {
        if (!aberto && !tirando) aoFechar();
      }}
    >
      <AlertDialogContent data-testid="dialogo-tirar-foto" className="max-h-[85svh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle className="[overflow-wrap:anywhere]">{tituloTirarFoto(nome)}</AlertDialogTitle>
          <AlertDialogDescription>{CORPO_TIRAR_FOTO}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={tirando} className="min-h-[44px]">
            {ROTULO_CANCELAR}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            data-testid="confirmar-tirar-foto"
            disabled={tirando}
            onClick={(evento) => {
              evento.preventDefault();
              void tirar();
            }}
            className="min-h-[44px]"
          >
            {tirando ? ROTULO_TIRANDO_FOTO : ROTULO_TIRAR_FOTO}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
