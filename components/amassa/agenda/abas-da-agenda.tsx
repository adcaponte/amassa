"use client";

import { Fragment, useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { abaDaAgendaDaUrl, type AbaDaAgenda } from "@/lib/agenda/abas";
import {
  ARIA_PARTES_DA_AGENDA,
  ROTULO_ABA_AGENDA,
  ROTULO_ABA_FICHAS,
  ROTULO_ABA_NUMEROS,
  ROTULO_ABA_PESSOAS,
  ROTULO_ABA_SITE,
  rotuloDaAbaReceber,
} from "@/lib/agenda/textos";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";

// As seis abas (UI-D1, completa no plano 15; "Fichas" desde a quick 261211-fa2, 11/12/2026): Agenda ·
// Pessoas · Receber (+ " · {N}" quando há o que receber; até 05/10/2026 "A receber") | Fichas · No site ·
// Números. Abaixo de 768px elas quebram em 3 + 3 com o espaçador `basis-full md:hidden` entre a terceira e
// a quarta (antes de "Fichas"; até 11/12/2026 eram 3 + 2, com o espaçador antes de "No site") — o mesmo
// mecanismo de `abas-financeiro.tsx`/`sub-abas-cadastros.tsx`; a partir de 768px, uma fileira
// (`md:max-w-2xl`: com seis abas, `md:max-w-xl` daria (576 − 8 − 5 × 4) ÷ 6 ≈ 91 px por aba, e "Receber · 44"
// mede 98 px; em 672 px cada aba tem ≈ 107 px).
// Nunca rolagem lateral: cada aba quebra o próprio rótulo, nunca a página.
//
// D-12 (Fase 06.5): "Receber · {N}" cabe numa linha a 375 px (a primeira fileira continua com três abas) até N = 99. Medido com a Inter da casa a
// 16px: o pior caso de dois dígitos ("Receber · 44") tem 98,0 px, e a aba tem 103,7 px
// ((327 − 8 − 2 × 4) ÷ 3). Com `p-1` sobravam 95,7 px de texto e "Receber · 20" (97,2) já quebrava em
// duas linhas; com `px-0.5` sobram 99,7. Por isso o recuo lateral da aba é 2px; o vertical continua 4px.
const ABAS: readonly { valor: AbaDaAgenda; rotulo: (quantosAReceber: number) => string; href: string }[] = [
  { valor: "agenda", rotulo: () => ROTULO_ABA_AGENDA, href: rotaDeGestao("/agenda") },
  { valor: "pessoas", rotulo: () => ROTULO_ABA_PESSOAS, href: rotaDeGestao("/agenda?aba=pessoas") },
  { valor: "receber", rotulo: rotuloDaAbaReceber, href: rotaDeGestao("/agenda?aba=receber") },
  { valor: "fichas", rotulo: () => ROTULO_ABA_FICHAS, href: rotaDeGestao("/agenda?aba=fichas") },
  { valor: "site", rotulo: () => ROTULO_ABA_SITE, href: rotaDeGestao("/agenda?aba=site") },
  { valor: "numeros", rotulo: () => ROTULO_ABA_NUMEROS, href: rotaDeGestao("/agenda?aba=numeros") },
];

const CLASSE_DA_ABA =
  "text-corpo flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-sm px-0.5 py-1 text-center font-medium break-words transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none";

export type AbasDaAgendaProps = {
  // A página passa a aba que ela leu da URL; o `loading.tsx` não recebe a URL e deixa sem — aí a aba
  // vem do endereço atual.
  abaAtual?: AbaDaAgenda;
  // Quantas cobranças estão em "Receber" (UI E15·zero-one-many): 0 ou ausente → "Receber" sem
  // contador. A página lê no servidor, num `Suspense` próprio — as abas aparecem sem esperar a conta.
  quantosAReceber?: number;
};

// As abas da Agenda (05-UI-SPEC.md §"Página /gestao/agenda", item 2; UI-D1): `tablist` "Partes da
// Agenda", NEUTRAS no molde de `abas-financeiro.tsx` (`bg-muted p-1 rounded-md`, a marcada
// `bg-background font-semibold shadow-sm`) — nunca terracota: o terracota da tela é do "+ Lançar na
// agenda". Cada aba é um `<Link>` com `?aba=` — trocar de aba é navegação de página (o voltar do
// navegador volta à aba anterior) e mostra o esqueleto do `loading.tsx`. Setas, Home e End movem o
// foco entre as abas; Enter segue o link.
export function AbasDaAgenda({ abaAtual, quantosAReceber = 0 }: AbasDaAgendaProps) {
  const parametros = useSearchParams();
  const marcada = abaAtual ?? abaDaAgendaDaUrl(parametros.get("aba") ?? undefined);
  const elementos = useRef<Partial<Record<AbaDaAgenda, HTMLAnchorElement | null>>>({});

  function aoTeclar(evento: KeyboardEvent<HTMLDivElement>) {
    const focada = ABAS.findIndex((aba) => elementos.current[aba.valor] === document.activeElement);
    const atual = focada === -1 ? ABAS.findIndex((aba) => aba.valor === marcada) : focada;
    let destino: number | null = null;
    if (evento.key === "ArrowRight" || evento.key === "ArrowDown") {
      destino = (atual + 1) % ABAS.length;
    } else if (evento.key === "ArrowLeft" || evento.key === "ArrowUp") {
      destino = (atual - 1 + ABAS.length) % ABAS.length;
    } else if (evento.key === "Home") {
      destino = 0;
    } else if (evento.key === "End") {
      destino = ABAS.length - 1;
    }
    if (destino === null) {
      return;
    }
    evento.preventDefault();
    elementos.current[ABAS[destino].valor]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={ARIA_PARTES_DA_AGENDA}
      data-testid="abas-da-agenda"
      onKeyDown={aoTeclar}
      className="mx-6 flex flex-wrap gap-1 rounded-md bg-muted p-1 md:mx-8 md:max-w-2xl"
    >
      {ABAS.map((aba) => {
        const selecionada = aba.valor === marcada;
        const link = (
          <Link
            key={aba.valor}
            ref={(elemento) => {
              elementos.current[aba.valor] = elemento;
            }}
            href={aba.href}
            role="tab"
            aria-selected={selecionada}
            tabIndex={selecionada ? 0 : -1}
            data-testid={`aba-${aba.valor}`}
            className={cn(
              CLASSE_DA_ABA,
              selecionada
                ? "bg-background text-foreground font-semibold shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {aba.rotulo(quantosAReceber)}
          </Link>
        );
        // 3 + 3 abaixo de 768px: o espaçador força "Fichas" a abrir a segunda fileira.
        return aba.valor === "fichas" ? (
          <Fragment key={aba.valor}>
            <span aria-hidden="true" data-testid="abas-espacador" className="basis-full md:hidden" />
            {link}
          </Fragment>
        ) : (
          link
        );
      })}
    </div>
  );
}
