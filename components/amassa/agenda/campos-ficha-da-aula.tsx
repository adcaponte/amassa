"use client";

import Link from "next/link";

import type { FichaResumida } from "@/lib/agenda/evento-pela-ficha";
import {
  DICA_FICHA_DE_PACOTE_NA_AULA,
  DICA_USAR_UMA_FICHA,
  FRASE_FICHAS_NAO_CARREGARAM,
  PLACEHOLDER_TEMA,
  ROTULO_IR_PARA_FICHAS,
  ROTULO_SEM_FICHA,
  ROTULO_TEMA,
  ROTULO_USAR_UMA_FICHA,
} from "@/lib/agenda/textos-fichas";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";

import { CampoDeTexto, CLASSE_DO_CAMPO_DA_AGENDA, type CampoControlado } from "./campos-turma";

// O `<select>` nativo com a cara dos campos da Agenda (16px, 44px, borda do `Input`): no celular abre a roda
// do sistema, que é o seletor mais confortável com a mão suja.
export const CLASSE_DO_SELECT_DA_AGENDA = cn(
  CLASSE_DO_CAMPO_DA_AGENDA,
  "border-input bg-transparent w-full rounded-md border px-3 py-2 shadow-xs",
  "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none",
  "aria-invalid:border-destructive",
);

export type CampoFicha = {
  // A lista já filtrada para este tipo de lançamento; `null` = não deu para carregar.
  fichas: readonly FichaResumida[] | null;
  // Fichas ativas que existem mas não servem aqui (só a aula mostra a explicação do pacote).
  haFichasForaDaLista?: boolean;
  fichaId: string;
  aoEscolher: (ficha: FichaResumida | null) => void;
  erro?: string;
  registrar: (elemento: HTMLElement | null) => void;
  // A frase de "nenhuma ficha" deste tipo de lançamento.
  fraseNenhuma: string;
};

// "Usar uma ficha" (quick 261211-guo, D-01, DP-12): "Sem ficha" + as fichas que servem. Escolher preenche
// os campos (quem decide o que preencher é a folha); os campos continuam editáveis. A conta do dia (a cópia)
// é feita no servidor ao lançar — daqui sai só o id.
export function CampoUsarFicha({ campo, dica }: { campo: CampoFicha; dica?: string }) {
  const idDoErro = campo.erro === undefined ? undefined : "lancar-erro-fichaId";
  return (
    <div className="flex w-full min-w-0 flex-col gap-2" data-testid="campo-usar-ficha">
      <label htmlFor="lancar-ficha" className="text-apoio text-tinta font-semibold">
        {ROTULO_USAR_UMA_FICHA}
      </label>
      {campo.fichas === null ? (
        <p role="status" data-testid="lancar-fichas-erro" className="text-apoio text-atencao">
          {FRASE_FICHAS_NAO_CARREGARAM}
        </p>
      ) : campo.fichas.length === 0 ? (
        <p data-testid="lancar-fichas-vazio" className="text-apoio text-tinta-fraca">
          {campo.fraseNenhuma}{" "}
          <Link
            href={rotaDeGestao("/agenda?aba=fichas")}
            className="text-acento inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4"
          >
            {ROTULO_IR_PARA_FICHAS}
          </Link>
        </p>
      ) : (
        <>
          <select
            id="lancar-ficha"
            ref={campo.registrar}
            data-testid="lancar-ficha"
            value={campo.fichaId}
            aria-describedby={[dica === undefined ? null : "lancar-ficha-dica", idDoErro].filter(Boolean).join(" ") || undefined}
            aria-invalid={campo.erro !== undefined}
            onChange={(evento) => {
              const id = evento.target.value;
              campo.aoEscolher(campo.fichas?.find((ficha) => ficha.id === id) ?? null);
            }}
            className={CLASSE_DO_SELECT_DA_AGENDA}
          >
            <option value="">{ROTULO_SEM_FICHA}</option>
            {campo.fichas.map((ficha) => (
              <option key={ficha.id} value={ficha.id}>
                {ficha.nome}
              </option>
            ))}
          </select>
          {dica === undefined ? null : (
            <p id="lancar-ficha-dica" className="text-apoio text-tinta-fraca">
              {dica}
            </p>
          )}
        </>
      )}
      {campo.erro === undefined ? null : (
        <p id="lancar-erro-fichaId" role="alert" data-testid="lancar-erro-fichaId" className="text-apoio text-erro">
          {campo.erro}
        </p>
      )}
    </div>
  );
}

export type CamposFichaDaAulaProps = {
  ficha: CampoFicha;
  tema: CampoControlado;
};

// O bloco da aula avulsa (D-01, D-02): "Usar uma ficha" e o "Tema". A explicação do pacote (DP-05) aparece
// quando existe ficha ativa de aula/oficina com preço de pacote — ela não entra na lista.
export function CamposFichaDaAula({ ficha, tema }: CamposFichaDaAulaProps) {
  const dica = ficha.haFichasForaDaLista ? `${DICA_USAR_UMA_FICHA} ${DICA_FICHA_DE_PACOTE_NA_AULA}` : DICA_USAR_UMA_FICHA;
  return (
    <>
      <CampoUsarFicha campo={ficha} dica={dica} />
      <CampoDeTexto
        chave="tema"
        id="lancar-tema"
        testId="lancar-tema"
        rotulo={ROTULO_TEMA}
        placeholder={PLACEHOLDER_TEMA}
        larguraTotal
        campo={tema}
      />
    </>
  );
}
