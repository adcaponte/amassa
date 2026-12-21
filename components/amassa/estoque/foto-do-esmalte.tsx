"use client";

import { useEffect, useId, useRef, useState } from "react";

import {
  rotuloAbrirEsmalte,
  rotuloAdicionarFotoDe,
  TEXTO_ENVIANDO_FOTO,
  TEXTO_FOTO_NAO_ABRIU,
  TEXTO_FOTO_OPCIONAL,
  TEXTO_MAIS_FOTO,
} from "@/lib/estoque/textos";
import { urlDaFotoDoMaterial } from "@/lib/estoque/urls";
import { cn } from "@/lib/utils";

import { useEnvioDaFoto } from "./usar-envio-da-foto";

export type FotoDoEsmalteProps = {
  itemId: string;
  nome: string;
  fotoId: string | null;
  // Presente = o círculo com foto é um botão que abre o detalhe do esmalte.
  aoAbrir?: () => void;
  className?: string;
};

// O círculo do esmalte na aba (quick 261221-mri; o protótipo, D-14, D-20). Com foto: a imagem em mini (480 px, com
// carregamento preguiçoso), que cai para "foto não abriu" se o byte não vier. Sem foto: "+ foto (opcional)" — tocar
// abre a escolha do arquivo, e a foto vai direto. O input mora dentro do rótulo, como na folha das indicações.
export function FotoDoEsmalte({ itemId, nome, fotoId, aoAbrir, className }: FotoDoEsmalteProps) {
  if (!fotoId) {
    return <CirculoSemFoto itemId={itemId} nome={nome} className={className} />;
  }
  const classe = cn(
    "border-borda bg-superficie-2 relative block aspect-square overflow-hidden rounded-full border",
    className,
  );
  const imagem = <ImagemDoEsmalte key={fotoId} fotoId={fotoId} />;
  return aoAbrir ? (
    <button
      type="button"
      onClick={aoAbrir}
      aria-label={rotuloAbrirEsmalte(nome)}
      data-testid="esmalte-foto"
      className={cn(classe, "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none")}
    >
      {imagem}
    </button>
  ) : (
    <span data-testid="esmalte-foto" className={classe}>
      {imagem}
    </span>
  );
}

// `key={fotoId}` em quem chama: foto trocada recomeça o estado da falha.
export function ImagemDoEsmalte({ fotoId }: { fotoId: string }) {
  const [falhou, setFalhou] = useState(false);
  const referencia = useRef<HTMLImageElement>(null);

  // A imagem pode ter falhado ANTES de o React ligar o `onError` (a primeira pintura vem do servidor): repor o
  // endereço faz o navegador tentar de novo, e o erro — se houver — chega agora.
  useEffect(() => {
    const imagem = referencia.current;
    if (imagem && imagem.complete && imagem.naturalWidth === 0) {
      const endereco = imagem.src;
      imagem.src = endereco;
    }
  }, []);

  if (falhou) {
    return (
      <span
        data-testid="esmalte-foto-nao-abriu"
        className="text-apoio text-tinta-media grid size-full place-items-center p-1 text-center"
      >
        {TEXTO_FOTO_NAO_ABRIU}
      </span>
    );
  }
  return (
    // O byte sai da rota da gestão, atrás de sessão — `next/image` não serve aqui.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={referencia}
      src={urlDaFotoDoMaterial(fotoId, { mini: true })}
      alt=""
      width={480}
      height={480}
      loading="lazy"
      decoding="async"
      data-testid="esmalte-foto-imagem"
      onError={() => setFalhou(true)}
      className="size-full object-cover"
    />
  );
}

function CirculoSemFoto({ itemId, nome, className }: { itemId: string; nome: string; className?: string }) {
  const idCampo = useId();
  const { enviando, enviar } = useEnvioDaFoto({ itemId, temFoto: false });
  return (
    <label
      htmlFor={idCampo}
      data-testid="esmalte-sem-foto"
      aria-busy={enviando}
      className={cn(
        "border-borda-forte bg-superficie-2 text-tinta-media text-apoio focus-within:ring-ring grid aspect-square cursor-pointer place-items-center rounded-full border border-dashed text-center focus-within:ring-2",
        enviando && "pointer-events-none",
        className,
      )}
    >
      {enviando ? (
        <span>{TEXTO_ENVIANDO_FOTO}</span>
      ) : (
        <span className="flex flex-col">
          <span className="font-semibold">{TEXTO_MAIS_FOTO}</span>
          <span>{TEXTO_FOTO_OPCIONAL}</span>
        </span>
      )}
      <input
        id={idCampo}
        type="file"
        accept="image/*"
        aria-label={rotuloAdicionarFotoDe(nome)}
        data-testid="esmalte-foto-entrada"
        disabled={enviando}
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0];
          evento.target.value = "";
          void enviar(arquivo);
        }}
        className="sr-only"
      />
    </label>
  );
}
