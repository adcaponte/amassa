import type { CartaoDeLogin } from "@/lib/logins/cartoes";
import { lerLoginsDoInicio } from "@/lib/logins/consultas";
import { FRASE_ERRO_LOGINS, TITULO_DO_BLOCO_LOGINS, TITULO_ERRO, TITULO_LOGINS } from "@/lib/logins/textos";
import { EstadoErro } from "@/components/amassa/estado-erro";

import { BlocoDoInicio } from "./bloco-do-inicio";
import { CartoesDeLogin } from "./cartoes-de-login";
import { DadosDaEmpresa } from "./dados-da-empresa";
import { TentarDeNovo } from "./tentar-de-novo";

// O sexto bloco do Início, "Informações e logins" (quick 261209-fxm, 09/12/2026 — o pedido do Theo em
// duas mensagens; a segunda substituiu o bloco do canto de cima da primeira). Um bloco DUPLO no molde
// de `BlocoAnotacoes`: os dados da empresa numa coluna e os cartões de login na outra; empilhadas
// abaixo de 1024 px, lado a lado a partir dele. Ocupa as duas colunas da grade a partir de 768 px.
//
// Server Component `async` com `try` próprio SÓ para os logins: os dados da empresa vêm de `MARCA` e
// não dependem do banco — aparecem sempre. A leitura dos logins falha na janela entre o `implantar` e o
// `db:migrate` da 0032 (Roteiro 26): o erro, com "Tentar de novo", fica só na coluna dos logins.
export async function BlocoInformacoesELogins() {
  let cartoes: CartaoDeLogin[] | null = null;
  try {
    cartoes = await lerLoginsDoInicio();
  } catch (erro) {
    console.error("Falha ao carregar os logins no Início:", erro);
  }

  return (
    <BlocoDoInicio titulo={TITULO_DO_BLOCO_LOGINS} dataTestId="inicio-bloco-logins" className="md:col-span-2">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <DadosDaEmpresa />

        <div data-testid="inicio-logins-coluna" className="flex min-w-0 flex-col gap-2">
          {cartoes !== null ? (
            <CartoesDeLogin cartoes={cartoes} />
          ) : (
            <>
              <h3 className="text-apoio text-muted-foreground font-semibold tracking-[0.05em] uppercase">
                {TITULO_LOGINS}
              </h3>
              <EstadoErro
                titulo={TITULO_ERRO}
                corpo={FRASE_ERRO_LOGINS}
                acao={<TentarDeNovo />}
                dataTestId="inicio-logins-erro"
              />
            </>
          )}
        </div>
      </div>
    </BlocoDoInicio>
  );
}
