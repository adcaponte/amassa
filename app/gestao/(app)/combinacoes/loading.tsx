import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da grade de combinações no formato do conteúdo: o cabeçalho, as pílulas, a busca e seis cards
// (foto quadrada + duas linhas). Nenhuma palavra solta descrevendo o estado.
const CARTOES = [0, 1, 2, 3, 4, 5] as const;

export default function CarregandoCombinacoes() {
  return (
    <div className="flex flex-col">
      <div className="border-border flex items-center border-b px-6 py-6 md:px-8">
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="flex flex-col gap-4 px-6 py-6 md:px-8">
        <div className="flex gap-2">
          <Skeleton className="h-11 w-20 rounded-full" />
          <Skeleton className="h-11 w-16 rounded-full" />
          <Skeleton className="h-11 w-16 rounded-full" />
        </div>
        <Skeleton className="h-11 w-full max-w-sm" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {CARTOES.map((cartao) => (
            <div key={cartao} className="flex flex-col gap-2">
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
