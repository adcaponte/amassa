"use client";

import { corpoRemover, ROTULO_CANCELAR, ROTULO_REMOVER, tituloRemover } from "@/lib/indicacoes/textos";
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

// "Remover" de uma indicação (quick 261215-0og; o protótipo): a confirmação diz o que se perde — o histórico de
// cliques — e aponta o caminho mais leve, desligar "Mostrar no site" (CLAUDE.md: nada de exclusão silenciosa).
// Confirmar NÃO chama o servidor: quem abriu esta confirmação esconde a linha e só remove de verdade quando o
// aviso com "Desfazer" termina (D-08, `lista-da-gestao.tsx`).
export function ConfirmarRemoverIndicacao({
  aberto,
  aoMudarAberto,
  titulo,
  cliquesTotal,
  aoConfirmar,
}: {
  aberto: boolean;
  aoMudarAberto: (aberto: boolean) => void;
  titulo: string;
  cliquesTotal: number;
  aoConfirmar: () => void;
}) {
  return (
    <AlertDialog open={aberto} onOpenChange={aoMudarAberto}>
      <AlertDialogContent data-testid="dialogo-remover-indicacao" className="max-h-[85svh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{tituloRemover(titulo)}</AlertDialogTitle>
          <AlertDialogDescription>{corpoRemover(cliquesTotal)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-[44px]">{ROTULO_CANCELAR}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            data-testid="indicacao-confirmar-remover"
            onClick={aoConfirmar}
            className="min-h-[44px]"
          >
            {ROTULO_REMOVER}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
