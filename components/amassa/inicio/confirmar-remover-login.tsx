"use client";

import {
  CORPO_REMOVER_LOGIN,
  ROTULO_REMOVENDO,
  ROTULO_REMOVER_LOGIN,
  ROTULO_VOLTAR,
  tituloRemoverLogin,
} from "@/lib/logins/textos";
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

export type ConfirmarRemoverLoginProps = {
  aberto: boolean;
  // O nome continua aqui enquanto o diálogo fecha (a animação de saída não mostra um diálogo vazio).
  nome: string | null;
  pendente: boolean;
  // A frase da ação quando ela falha — mostrada DENTRO do diálogo, que continua aberto.
  erro: string | null;
  aoConfirmar: () => void;
  aoVoltar: () => void;
};

// A confirmação de remover um login avulso (quick 261209-fxm), no molde de `ConfirmarTirarAnexo`:
// título com o nome, o corpo diz o que se perde e que não volta. "Voltar" recebe o foco inicial (o
// `AlertDialog` do Radix foca o Cancel). Nada se apaga sem o toque em "Remover login". Enquanto a ação
// voa: "Removendo…", os dois botões desabilitados, e o diálogo só fecha com a resposta — quem fecha é
// quem chama.
export function ConfirmarRemoverLogin({ aberto, nome, pendente, erro, aoConfirmar, aoVoltar }: ConfirmarRemoverLoginProps) {
  return (
    <AlertDialog
      open={aberto && nome !== null}
      onOpenChange={(novoValor) => {
        if (!novoValor && !pendente) {
          aoVoltar();
        }
      }}
    >
      <AlertDialogContent data-testid="confirmar-remover-login" className="max-h-[85svh] overflow-y-auto">
        {nome !== null ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle className="text-titulo [overflow-wrap:anywhere]">{tituloRemoverLogin(nome)}</AlertDialogTitle>
              <AlertDialogDescription className="text-corpo text-tinta" data-testid="confirmar-remover-login-corpo">
                {CORPO_REMOVER_LOGIN}
              </AlertDialogDescription>
            </AlertDialogHeader>

            {erro ? (
              <p role="alert" data-testid="confirmar-remover-login-erro" className="text-apoio text-erro">
                {erro}
              </p>
            ) : null}

            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={pendente}
                onClick={aoVoltar}
                data-testid="confirmar-remover-login-voltar"
                className="text-corpo min-h-[44px] px-4 font-semibold"
              >
                {ROTULO_VOLTAR}
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={pendente}
                aria-busy={pendente ? "true" : undefined}
                data-testid="confirmar-remover-login-botao"
                onClick={(evento) => {
                  // O Radix fecha o AlertDialog sozinho ao clicar em Action; quem fecha é quem chama,
                  // depois da resposta do servidor.
                  evento.preventDefault();
                  if (!pendente) {
                    aoConfirmar();
                  }
                }}
                variant="outline"
                className="border-erro text-erro hover:bg-erro-fundo hover:text-erro text-corpo h-auto min-h-[44px] px-4 font-semibold whitespace-normal"
              >
                {pendente ? ROTULO_REMOVENDO : ROTULO_REMOVER_LOGIN}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}
