"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { toast } from "sonner";

import { editarLegendaDaFoto, usarFotoComoCapaDoAlbum } from "@/lib/portfolio/acoes";
import type { FotoDoAlbum as Foto } from "@/lib/portfolio/consultas";
import { LEGENDA_MAXIMO } from "@/lib/portfolio/esquemas";
import { dataCurta } from "@/lib/portfolio/regras";
import {
  altDaFotoNaGestao,
  PLACEHOLDER_LEGENDA,
  ROTULO_ADICIONAR_LEGENDA,
  ROTULO_CANCELAR,
  ROTULO_CAPA,
  ROTULO_EDITAR_LEGENDA,
  ROTULO_SALVANDO,
  ROTULO_SALVAR,
  ROTULO_USAR_COMO_CAPA,
  TOAST_CAPA_DEFINIDA,
  TOAST_LEGENDA_SALVA,
} from "@/lib/portfolio/textos";
import { urlDaFotoDoPortfolio } from "@/lib/portfolio/urls";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { ConfirmarRemoverFotoDoAlbum } from "./confirmar-remover-foto-do-album";

// Uma foto na página do álbum (quick 261213-2vu, D-05/D-06): a imagem (abre inteira em nova aba), a data da
// foto, a legenda editável (molde `observacao-da-foto-na-linha.tsx`), o selo "Capa" ou "Usar como capa" e
// "Remover" (com confirmação). Cada foto é um Client Component com o próprio estado de edição.
export function FotoDoAlbum({ tituloDoAlbum, foto, ehCapa }: { tituloDoAlbum: string; foto: Foto; ehCapa: boolean }) {
  const router = useRouter();
  const idCampo = useId();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(foto.legenda ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvarLegenda() {
    setOcupado(true);
    setErro(null);
    try {
      const resposta = await editarLegendaDaFoto({ fotoId: foto.id, legenda: texto });
      if (!resposta.ok) {
        setErro(resposta.erro);
        return;
      }
      setEditando(false);
      toast.success(TOAST_LEGENDA_SALVA);
      router.refresh();
    } catch {
      setErro("Não deu para salvar. Confira a conexão e tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function usarComoCapa() {
    setOcupado(true);
    try {
      const resposta = await usarFotoComoCapaDoAlbum({ fotoId: foto.id });
      if (!resposta.ok) {
        toast.error(resposta.erro);
        return;
      }
      toast.success(TOAST_CAPA_DEFINIDA);
      router.refresh();
    } catch {
      toast.error("Não deu para trocar a capa. Confira a conexão e tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <li data-testid="portfolio-foto" data-foto-id={foto.id} className="flex flex-col gap-1">
      <a
        href={urlDaFotoDoPortfolio(foto.id)}
        target="_blank"
        rel="noopener"
        className="focus-visible:ring-ring relative block rounded-md focus-visible:ring-2 focus-visible:outline-none"
      >
        {/* `<img>` puro: a rota autenticada já serve a foto tratada (até 1600 px). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={urlDaFotoDoPortfolio(foto.id)}
          alt={altDaFotoNaGestao(tituloDoAlbum, foto.legenda)}
          width={foto.larguraPx ?? undefined}
          height={foto.alturaPx ?? undefined}
          loading="lazy"
          className="border-borda bg-superficie-2 aspect-square w-full overflow-hidden rounded-md border object-cover"
        />
        {ehCapa ? (
          <span
            data-testid="portfolio-foto-capa"
            className="bg-superficie text-tinta text-apoio absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold shadow"
          >
            <Star aria-hidden="true" className="size-3.5" />
            {ROTULO_CAPA}
          </span>
        ) : null}
      </a>
      <div className="flex items-center justify-between gap-1">
        <p className="text-apoio text-tinta-fraca tabular-nums">{dataCurta(foto.dataDaFoto)}</p>
        <div className="flex items-center">
          {!ehCapa ? (
            <Button
              type="button"
              variant="ghost"
              data-testid="portfolio-foto-usar-como-capa"
              aria-label={ROTULO_USAR_COMO_CAPA}
              title={ROTULO_USAR_COMO_CAPA}
              disabled={ocupado}
              onClick={() => void usarComoCapa()}
              className="text-acento min-h-[44px] min-w-[44px]"
            >
              <Star aria-hidden="true" className="size-5" />
            </Button>
          ) : null}
          <ConfirmarRemoverFotoDoAlbum fotoId={foto.id} />
        </div>
      </div>

      {!editando ? (
        <div className="flex flex-col gap-1">
          {foto.legenda ? (
            <p data-testid="portfolio-foto-legenda" className="text-apoio text-tinta whitespace-pre-line [overflow-wrap:anywhere]">
              {foto.legenda}
            </p>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            data-testid="portfolio-foto-editar-legenda"
            onClick={() => {
              setTexto(foto.legenda ?? "");
              setEditando(true);
            }}
            className="text-apoio text-acento min-h-[44px] justify-start px-1 font-semibold underline underline-offset-2"
          >
            {foto.legenda ? ROTULO_EDITAR_LEGENDA : ROTULO_ADICIONAR_LEGENDA}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor={idCampo} className="sr-only">
            {ROTULO_EDITAR_LEGENDA}
          </label>
          <Textarea
            id={idCampo}
            data-testid="portfolio-foto-legenda-campo"
            value={texto}
            maxLength={LEGENDA_MAXIMO}
            disabled={ocupado}
            placeholder={PLACEHOLDER_LEGENDA}
            onChange={(evento) => setTexto(evento.target.value)}
            className="min-h-[88px] text-base md:text-base"
            autoFocus
          />
          {erro ? (
            <p role="alert" className="text-apoio text-erro">
              {erro}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              data-testid="portfolio-foto-legenda-salvar"
              disabled={ocupado}
              onClick={() => void salvarLegenda()}
              className="min-h-[44px]"
            >
              {ocupado ? ROTULO_SALVANDO : ROTULO_SALVAR}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={ocupado}
              onClick={() => {
                setTexto(foto.legenda ?? "");
                setErro(null);
                setEditando(false);
              }}
              className="min-h-[44px]"
            >
              {ROTULO_CANCELAR}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
