import type { AssuntoDaTela } from "@/lib/postagens/consultas";
import { ARIA_FILTROS, ROTULO_TODOS } from "@/lib/postagens/textos";
import { cn } from "@/lib/utils";

const CLASSE_DA_PILULA =
  "text-apoio focus-visible:ring-ring inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 focus-visible:ring-2 focus-visible:outline-none";

function classeDaPilula(marcada: boolean): string {
  return cn(
    CLASSE_DA_PILULA,
    marcada ? "bg-tinta border-tinta text-white" : "bg-superficie border-borda-forte text-tinta-media",
  );
}

// "Todos" e os sete assuntos (o protótipo). No celular a fileira rola de lado; acima de 560 px ela quebra em linhas.
export function FiltrosDeAssunto({
  assuntos,
  escolhido,
  aoEscolher,
  testId,
}: {
  assuntos: AssuntoDaTela[];
  escolhido: string | null;
  aoEscolher: (assuntoId: string | null) => void;
  testId: string;
}) {
  return (
    <div
      role="group"
      aria-label={ARIA_FILTROS}
      data-testid={testId}
      className="-mr-4 flex [scrollbar-width:none] gap-1.5 overflow-x-auto p-0.5 pr-4 min-[561px]:mr-0 min-[561px]:flex-wrap min-[561px]:pr-0.5"
    >
      <button
        type="button"
        aria-pressed={escolhido === null}
        onClick={() => aoEscolher(null)}
        className={classeDaPilula(escolhido === null)}
      >
        {ROTULO_TODOS}
      </button>
      {assuntos.map((assunto) => (
        <button
          key={assunto.id}
          type="button"
          aria-pressed={escolhido === assunto.id}
          onClick={() => aoEscolher(assunto.id)}
          className={classeDaPilula(escolhido === assunto.id)}
        >
          <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: assunto.cor }} />
          {assunto.nome}
        </button>
      ))}
    </div>
  );
}
