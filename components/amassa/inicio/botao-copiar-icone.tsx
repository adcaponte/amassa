"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

import { toastCopiado, toastNaoDeuParaCopiar } from "@/lib/logins/textos";
import { cn } from "@/lib/utils";

// O copiar da seção "Informações e logins" do Início (quick 261209-fxm, 09/12/2026), no molde de
// `BotaoCopiar` dos fornecedores — mas só com o ícone (o `aria-label` diz o quê), 44×44 px. Com
// `rotuloVisivel` ele leva o texto ao lado do ícone (o "Copiar tudo").
//
// Escreve o `valor` na área de transferência e confirma com um toast ("Copiado: {valor}" ou o
// `avisoAoCopiar`). Sem área de transferência (navegador antigo, página sem permissão, contexto sem
// HTTPS) ou se ela falhar, o toast de falha — o padrão mostra o valor para a pessoa copiar à mão —,
// nunca um erro mudo.
export function BotaoCopiarIcone({
  valor,
  rotuloAcessivel,
  rotuloVisivel,
  avisoAoCopiar,
  avisoSeFalhar,
  dataTestId,
}: {
  valor: string;
  rotuloAcessivel: string;
  rotuloVisivel?: string;
  avisoAoCopiar?: string;
  avisoSeFalhar?: string;
  dataTestId?: string;
}) {
  async function copiar() {
    try {
      if (!navigator.clipboard) {
        throw new Error("Sem área de transferência neste navegador.");
      }
      await navigator.clipboard.writeText(valor);
      toast(avisoAoCopiar ?? toastCopiado(valor));
    } catch {
      toast(avisoSeFalhar ?? toastNaoDeuParaCopiar(valor));
    }
  }

  return (
    <button
      type="button"
      aria-label={rotuloAcessivel}
      data-testid={dataTestId}
      onClick={copiar}
      className={cn(
        "text-acento hover:bg-acento-fundo inline-flex shrink-0 items-center justify-center rounded-md",
        "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
        rotuloVisivel
          ? "bg-acento-fundo text-corpo min-h-[44px] gap-2 rounded-full px-4 font-semibold"
          : "size-11",
      )}
    >
      <Copy aria-hidden="true" className="size-5" />
      {rotuloVisivel ? <span>{rotuloVisivel}</span> : null}
    </button>
  );
}
