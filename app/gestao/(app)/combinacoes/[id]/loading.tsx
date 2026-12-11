import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto da ficha no formato do conteúdo: cabeçalho (voltar, código, nomes), a galeria com três fotos e,
// ao lado, as observações e as irmãs. Nenhuma palavra solta descrevendo o estado.
const FOTOS = [0, 1, 2] as const;

export default function CarregandoFichaDaCombinacao() {
  return (
    <div className="flex flex-col">
      <div className="border-border flex flex-wrap items-center gap-4 border-b px-6 py-6 md:px-8">
        <Skeleton className="size-11 rounded-md" />
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="grid grid-cols-1 items-start gap-6 px-6 py-6 md:px-8 lg:grid-cols-[2fr_1fr]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {FOTOS.map((foto) => (
            <div key={foto} className="flex flex-col gap-2">
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-40 w-full rounded-lg" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}
