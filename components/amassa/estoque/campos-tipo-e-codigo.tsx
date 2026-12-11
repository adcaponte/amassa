"use client";

import type { CampoDoMaterial } from "@/lib/estoque/esquemas";
import {
  DICA_CODIGO_DO_MATERIAL,
  DICA_TIPO_DO_MATERIAL,
  ROTULO_CODIGO_DO_MATERIAL,
  ROTULO_SEM_TIPO,
  ROTULO_TIPO_DO_MATERIAL,
} from "@/lib/estoque/textos";
import { LIMITE_DO_CODIGO, ROTULO_DO_TIPO, TIPOS_DE_MATERIAL, type TipoMaterial } from "@/lib/estoque/tipo-material";
import { Input } from "@/components/ui/input";

export type CamposTipoECodigoProps = {
  // "novo-material" ou "editar-material" — o prefixo dos ids, dos `data-testid` e do id do erro.
  prefixo: string;
  tipo: TipoMaterial | "";
  aoMudarTipo: (valor: TipoMaterial | "") => void;
  codigo: string;
  aoMudarCodigo: (valor: string) => void;
  erro: { campo: CampoDoMaterial; mensagem: string } | null;
  registrarCampo: (campo: CampoDoMaterial) => (elemento: HTMLElement | null) => void;
  desabilitado?: boolean;
};

const CLASSE_DO_SELETOR =
  "border-input bg-superficie text-corpo text-tinta min-h-[44px] w-full rounded-md border px-3 focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none";

// Tipo e código do material (quick 261211-0fm, esmaltação — entrega 1), lado a lado a partir de
// 480px: o tipo num `select` nativo (Sem tipo · Argila · Esmalte · Reagente · Insumo) e o código num
// campo curto que já mostra em maiúsculas o que vai ser gravado (o servidor normaliza de novo — isto
// é só conveniência). O erro de cada um volta para baixo dele, no mesmo molde das folhas de material
// (`data-testid="material-erro"` com `data-campo`).
export function CamposTipoECodigo({
  prefixo,
  tipo,
  aoMudarTipo,
  codigo,
  aoMudarCodigo,
  erro,
  registrarCampo,
  desabilitado = false,
}: CamposTipoECodigoProps) {
  function mensagemDe(campo: CampoDoMaterial) {
    if (erro?.campo !== campo) {
      return null;
    }
    return (
      <p
        id={`${prefixo}-erro-${campo}`}
        role="alert"
        data-testid="material-erro"
        data-campo={campo}
        className="text-apoio text-erro"
      >
        {erro.mensagem}
      </p>
    );
  }

  function descritoPor(dica: string, campo: CampoDoMaterial) {
    return erro?.campo === campo ? `${dica} ${prefixo}-erro-${campo}` : dica;
  }

  return (
    <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${prefixo}-tipo`} className="text-corpo text-tinta font-semibold">
          {ROTULO_TIPO_DO_MATERIAL}
        </label>
        <p id={`${prefixo}-tipo-dica`} className="text-apoio text-tinta-fraca">
          {DICA_TIPO_DO_MATERIAL}
        </p>
        <select
          id={`${prefixo}-tipo`}
          ref={registrarCampo("tipo")}
          data-testid={`${prefixo}-tipo`}
          aria-describedby={descritoPor(`${prefixo}-tipo-dica`, "tipo")}
          aria-invalid={erro?.campo === "tipo"}
          disabled={desabilitado}
          value={tipo}
          onChange={(evento) => aoMudarTipo(evento.target.value as TipoMaterial | "")}
          className={CLASSE_DO_SELETOR}
        >
          <option value="">{ROTULO_SEM_TIPO}</option>
          {TIPOS_DE_MATERIAL.map((valor) => (
            <option key={valor} value={valor}>
              {ROTULO_DO_TIPO[valor]}
            </option>
          ))}
        </select>
        {mensagemDe("tipo")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${prefixo}-codigo`} className="text-corpo text-tinta font-semibold">
          {ROTULO_CODIGO_DO_MATERIAL}
        </label>
        <p id={`${prefixo}-codigo-dica`} className="text-apoio text-tinta-fraca">
          {DICA_CODIGO_DO_MATERIAL}
        </p>
        <Input
          id={`${prefixo}-codigo`}
          ref={registrarCampo("codigo")}
          data-testid={`${prefixo}-codigo`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          // Uma folga sobre o limite: "b 07" cabe enquanto se digita; o servidor tira o espaço.
          maxLength={LIMITE_DO_CODIGO + 4}
          aria-describedby={descritoPor(`${prefixo}-codigo-dica`, "codigo")}
          aria-invalid={erro?.campo === "codigo"}
          disabled={desabilitado}
          value={codigo}
          onChange={(evento) => aoMudarCodigo(evento.target.value.toUpperCase())}
          className="text-corpo md:text-corpo min-h-[44px] font-mono tracking-wider uppercase"
        />
        {mensagemDe("codigo")}
      </div>
    </div>
  );
}
