"use client";

import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CONTEUDO_SITE } from "@/conteudo/site";

// O visor da foto ampliada do portfólio (pedido do Theo no chat, 13/12/2026: "pode ser na mesma página, só abre
// uma tela com a foto grande, que a pessoa pode dar zoom"). Antes a foto abria a imagem crua numa aba nova.
//
// `<dialog>` nativo com `showModal()`: o navegador prende o foco dentro, o Esc fecha e o fundo fica inerte.
// Zoom: pinça com dois dedos, roda do mouse, toque/clique duplo (alterna 1× ↔ 2,5×) e os botões + e −.
// Com zoom, arrastar move a foto; sem zoom, deslizar para o lado troca de foto. Setas do teclado também trocam.

export type FotoDoVisor = { id: string; src: string; alt: string; legenda: string | null };

const ESCALA_MINIMA = 1;
const ESCALA_MAXIMA = 4;
const ESCALA_DO_TOQUE_DUPLO = 2.5;
const DESLIZE_MINIMO_PX = 50;

type Ponto = { x: number; y: number };

function limitar(valor: number, minimo: number, maximo: number) {
  return Math.min(maximo, Math.max(minimo, valor));
}

export function VisorDeFotos({
  fotos,
  indice,
  aoMudar,
  aoFechar,
}: {
  fotos: FotoDoVisor[];
  indice: number | null;
  aoMudar: (indice: number) => void;
  aoFechar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);
  const [desloc, setDesloc] = useState<Ponto>({ x: 0, y: 0 });
  const [emGesto, setEmGesto] = useState(false);

  // Gestos: os dedos/ponteiros ativos, o começo da pinça e do arrasto, e o último toque (para o toque duplo).
  const ponteiros = useRef(new Map<number, Ponto>());
  const pinca = useRef<{ distancia: number; escala: number } | null>(null);
  const arrasto = useRef<{ inicio: Ponto; desloc: Ponto; moveu: boolean } | null>(null);
  const ultimoToque = useRef(0);

  const aberto = indice !== null;
  const foto = indice !== null ? fotos[indice] : null;
  const total = fotos.length;

  const zerarZoom = useCallback(() => {
    setEscala(1);
    setDesloc({ x: 0, y: 0 });
  }, []);

  // Abre e fecha o `<dialog>` acompanhando o estado; trava a rolagem da página por trás.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) {
      el.showModal();
      const antes = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = antes;
      };
    }
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const irPara = useCallback(
    (passo: number) => {
      if (indice === null || total < 2) return;
      // Trocou de foto: volta ao tamanho inteiro.
      zerarZoom();
      aoMudar((indice + passo + total) % total);
    },
    [indice, total, aoMudar, zerarZoom],
  );

  // Mantém a foto dentro do palco: com zoom, não deixa arrastar para fora da borda.
  const limitarDesloc = useCallback((p: Ponto, s: number): Ponto => {
    const el = palco.current;
    if (!el || s <= 1) return { x: 0, y: 0 };
    const folgaX = ((s - 1) * el.clientWidth) / 2;
    const folgaY = ((s - 1) * el.clientHeight) / 2;
    return { x: limitar(p.x, -folgaX, folgaX), y: limitar(p.y, -folgaY, folgaY) };
  }, []);

  const mudarEscala = useCallback(
    (nova: number) => {
      const s = limitar(nova, ESCALA_MINIMA, ESCALA_MAXIMA);
      setEscala(s);
      setDesloc((d) => limitarDesloc(d, s));
    },
    [limitarDesloc],
  );

  const fechar = useCallback(() => {
    zerarZoom();
    aoFechar();
  }, [zerarZoom, aoFechar]);

  function aoTeclar(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") irPara(1);
    else if (e.key === "ArrowLeft") irPara(-1);
    else if (e.key === "+" || e.key === "=") mudarEscala(escala + 0.5);
    else if (e.key === "-") mudarEscala(escala - 0.5);
    else return;
    e.preventDefault();
  }

  function distancia() {
    const [a, b] = [...ponteiros.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function aoApertar(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setEmGesto(true);
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ponteiros.current.size === 2) {
      pinca.current = { distancia: distancia(), escala };
      arrasto.current = null;
    } else if (ponteiros.current.size === 1) {
      arrasto.current = { inicio: { x: e.clientX, y: e.clientY }, desloc, moveu: false };
    }
  }

  function aoMover(e: React.PointerEvent) {
    if (!ponteiros.current.has(e.pointerId)) return;
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinca.current && ponteiros.current.size === 2) {
      mudarEscala((pinca.current.escala * distancia()) / pinca.current.distancia);
      return;
    }
    const a = arrasto.current;
    if (!a) return;
    const dx = e.clientX - a.inicio.x;
    const dy = e.clientY - a.inicio.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) a.moveu = true;
    if (escala > 1) setDesloc(limitarDesloc({ x: a.desloc.x + dx, y: a.desloc.y + dy }, escala));
  }

  function aoSoltar(e: React.PointerEvent) {
    ponteiros.current.delete(e.pointerId);
    if (ponteiros.current.size === 0) setEmGesto(false);
    if (ponteiros.current.size < 2) pinca.current = null;
    const a = arrasto.current;
    if (!a || ponteiros.current.size > 0) return;
    arrasto.current = null;
    const dx = e.clientX - a.inicio.x;
    // Sem zoom, deslizar para o lado troca de foto.
    if (escala === 1 && Math.abs(dx) > DESLIZE_MINIMO_PX) {
      irPara(dx < 0 ? 1 : -1);
      return;
    }
    if (a.moveu) return;
    // Toque duplo alterna entre o tamanho inteiro e o zoom.
    const agora = Date.now();
    if (agora - ultimoToque.current < 300) {
      ultimoToque.current = 0;
      if (escala > 1) zerarZoom();
      else mudarEscala(ESCALA_DO_TOQUE_DUPLO);
    } else {
      ultimoToque.current = agora;
    }
  }

  function aoRolar(e: React.WheelEvent) {
    mudarEscala(escala * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
  }

  const t = CONTEUDO_SITE.portfolio.visor;
  const botao =
    "flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40";

  return (
    <dialog
      ref={dialogo}
      aria-label={t.rotulo}
      data-testid="portfolio-visor"
      onClose={fechar}
      onKeyDown={aoTeclar}
      // Clique no fundo escuro (fora da foto e dos botões) fecha.
      onClick={(e) => {
        if (e.target === e.currentTarget) fechar();
      }}
      className="m-0 h-dvh max-h-none w-dvw max-w-none bg-black p-0 text-white backdrop:bg-black/80"
    >
      {foto ? (
        <div className="flex h-full w-full flex-col">
          <div className="flex items-center justify-between gap-2 p-2">
            <span className="px-2 text-sm text-white/80" data-testid="portfolio-visor-contador">
              {total > 1 ? t.contador((indice ?? 0) + 1, total) : null}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={botao}
                aria-label={t.afastar}
                disabled={escala <= ESCALA_MINIMA}
                onClick={() => (escala - 0.5 <= 1 ? zerarZoom() : mudarEscala(escala - 0.5))}
              >
                <Minus aria-hidden className="h-5 w-5" />
              </button>
              <button
                type="button"
                className={botao}
                aria-label={t.aproximar}
                disabled={escala >= ESCALA_MAXIMA}
                onClick={() => mudarEscala(escala + 0.5)}
              >
                <Plus aria-hidden className="h-5 w-5" />
              </button>
              <button
                type="button"
                className={botao}
                aria-label={t.fechar}
                data-testid="portfolio-visor-fechar"
                onClick={fechar}
              >
                <X aria-hidden className="h-6 w-6" />
              </button>
            </div>
          </div>

          <div
            ref={palco}
            className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
            onPointerDown={aoApertar}
            onPointerMove={aoMover}
            onPointerUp={aoSoltar}
            onPointerCancel={aoSoltar}
            onWheel={aoRolar}
            style={{ cursor: escala > 1 ? "grab" : "zoom-in" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={foto.id}
              data-testid="portfolio-visor-foto"
              src={foto.src}
              alt={foto.alt}
              draggable={false}
              className="absolute inset-0 m-auto max-h-full max-w-full object-contain"
              style={{
                transform: `translate(${desloc.x}px, ${desloc.y}px) scale(${escala})`,
                transition: emGesto ? "none" : "transform 150ms ease-out",
              }}
            />
            {total > 1 ? (
              <>
                <button
                  type="button"
                  className={`${botao} absolute top-1/2 left-2 -translate-y-1/2`}
                  aria-label={t.anterior}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => irPara(-1)}
                >
                  <ChevronLeft aria-hidden className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  className={`${botao} absolute top-1/2 right-2 -translate-y-1/2`}
                  aria-label={t.proxima}
                  data-testid="portfolio-visor-proxima"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => irPara(1)}
                >
                  <ChevronRight aria-hidden className="h-6 w-6" />
                </button>
              </>
            ) : null}
          </div>

          {foto.legenda ? (
            <p className="p-3 text-center text-sm text-white/90 [overflow-wrap:anywhere]">{foto.legenda}</p>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
