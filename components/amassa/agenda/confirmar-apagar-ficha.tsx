"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { apagarFichaEvento } from "@/lib/agenda/acoes-fichas";
import {
  FRASE_FALHA_AO_APAGAR_FICHA,
  ROTULO_APAGANDO_FICHA,
  ROTULO_APAGAR_DE_VEZ,
  ROTULO_APAGAR_FICHA,
  ROTULO_CANCELAR,
  TOAST_FICHA_APAGADA,
  corpoApagarFicha,
  tituloApagarFicha,
} from "@/lib/agenda/textos-fichas";
import { rotaDeGestao } from "@/lib/rotas/gestao";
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

import { CLASSES_BOTAO_DE_ERRO } from "./confirmar-cancelar-data";

const CLASSES_BOTAO_NEUTRO = "text-corpo h-auto min-h-[44px] px-4 font-semibold whitespace-normal";

export type ConfirmarApagarFichaProps = {
  fichaId: string;
  nome: string;
  // O que some junto (a regra de exclusão: dizer antes o que se perde).
  materiais: number;
  custos: number;
};

// "Apagar ficha" (quick 261211-fa2; molde de `confirmar-desativar-turma.tsx`): o botão `outline` de erro e
// a confirmação que diz o que some e lembra que arquivar só tira da lista. O erro do servidor (ficha já
// usada, rede) aparece DENTRO do diálogo, que continua aberto. Depois de apagar: toast e volta à aba Fichas.
export function ConfirmarApagarFicha({ fichaId, nome, materiais, custos }: ConfirmarApagarFichaProps) {
  const router = useRouter();
  const emVoo = useRef(false);
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar(evento: { preventDefault: () => void }) {
    evento.preventDefault();
    if (emVoo.current) {
      return;
    }
    emVoo.current = true;
    setEnviando(true);
    setErro(null);
    try {
      const resposta = await apagarFichaEvento({ id: fichaId });
      if (!resposta.ok) {
        setErro(resposta.erro);
        return;
      }
      toast.success(TOAST_FICHA_APAGADA);
      setAberto(false);
      router.push(rotaDeGestao("/agenda?aba=fichas"));
    } catch {
      setErro(FRASE_FALHA_AO_APAGAR_FICHA);
    } finally {
      emVoo.current = false;
      setEnviando(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        data-testid="apagar-ficha"
        onClick={() => {
          setErro(null);
          setAberto(true);
        }}
        className={CLASSES_BOTAO_DE_ERRO}
      >
        <Trash2 aria-hidden="true" className="size-5" />
        {ROTULO_APAGAR_FICHA}
      </Button>

      <AlertDialog
        open={aberto}
        onOpenChange={(novoValor) => {
          if (!novoValor && !enviando) {
            setErro(null);
            setAberto(false);
          }
        }}
      >
        <AlertDialogContent data-testid="confirmar-apagar-ficha" className="max-h-[85svh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle className="[overflow-wrap:anywhere]">{tituloApagarFicha(nome)}</AlertDialogTitle>
            <AlertDialogDescription className="[overflow-wrap:anywhere]">
              {corpoApagarFicha(materiais, custos)}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {erro ? (
            <p data-testid="confirmar-apagar-ficha-erro" role="alert" className="text-apoio text-erro">
              {erro}
            </p>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel data-testid="confirmar-apagar-ficha-nao" disabled={enviando} className={CLASSES_BOTAO_NEUTRO}>
              {ROTULO_CANCELAR}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="outline"
              data-testid="confirmar-apagar-ficha-sim"
              disabled={enviando}
              aria-busy={enviando ? "true" : undefined}
              onClick={confirmar}
              className={CLASSES_BOTAO_DE_ERRO}
            >
              {enviando ? ROTULO_APAGANDO_FICHA : ROTULO_APAGAR_DE_VEZ}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
