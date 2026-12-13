import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto do Portfólio no formato do conteúdo: o cabeçalho e uma seção com título, botão e quatro cartões
// (capa quadrada + duas linhas). Nenhuma palavra solta descrevendo o estado.
const CARTOES = [0, 1, 2, 3] as const;

export default function CarregandoPortfolio() {
  return (
    <div className="flex flex-col">
      <div className="border-border flex flex-col gap-3 border-b px-6 py-6 md:px-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <div className="flex flex-col gap-4 px-6 py-6 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-11 w-52" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {CARTOES.map((cartao) => (
            <div key={cartao} className="flex flex-col gap-2">
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
