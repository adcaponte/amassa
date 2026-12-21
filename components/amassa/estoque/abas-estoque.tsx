"use client";

import Link from "next/link";

import type { AbaDoEstoque } from "@/lib/estoque/abas";
import {
  ROTULO_ABA_DESTINO,
  ROTULO_ABA_ESMALTES,
  ROTULO_ABA_HISTORICO,
  ROTULO_ABA_SALDOS,
  ROTULO_BARRA_DE_ABAS,
} from "@/lib/estoque/textos";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";

// As três abas do protótipo do Estoque (D-11), na ordem dele, e a quarta, Esmaltes (quick 261221-mri,
// 21/12/2026). Rótulos fixos e curtos (UI · long-text · E12).
const ABAS: readonly { valor: AbaDoEstoque; rotulo: string }[] = [
  { valor: "saldos", rotulo: ROTULO_ABA_SALDOS },
  { valor: "historico", rotulo: ROTULO_ABA_HISTORICO },
  { valor: "destino", rotulo: ROTULO_ABA_DESTINO },
  { valor: "esmaltes", rotulo: ROTULO_ABA_ESMALTES },
];

// Cópia estrutural de `financeiro/abas-financeiro.tsx`: pílulas NEUTRAS (UI-D1 — o terracota da
// tela é do "Registrar movimentação"; a aba marcada é `bg-background font-semibold shadow-sm`, nunca
// a cor de ação), papel de lista de abas com o nome "Ver", cada aba um `<Link>` de verdade para a
// MESMA rota com `?aba=` — navegação que o botão de voltar do navegador entende.
//
// Quatro abas (quick 261221-mri): grade 2 × 2 até 420px, uma linha de quatro acima, com no máximo 560px. Quando
// eram três, a 320px cada pílula tinha ~88px numa linha só; com quatro, seriam ~64px e "Histórico" não caberia.
// `min-w-0` + `break-words`: um rótulo pode quebrar em duas linhas; nunca reticências, nunca rolagem horizontal
// (regra da 04.4). 44px de alvo. Peso 400
// desmarcada e 600 marcada (UI-SPEC §Typography: o 500 do protótipo não entra) — o estado nunca
// depende só da cor.
const CLASSE_DA_PILULA =
  "text-corpo flex min-h-[44px] min-w-0 items-center justify-center rounded-sm p-1 text-center break-words transition-colors";

export function AbasEstoque({ abaAtual }: { abaAtual: AbaDoEstoque }) {
  return (
    <div
      role="tablist"
      aria-label={ROTULO_BARRA_DE_ABAS}
      data-testid="estoque-abas"
      className="bg-muted mx-6 grid max-w-[560px] grid-cols-2 gap-1 rounded-md p-1 min-[421px]:grid-cols-4 md:mx-8"
    >
      {ABAS.map((aba) => {
        const selecionada = aba.valor === abaAtual;
        return (
          <Link
            key={aba.valor}
            href={rotaDeGestao(`/estoque?aba=${aba.valor}`)}
            role="tab"
            aria-selected={selecionada}
            data-testid={`estoque-aba-${aba.valor}`}
            className={cn(
              CLASSE_DA_PILULA,
              selecionada
                ? "bg-background text-foreground font-semibold shadow-sm"
                : "text-muted-foreground hover:text-foreground font-normal",
            )}
          >
            {aba.rotulo}
          </Link>
        );
      })}
    </div>
  );
}
