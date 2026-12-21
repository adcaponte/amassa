import type { SituacaoDoEsmalte } from "@/lib/estoque/esmaltes";
import { SELO_DO_ESMALTE } from "@/lib/estoque/textos";
import { cn } from "@/lib/utils";

const CLASSE_DO_SELO: Record<SituacaoDoEsmalte, string> = {
  ok: "bg-sucesso-fundo text-sucesso",
  acabando: "bg-atencao-fundo text-atencao",
  sem_estoque: "bg-erro-fundo text-erro",
};

// O selo da situação de um esmalte (quick 261221-mri, D-11): "ok", "acabando" ou "sem estoque" — sempre com texto,
// nunca só cor.
export function SeloDoEsmalte({ situacao, className }: { situacao: SituacaoDoEsmalte; className?: string }) {
  return (
    <span
      data-testid="esmalte-selo"
      data-situacao={situacao}
      className={cn(
        "text-nav inline-block rounded-full px-2.5 py-0.5 font-semibold whitespace-nowrap",
        CLASSE_DO_SELO[situacao],
        className,
      )}
    >
      {SELO_DO_ESMALTE[situacao]}
    </span>
  );
}
