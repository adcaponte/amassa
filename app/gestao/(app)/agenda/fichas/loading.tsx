import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto do editor da ficha de evento (quick 261211-fa2) no formato do conteúdo: o cabeçalho (voltar e
// título), o formulário em seções e, a partir de `lg`, o painel do resultado ao lado — no celular, abaixo.
// Nunca tela em branco nem palavra solta descrevendo o estado.
const SECOES = [0, 1, 2, 3] as const;

export default function CarregandoFichaEvento() {
  return (
    <div className="flex flex-col" aria-busy="true" data-testid="ficha-carregando">
      <div className="border-border flex flex-wrap items-center gap-4 border-b px-6 py-6 md:px-8">
        <Skeleton className="size-11 rounded-md" />
        <Skeleton className="h-8 w-56" />
      </div>
      <div className="grid max-w-6xl grid-cols-1 items-start gap-6 px-6 py-6 md:px-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-6">
          {SECOES.map((secao) => (
            <div key={secao} className="flex flex-col gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-[52px] w-full rounded-md" />
              <Skeleton className="h-[52px] w-2/3 rounded-md" />
            </div>
          ))}
        </div>
        <Skeleton className="h-96 w-full rounded-lg" />
      </div>
    </div>
  );
}
