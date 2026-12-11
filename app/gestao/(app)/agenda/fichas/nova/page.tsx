import { Suspense } from "react";

import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { ROTULO_VOLTAR_FICHAS, TITULO_NOVA_FICHA } from "@/lib/agenda/textos-fichas";
import { obterTaxaDoCartao } from "@/lib/cadastros/consultas";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { CarregadorDoSeletor } from "@/components/amassa/estoque/carregador-do-seletor";
import { ProvedorDoEstoque } from "@/components/amassa/estoque/provedor-estoque";
import { EditorFichaEvento } from "@/components/amassa/agenda/editor-ficha-evento";

// `/gestao/agenda/fichas/nova` (quick 261211-fa2): o editor vazio. A lista do Estoque (custo médio de
// cada material, D-05) chega pelo `ProvedorDoEstoque` + `CarregadorDoSeletor`, como na semana da Agenda —
// o formulário aparece já, e o painel mostra o esqueleto nos valores até ela chegar. A taxa do cartão
// (D-08) é lida aqui. `exigirUsuario()` é a primeira instrução.
export default async function PaginaNovaFicha() {
  await exigirUsuario();
  const taxaCartaoPontosBase = await obterTaxaDoCartao();

  return (
    <>
      <CabecalhoPagina
        titulo={TITULO_NOVA_FICHA}
        voltar={{ href: rotaDeGestao("/agenda?aba=fichas"), rotulo: ROTULO_VOLTAR_FICHAS }}
      />
      <ProvedorDoEstoque>
        <Suspense fallback={null}>
          <CarregadorDoSeletor />
        </Suspense>
        <EditorFichaEvento ficha={null} taxaCartaoPontosBase={taxaCartaoPontosBase} />
      </ProvedorDoEstoque>
    </>
  );
}
