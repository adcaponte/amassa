import { Suspense } from "react";
import { notFound } from "next/navigation";

import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { idDaUrl } from "@/lib/agenda/abas";
import { obterFichaEvento } from "@/lib/agenda/consultas-fichas";
import { ROTULO_VOLTAR_FICHAS } from "@/lib/agenda/textos-fichas";
import { obterTaxaDoCartao } from "@/lib/cadastros/consultas";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { CarregadorDoSeletor } from "@/components/amassa/estoque/carregador-do-seletor";
import { ProvedorDoEstoque } from "@/components/amassa/estoque/provedor-estoque";
import { EditorFichaEvento } from "@/components/amassa/agenda/editor-ficha-evento";

// `/gestao/agenda/fichas/[id]` (quick 261211-fa2): o editor de uma ficha existente, com "Arquivar" /
// "Desarquivar" e "Apagar". Id malformado ou que não existe → `notFound()`; a leitura que falha cai no
// `error.tsx` das fichas. `exigirUsuario()` é a primeira instrução.
export default async function PaginaFichaEvento({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario();
  const { id: bruto } = await params;
  const id = idDaUrl(bruto);
  if (id === null) {
    notFound();
  }
  const [ficha, taxaCartaoPontosBase] = await Promise.all([obterFichaEvento(id), obterTaxaDoCartao()]);
  if (!ficha) {
    notFound();
  }

  return (
    <>
      <CabecalhoPagina
        titulo={ficha.nome}
        voltar={{ href: rotaDeGestao("/agenda?aba=fichas"), rotulo: ROTULO_VOLTAR_FICHAS }}
      />
      <ProvedorDoEstoque>
        <Suspense fallback={null}>
          <CarregadorDoSeletor />
        </Suspense>
        {/* `key`: depois de salvar, o `router.refresh()` traz a ficha gravada; o editor renasce com ela. */}
        <EditorFichaEvento key={ficha.id} ficha={ficha} taxaCartaoPontosBase={taxaCartaoPontosBase} />
      </ProvedorDoEstoque>
    </>
  );
}
