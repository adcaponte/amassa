"use client";

import type { CampoDoMaterial } from "@/lib/estoque/esquemas";
import { DICA_CODIGO_DO_MATERIAL, ROTULO_CODIGO_DO_MATERIAL } from "@/lib/estoque/textos";
import { LIMITE_DO_CODIGO } from "@/lib/estoque/categoria-de-material";
import { Input } from "@/components/ui/input";

export type CampoCodigoDoMaterialProps = {
  // "novo-material" ou "editar-material" — o prefixo dos ids, dos `data-testid` e do id do erro.
  prefixo: string;
  codigo: string;
  aoMudarCodigo: (valor: string) => void;
  erro: { campo: CampoDoMaterial; mensagem: string } | null;
  registrarCampo: (campo: CampoDoMaterial) => (elemento: HTMLElement | null) => void;
  desabilitado?: boolean;
};

// O código do material (quick 261211-0fm, esmaltação — entrega 1): opcional, um campo curto que já
// mostra em maiúsculas o que vai ser gravado (o servidor normaliza de novo — isto é só conveniência). O
// erro volta para baixo dele, no mesmo molde das folhas de material (`data-testid="material-erro"` com
// `data-campo`). O "Tipo" que ficava ao lado saiu na quick 261211-cj7: argila e esmalte são categorias
// de compra ("Argila", "Esmalte" — 0036).
export function CampoCodigoDoMaterial({
  prefixo,
  codigo,
  aoMudarCodigo,
  erro,
  registrarCampo,
  desabilitado = false,
}: CampoCodigoDoMaterialProps) {
  const comErro = erro?.campo === "codigo";
  const dica = `${prefixo}-codigo-dica`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${prefixo}-codigo`} className="text-corpo text-tinta font-semibold">
        {ROTULO_CODIGO_DO_MATERIAL}
      </label>
      <p id={dica} className="text-apoio text-tinta-fraca">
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
        aria-describedby={comErro ? `${dica} ${prefixo}-erro-codigo` : dica}
        aria-invalid={comErro}
        disabled={desabilitado}
        value={codigo}
        onChange={(evento) => aoMudarCodigo(evento.target.value.toUpperCase())}
        className="text-corpo md:text-corpo min-h-[44px] font-mono tracking-wider uppercase min-[480px]:max-w-[12rem]"
      />
      {comErro ? (
        <p
          id={`${prefixo}-erro-codigo`}
          role="alert"
          data-testid="material-erro"
          data-campo="codigo"
          className="text-apoio text-erro"
        >
          {erro.mensagem}
        </p>
      ) : null}
    </div>
  );
}
