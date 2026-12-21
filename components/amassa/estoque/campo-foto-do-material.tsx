"use client";

import type { CampoDoMaterial } from "@/lib/estoque/esquemas";
import {
  DICA_FOTO_DO_MATERIAL,
  ROTULO_ADICIONAR_FOTO,
  ROTULO_DESFAZER,
  ROTULO_FOTO_DO_MATERIAL,
  ROTULO_TIRAR_FOTO,
  ROTULO_TROCAR_FOTO,
  TEXTO_FOTO_OPCIONAL,
  TEXTO_FOTO_SAI_AO_SALVAR,
  TEXTO_PREPARANDO_FOTO,
  TEXTO_SEM_FOTO,
} from "@/lib/estoque/textos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { ImagemDoEsmalte } from "./foto-do-esmalte";
import type { FotoDaFolha } from "./usar-foto-do-material";

export type CampoFotoDoMaterialProps = {
  // "novo-material" ou "editar-material" — o prefixo dos ids, dos `data-testid` e do id do erro.
  prefixo: string;
  foto: FotoDaFolha;
  // O id da foto que o material já tem; nulo em "Novo material" e em quem não tem foto.
  fotoIdGuardada: string | null;
  // Escolher, tirar ou desfazer: a folha limpa o erro da foto.
  aoMudar: () => void;
  erro: { campo: CampoDoMaterial; mensagem: string } | null;
  registrarCampo: (campo: CampoDoMaterial) => (elemento: HTMLElement | null) => void;
  desabilitado?: boolean;
};

// "Foto (opcional)" (quick 261221-mri, D-14/D-15) — só com a categoria Esmalte, no fim das folhas de material. Nada
// vai ao servidor daqui: a escolha fica na folha e segue junto com o material. O erro volta para baixo do campo no
// molde das folhas (`data-testid="material-erro"` com `data-campo`).
export function CampoFotoDoMaterial({
  prefixo,
  foto,
  fotoIdGuardada,
  aoMudar,
  erro,
  registrarCampo,
  desabilitado = false,
}: CampoFotoDoMaterialProps) {
  const { estado, preparando } = foto;
  const comErro = erro?.campo === "foto";
  const ocupado = desabilitado || preparando;
  const mostraGuardada = estado.acao === "manter" && fotoIdGuardada !== null;
  const temFotoNaTela = estado.acao === "trocar" || mostraGuardada;
  const idCampo = `${prefixo}-foto`;
  const idDica = `${prefixo}-foto-dica`;

  return (
    <div role="group" aria-labelledby={`${prefixo}-foto-titulo`} className="flex flex-col gap-2" data-testid={idCampo}>
      <p id={`${prefixo}-foto-titulo`} className="text-corpo text-tinta font-semibold">
        {ROTULO_FOTO_DO_MATERIAL}{" "}
        <span className="text-apoio text-tinta-fraca font-normal">{TEXTO_FOTO_OPCIONAL}</span>
      </p>
      <p id={idDica} className="text-apoio text-tinta-fraca">
        {DICA_FOTO_DO_MATERIAL}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cn(
            "bg-superficie-2 text-nav text-tinta-media grid size-18 shrink-0 place-items-center overflow-hidden rounded-full border text-center",
            temFotoNaTela ? "border-borda" : "border-borda-forte border-dashed",
          )}
        >
          {estado.acao === "trocar" ? (
            // Prévia local (`blob:`) do que vai ser enviado — nada foi gravado ainda.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={estado.previa}
              alt=""
              width={72}
              height={72}
              data-testid={`${prefixo}-foto-previa`}
              className="size-full object-cover"
            />
          ) : mostraGuardada ? (
            <ImagemDoEsmalte key={fotoIdGuardada} fotoId={fotoIdGuardada} compacta />
          ) : (
            TEXTO_SEM_FOTO
          )}
        </span>
        <label
          htmlFor={`${idCampo}-entrada`}
          className={cn(
            "border-borda-forte text-corpo text-tinta focus-within:ring-ring inline-flex min-h-[44px] cursor-pointer items-center rounded-md border px-4 font-semibold focus-within:ring-2",
            ocupado && "pointer-events-none opacity-50",
          )}
        >
          {preparando ? TEXTO_PREPARANDO_FOTO : temFotoNaTela ? ROTULO_TROCAR_FOTO : ROTULO_ADICIONAR_FOTO}
          <input
            id={`${idCampo}-entrada`}
            ref={registrarCampo("foto")}
            type="file"
            accept="image/*"
            data-testid={`${idCampo}-entrada`}
            // Só `preparando` o desliga: enquanto a folha grava, o rótulo não recebe toque e o `onChange` ignora — um
            // campo desligado não receberia o foco quando a recusa da foto volta.
            disabled={preparando}
            aria-describedby={comErro ? `${idDica} ${prefixo}-erro-foto` : idDica}
            aria-invalid={comErro}
            onChange={(evento) => {
              const arquivo = evento.target.files?.[0];
              if (arquivo && !ocupado) {
                aoMudar();
                void foto.escolher(arquivo);
              }
              evento.target.value = "";
            }}
            className="sr-only"
          />
        </label>
        {temFotoNaTela ? (
          <Button
            type="button"
            variant="ghost"
            data-testid={`${idCampo}-tirar`}
            disabled={ocupado}
            onClick={() => {
              aoMudar();
              foto.tirar();
            }}
            className="text-corpo min-h-[44px] px-3"
          >
            {ROTULO_TIRAR_FOTO}
          </Button>
        ) : null}
        {estado.acao === "tirar" ? (
          <>
            <span role="status" data-testid={`${idCampo}-sai`} className="text-apoio text-tinta-media">
              {TEXTO_FOTO_SAI_AO_SALVAR}
            </span>
            <Button
              type="button"
              variant="ghost"
              data-testid={`${idCampo}-desfazer`}
              disabled={ocupado}
              onClick={foto.desfazer}
              className="text-corpo min-h-[44px] px-3"
            >
              {ROTULO_DESFAZER}
            </Button>
          </>
        ) : null}
      </div>
      {comErro ? (
        <p
          id={`${prefixo}-erro-foto`}
          role="alert"
          data-testid="material-erro"
          data-campo="foto"
          className="text-apoio text-erro"
        >
          {erro.mensagem}
        </p>
      ) : null}
    </div>
  );
}
