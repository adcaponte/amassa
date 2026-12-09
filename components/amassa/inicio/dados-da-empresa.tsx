import { MARCA } from "@/conteudo/marca";
import { linhasDaEmpresa, textoParaCopiarTudo } from "@/lib/inicio/dados-da-empresa";
import {
  ARIA_COPIAR_TUDO,
  ROTULO_COPIAR_TUDO,
  TITULO_DADOS_DA_EMPRESA,
  TOAST_EMPRESA_COPIADA,
  TOAST_EMPRESA_NAO_COPIADA,
  ariaCopiarDaEmpresa,
} from "@/lib/logins/textos";

import { BotaoCopiarIcone } from "./botao-copiar-icone";

// A coluna "Dados da empresa" da seção "Informações e logins" do Início (quick 261209-fxm, 09/12/2026 —
// a segunda versão do pedido do Theo; até então eram um bloco só-leitura no canto de cima do Início).
// Server Component sem estado: não depende do banco, aparece sempre — inclusive quando a coluna dos
// logins ao lado falha. Cada linha tem um copiar só-ícone que leva SÓ o valor dela (no CNPJ e no IE,
// sem o prefixo); embaixo, o "Copiar tudo" leva as sete linhas como aparecem, uma por linha.
//
// Tudo vem de `MARCA` (a guarda `marca-fonte-unica` proíbe o nome e o e-mail escritos à mão fora de
// `conteudo/marca.ts`); quem monta as linhas é o módulo puro `lib/inicio/dados-da-empresa.ts`.
export function DadosDaEmpresa() {
  const linhas = linhasDaEmpresa(MARCA);

  return (
    <section data-testid="inicio-dados-da-empresa" className="flex min-w-0 flex-col gap-2">
      <h3 className="text-apoio text-muted-foreground font-semibold tracking-[0.05em] uppercase">
        {TITULO_DADOS_DA_EMPRESA}
      </h3>
      <ul className="flex flex-col">
        {linhas.map((linha) => (
          <li
            key={linha.chave}
            data-testid="inicio-empresa-linha"
            data-chave={linha.chave}
            className="flex min-w-0 items-center justify-between gap-2"
          >
            <span className="text-corpo text-foreground min-w-0 select-text [overflow-wrap:anywhere]">
              {linha.texto}
            </span>
            <BotaoCopiarIcone valor={linha.valor} rotuloAcessivel={ariaCopiarDaEmpresa(linha.rotulo)} />
          </li>
        ))}
      </ul>
      <div>
        <BotaoCopiarIcone
          valor={textoParaCopiarTudo(linhas)}
          rotuloAcessivel={ARIA_COPIAR_TUDO}
          rotuloVisivel={ROTULO_COPIAR_TUDO}
          avisoAoCopiar={TOAST_EMPRESA_COPIADA}
          avisoSeFalhar={TOAST_EMPRESA_NAO_COPIADA}
          dataTestId="inicio-empresa-copiar-tudo"
        />
      </div>
    </section>
  );
}
