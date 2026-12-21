import { listarEsmaltes, type EsmalteDaAba } from "@/lib/estoque/consultas-esmaltes";
import {
  CORPO_ESMALTES_VAZIO,
  FRASE_ERRO_CARREGAR_ESMALTES,
  TITULO_ERRO,
  TITULO_ESMALTES_VAZIO,
} from "@/lib/estoque/textos";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { EstadoErro } from "@/components/amassa/estado-erro";
import { EstadoVazio } from "@/components/amassa/estado-vazio";
import { TentarDeNovo } from "@/components/amassa/inicio/tentar-de-novo";

import { AbaEsmaltes } from "./aba-esmaltes";
import { BotaoNovoMaterial } from "./barra-acao-fixa";

// A seção da aba Esmaltes — Server Component `async`, dentro do próprio `Suspense` da página (molde de
// `secao-historico.tsx`): a leitura num `try`/`catch`; a falha vai para o log e a tela mostra o `EstadoErro` com
// "Tentar de novo". Quem entra e de onde vêm os números: `listarEsmaltes`.
export async function SecaoEsmaltes() {
  let esmaltes: EsmalteDaAba[];
  try {
    esmaltes = await listarEsmaltes({ hoje: hojeEmBrasilia(new Date()) });
  } catch (erro) {
    console.error("Falha ao carregar os esmaltes do Estoque:", erro);
    return (
      <EstadoErro
        titulo={TITULO_ERRO}
        corpo={FRASE_ERRO_CARREGAR_ESMALTES}
        acao={<TentarDeNovo />}
        dataTestId="esmaltes-erro"
      />
    );
  }

  if (esmaltes.length === 0) {
    return (
      <EstadoVazio
        titulo={TITULO_ESMALTES_VAZIO}
        corpo={CORPO_ESMALTES_VAZIO}
        testId="esmaltes-vazio"
        botao={<BotaoNovoMaterial destaque />}
      />
    );
  }

  return <AbaEsmaltes esmaltes={esmaltes} />;
}
