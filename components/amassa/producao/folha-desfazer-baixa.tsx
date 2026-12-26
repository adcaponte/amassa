"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ROTULO_UNIDADE } from "@/lib/cadastros/catalogo";
import { textoDeMilesimos } from "@/lib/estoque/saldo";
import { desfazerBaixaDaOrdem } from "@/lib/producao/acoes";
import {
  DICA_DESFAZER_UMA_BAIXA,
  FRASE_FALHA_AO_DESFAZER_BAIXA,
  ROTULO_CONFIRMAR_DESFAZER_BAIXA,
  ROTULO_DESFAZENDO,
  ROTULO_DESFAZER_BAIXA,
  ROTULO_DESFAZER_UMA_BAIXA,
  ROTULO_VOLTAR,
  TITULO_CONFIRMAR_DESFAZER_BAIXA,
  ariaDesfazerBaixa,
  textoConfirmarDesfazerBaixa,
  textoSubLinhaDaBaixa,
  textoToastBaixaDesfeita,
} from "@/lib/producao/textos";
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
import { Dialog } from "@/components/ui/dialog";
import { Folha, FolhaCabecalho, FolhaCorpo } from "@/components/amassa/folha";

// Uma baixa da ordem que ainda vale, com os textos prontos do servidor (a hora é a de Brasília).
export type BaixaNaTela = {
  id: string;
  rotulo: string;
  // "110 kg" — na unidade do material.
  quantidade: string;
  // "Hoje, 14:32".
  quando: string;
  quem: string;
};

// "Desfazer uma baixa" (quick 261226-dbx): a lista das baixas da ordem, a mais nova primeiro, cada uma com
// "Desfazer" e a confirmação que diz o que volta. A lista mora AQUI, e não no bloco "Material usado": lá o total
// basta (Theo, 11/12/2026).
export function FolhaDesfazerBaixa({
  ordemId,
  baixas,
  aoFechar,
}: {
  ordemId: string;
  baixas: readonly BaixaNaTela[];
  aoFechar: () => void;
}) {
  const router = useRouter();
  // FOTOGRAFADO ao tocar: se a tela recarregar por baixo, a pergunta continua sendo sobre a baixa que a pessoa leu.
  const [alvo, setAlvo] = useState<BaixaNaTela | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const emVoo = useRef(false);

  async function confirmar(evento: { preventDefault: () => void }) {
    // O diálogo só fecha com a resposta do servidor.
    evento.preventDefault();
    if (!alvo || emVoo.current) {
      return;
    }
    emVoo.current = true;
    setEnviando(true);
    setErro(null);
    try {
      const resposta = await desfazerBaixaDaOrdem({ ordemId, movimentacaoId: alvo.id });
      if (resposta.ok) {
        const { nome, unidade, quantidadeMilesimos, saldoDepoisMilesimos } = resposta.dados;
        toast.success(
          textoToastBaixaDesfeita({
            quantidade: `${textoDeMilesimos(quantidadeMilesimos)} ${ROTULO_UNIDADE[unidade]}`,
            nome,
            saldo: `${textoDeMilesimos(saldoDepoisMilesimos)} ${ROTULO_UNIDADE[unidade]}`,
          }),
        );
        aoFechar();
      } else {
        setErro(resposta.erro);
        // A recusa volta antes de qualquer `revalidatePath`: a recarga do estado é daqui.
        router.refresh();
      }
    } catch (falha) {
      console.error("Falha ao desfazer a baixa de material:", falha);
      setErro(FRASE_FALHA_AO_DESFAZER_BAIXA);
    } finally {
      emVoo.current = false;
      setEnviando(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto && !enviando) {
          aoFechar();
        }
      }}
    >
      <Folha data-testid="folha-desfazer-baixa">
        <FolhaCabecalho
          titulo={ROTULO_DESFAZER_UMA_BAIXA}
          descricao={DICA_DESFAZER_UMA_BAIXA}
          descricaoVisivel
          aoFechar={aoFechar}
          fecharDesabilitado={enviando}
        />
        <FolhaCorpo>
          <ul className="flex flex-col">
            {[...baixas].reverse().map((baixa) => (
              <li
                key={baixa.id}
                data-testid="desfazer-baixa-linha"
                data-baixa-id={baixa.id}
                className="border-borda flex items-center justify-between gap-3 border-b py-3 last:border-b-0"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="text-corpo text-tinta font-semibold [overflow-wrap:anywhere]">
                    {baixa.quantidade} · {baixa.rotulo}
                  </span>
                  <span className="text-apoio text-tinta-media [overflow-wrap:anywhere]">
                    {textoSubLinhaDaBaixa(baixa.quando, baixa.quem)}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  data-testid="desfazer-baixa-botao"
                  aria-label={ariaDesfazerBaixa(baixa.quantidade, baixa.rotulo)}
                  onClick={() => {
                    setErro(null);
                    setAlvo(baixa);
                  }}
                  className="text-apoio h-auto min-h-[44px] shrink-0 px-3 font-semibold"
                >
                  {ROTULO_DESFAZER_BAIXA}
                </Button>
              </li>
            ))}
          </ul>
        </FolhaCorpo>

        <AlertDialog
          open={alvo !== null}
          onOpenChange={(aberto) => {
            if (!aberto && !enviando) {
              setAlvo(null);
            }
          }}
        >
          <AlertDialogContent data-testid="confirmar-desfazer-baixa" className="max-h-[85svh] overflow-y-auto">
            <AlertDialogHeader>
              <AlertDialogTitle>{TITULO_CONFIRMAR_DESFAZER_BAIXA}</AlertDialogTitle>
              <AlertDialogDescription className="[overflow-wrap:anywhere]">
                {alvo ? textoConfirmarDesfazerBaixa(alvo.quantidade, alvo.rotulo) : null}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {erro ? (
              <p role="alert" data-testid="desfazer-baixa-erro" className="text-apoio text-erro">
                {erro}
              </p>
            ) : null}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={enviando} className="text-corpo min-h-[44px] px-4 font-semibold">
                {ROTULO_VOLTAR}
              </AlertDialogCancel>
              <AlertDialogAction
                data-testid="confirmar-desfazer-baixa-sim"
                disabled={enviando}
                aria-busy={enviando ? "true" : undefined}
                onClick={confirmar}
                className="text-corpo min-h-[44px] px-4 font-semibold"
              >
                {enviando ? ROTULO_DESFAZENDO : ROTULO_CONFIRMAR_DESFAZER_BAIXA}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Folha>
    </Dialog>
  );
}
