import { CircleDashed, GalleryHorizontalEnd, Image as Foto, Repeat2, SquarePlay, type LucideIcon } from "lucide-react";

import type { Formato } from "@/lib/postagens/regras";

const ICONES: Record<Formato, LucideIcon> = {
  foto: Foto,
  carrossel: GalleryHorizontalEnd,
  reels: SquarePlay,
  story: CircleDashed,
  repost: Repeat2,
};

// O ícone do formato, sempre decorativo: o nome do formato está escrito perto ou no rótulo do botão.
export function IconeDoFormato({ formato, className }: { formato: Formato; className?: string }) {
  const Icone = ICONES[formato];
  return <Icone aria-hidden="true" className={className} />;
}
