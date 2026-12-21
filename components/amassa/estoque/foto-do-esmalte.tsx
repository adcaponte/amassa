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
  // O círculo com foto é um botão que abre o detalhe do esmalte.
  aoAbrir: () => void;
  // A miniatura da Lista (56 px): só "+ foto", em letra menor.
  compacta?: boolean;
  className?: string;
};

// O círculo do esmalte na aba (quick 261221-mri; o protótipo, D-14, D-20). Com foto: a imagem em mini (480 px, com
// carregamento preguiçoso), que cai para "foto não abriu" se o byte não vier. Sem foto: "+ foto (opcional)" — tocar
// abre a escolha do arquivo, e a foto vai direto. O input mora dentro do rótulo, como na folha das indicações.
export function FotoDoEsmalte({
  itemId,
  nome,
  fotoId,
  aoAbrir,
  compacta = false,
  className,
}: FotoDoEsmalteProps) {
  if (!fotoId) {
    return <CirculoQueEnvia itemId={itemId} nome={nome} compacta={compacta} className={className} />;
  }
  return (
    <button
      type="button"
      onClick={aoAbrir}
      aria-label={rotuloAbrirEsmalte(nome)}
      data-testid="esmalte-foto"
      className={cn(
        "border-borda bg-superficie-2 focus-visible:ring-ring relative block aspect-square overflow-hidden rounded-full border focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
    >
      <ImagemDoEsmalte key={fotoId} fotoId={fotoId} compacta={compacta} />
    </button>
  );
}

// `key={fotoId}` em quem chama: foto trocada recomeça o estado da falha.
export function ImagemDoEsmalte({ fotoId, compacta = false }: { fotoId: string; compacta?: boolean }) {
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
        className={cn(
          "text-tinta-media grid size-full place-items-center p-1 text-center",
          compacta ? "text-nav" : "text-apoio",
        )}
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

function CirculoQueEnvia({
  itemId,
  nome,
  compacta,
  className,
}: {
  itemId: string;
  nome: string;
  compacta: boolean;
  className?: string;
}) {
  const { enviando, enviar } = useEnvioDaFoto({ itemId, temFoto: false });
  return (
    <CirculoSemFoto
      nome={nome}
      enviando={enviando}
      aoEscolher={(arquivo) => void enviar(arquivo)}
      compacta={compacta}
      className={className}
    />
  );
}

// O círculo tracejado de quem não tem foto: um rótulo com o campo de arquivo dentro. Quem envia é quem o desenha.
export function CirculoSemFoto({
  nome,
  enviando,
  aoEscolher,
  compacta = false,
  className,
}: {
  nome: string;
  enviando: boolean;
  aoEscolher: (arquivo: File | undefined) => void;
  compacta?: boolean;
  className?: string;
}) {
  const idCampo = useId();
  return (
    <label
      htmlFor={idCampo}
      data-testid="esmalte-sem-foto"
      aria-busy={enviando}
      className={cn(
        "border-borda-forte bg-superficie-2 text-tinta-media focus-within:ring-ring grid aspect-square cursor-pointer place-items-center rounded-full border border-dashed text-center focus-within:ring-2",
        compacta ? "text-nav" : "text-apoio",
        enviando && "pointer-events-none",
        className,
      )}
    >
      {enviando ? (
        <span>{TEXTO_ENVIANDO_FOTO}</span>
      ) : (
        <span className="flex flex-col">
          <span className="font-semibold">{TEXTO_MAIS_FOTO}</span>
          {/* Na miniatura de 56 px da Lista não cabe; o nome do campo já diz o que ele faz. */}
          {compacta ? null : <span>{TEXTO_FOTO_OPCIONAL}</span>}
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
          aoEscolher(arquivo);
          // Escolher o MESMO arquivo de novo (depois de uma recusa) precisa disparar o `change`.
          evento.target.value = "";
        }}
        className="sr-only"
      />
    </label>
  );
}
