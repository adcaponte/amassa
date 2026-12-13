import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto do álbum no formato do conteúdo: cabeçalho (voltar, título, tipo), a grade com quatro fotos e, ao
// lado, "Mostrar no site" e o envio de fotos. Nenhuma palavra solta descrevendo o estado.
const FOTOS = [0, 1, 2, 3] as const;

export default function CarregandoAlbumDoPortfolio() {
  return (
    <div className="flex flex-col">
      <div className="border-border flex flex-wrap items-center gap-4 border-b px-6 py-6 md:px-8">
        <Skeleton className="size-11 rounded-md" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-32" />
      </div>
      <div className="grid grid-cols-1 items-start gap-6 px-6 py-6 md:px-8 lg:grid-cols-[2fr_1fr]">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {FOTOS.map((foto) => (
            <div key={foto} className="flex flex-col gap-1">
              <Skeleton className="aspect-square w-full rounded-md" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-28 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}
