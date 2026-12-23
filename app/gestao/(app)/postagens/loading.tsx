import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto das Postagens no formato do conteúdo: o cabeçalho, as abas, a fileira dos meses, os três números e o
// calendário (a grade no computador, os cartões da Lista no celular). Nenhuma palavra solta descrevendo o estado.
const MESES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const NUMEROS = [0, 1, 2] as const;
const ITENS = [0, 1, 2, 3] as const;

export default function CarregandoPostagens() {
  return (
    <div className="flex flex-col">
      <div className="border-border flex flex-wrap items-center justify-between gap-4 border-b px-6 py-6 md:px-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-11 w-32" />
      </div>
      <div className="flex flex-col gap-3 px-4 py-4 md:px-8">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-[52px] w-full max-w-[420px]" />
        <Skeleton className="h-11 w-32" />
        <div className="flex gap-1.5 overflow-hidden">
          {MESES.map((mes) => (
            <Skeleton key={mes} className="h-[52px] w-16 shrink-0" />
          ))}
        </div>
        <Skeleton className="h-11 w-56" />
        <div className="grid grid-cols-3 gap-1.5 min-[561px]:flex">
          {NUMEROS.map((numero) => (
            <Skeleton key={numero} className="h-[60px] min-[561px]:w-28" />
          ))}
        </div>
        <Skeleton className="hidden h-[560px] w-full min-[721px]:block" />
        <div className="flex flex-col gap-2 min-[721px]:hidden">
          {ITENS.map((item) => (
            <Skeleton key={item} className="h-[72px] w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
