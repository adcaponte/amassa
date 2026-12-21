"use client";

import type { SaldoDoItem } from "@/lib/estoque/consultas";
import { ROTULO_TEM, SEM_CODIGO } from "@/lib/estoque/textos";
import { ROTULO_UNIDADE } from "@/lib/cadastros/catalogo";

import { formatarMilesimos } from "./cartao-saldo";
import { FotoDoEsmalte } from "./foto-do-esmalte";

// A aba Esmaltes (quick 261221-mri): por ora, a grade simples — círculo, nome, código e "Tem".
export function AbaEsmaltes({ esmaltes }: { esmaltes: readonly SaldoDoItem[] }) {
  return (
    <div className="px-6 py-8 md:px-8">
      <ul className="grid grid-cols-2 gap-3 min-[700px]:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
        {esmaltes.map((esmalte) => (
          <li
            key={esmalte.id}
            data-testid="esmalte-cartao"
            data-item-id={esmalte.id}
            className="bg-superficie border-borda flex min-w-0 flex-col gap-2 rounded-lg border p-3"
          >
            <FotoDoEsmalte
              itemId={esmalte.id}
              nome={esmalte.nome}
              fotoId={esmalte.fotoId}
              className="mx-auto w-full max-w-40"
            />
            <p className="text-corpo text-tinta font-semibold break-words">{esmalte.nome}</p>
            <p className="text-apoio text-tinta-media">{esmalte.codigo ?? SEM_CODIGO}</p>
            <p className="text-apoio text-tinta">
              {ROTULO_TEM} {formatarMilesimos(esmalte.saldoMilesimos)} {ROTULO_UNIDADE[esmalte.unidade]}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
