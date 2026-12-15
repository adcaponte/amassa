import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto das Indicações no formato do conteúdo: o cabeçalho, os três números do topo e quatro linhas da lista
// (setas, nome com o meta, interruptor). Nenhuma palavra solta descrevendo o estado.
const LINHAS = [0, 1, 2, 3] as const;
const NUMEROS = [0, 1, 2] as const;

export default function CarregandoIndicacoes() {
  return (
    <div className="flex flex-col">
      <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-6 py-6 md:px-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-11 w-48" />
      </div>
      <div className="flex flex-col gap-4 px-4 py-6 md:px-8">
        <Skeleton className="h-5 w-full max-w-sm" />
        <div className="flex flex-wrap gap-2.5">
          {NUMEROS.map((numero) => (
            <Skeleton key={numero} className="h-16 w-28 rounded-xl" />
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {LINHAS.map((linha) => (
            <div key={linha} className="border-borda flex items-center gap-3 rounded-xl border p-3">
              <Skeleton className="h-[88px] w-11 rounded-lg" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
              <Skeleton className="h-7 w-12 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
