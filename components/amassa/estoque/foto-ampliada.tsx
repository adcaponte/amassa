"use client";

import { X } from "lucide-react";

import { altDaFotoDoEsmalte, ROTULO_FECHAR_FOTO, SEM_CODIGO } from "@/lib/estoque/textos";
import { urlDaFotoDoMaterial } from "@/lib/estoque/urls";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

// A foto inteira de um esmalte, por cima da folha de detalhe (quick 261221-mri, D-18). Diálogo próprio da gestão —
// o visor do site lê o conteúdo do site. O Esc e o toque fora da foto fecham só esta camada: a folha continua (o
// Radix entrega o Esc à camada de cima; o conteúdo cobre a tela toda, por isso o toque no fundo é tratado aqui).
export function FotoAmpliada({
  nome,
  codigo,
  fotoId,
  aoFechar,
}: {
  nome: string;
  codigo: string | null;
  fotoId: string;
  aoFechar: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto) aoFechar();
      }}
    >
      <DialogContent
        showCloseButton={false}
        data-testid="foto-ampliada"
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) aoFechar();
        }}
        className="inset-0 top-0 left-0 flex h-[100dvh] max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col items-center justify-center gap-3 rounded-none bg-black/90 p-5 text-white ring-0 sm:max-w-none"
      >
        <DialogClose
          aria-label={ROTULO_FECHAR_FOTO}
          data-testid="foto-ampliada-fechar"
          className="absolute top-3 right-3 z-10 grid size-12 place-items-center rounded-full border border-white/50 bg-black/60 text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
        >
          <X aria-hidden="true" />
        </DialogClose>
        {/* O byte sai da rota da gestão, atrás de sessão — `next/image` não serve aqui. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={urlDaFotoDoMaterial(fotoId)}
          alt={altDaFotoDoEsmalte(nome)}
          data-testid="foto-ampliada-imagem"
          className="min-h-0 max-w-full rounded-lg object-contain"
        />
        <DialogTitle className="text-corpo max-w-prose text-center font-semibold [overflow-wrap:anywhere] text-white">
          {nome}
        </DialogTitle>
        <DialogDescription className="text-apoio text-white">{codigo ?? SEM_CODIGO}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}
