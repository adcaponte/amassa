import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { listarCombinacoes } from "@/lib/combinacoes/consultas";
import {
  CORPO_VAZIO_COMBINACOES,
  TITULO_COMBINACOES,
  TITULO_VAZIO_COMBINACOES,
} from "@/lib/combinacoes/textos";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { EstadoVazio } from "@/components/amassa/estado-vazio";
import { GradeDeCombinacoes } from "@/components/amassa/combinacoes/grade-de-combinacoes";

// `/gestao/combinacoes` (quick 261211-1tx, esmaltação — entrega 3): a grade de todas as combinações argila +
// esmalte que já têm ficha (nasce na primeira foto de uma linha do plano). Cada card mostra a capa (a
// marcada; senão a mais recente), o código e os nomes — sem contagem de peças nem estimativa (Theo). Vazio
// explica como a ficha nasce. `exigirUsuario()` é a primeira instrução.
export default async function PaginaCombinacoes() {
  await exigirUsuario();
  const combinacoes = await listarCombinacoes();

  return (
    <>
      <CabecalhoPagina titulo={TITULO_COMBINACOES} />
      {combinacoes.length === 0 ? (
        <EstadoVazio
          titulo={TITULO_VAZIO_COMBINACOES}
          corpo={CORPO_VAZIO_COMBINACOES}
          testId="combinacoes-vazio"
        />
      ) : (
        <GradeDeCombinacoes combinacoes={combinacoes} />
      )}
    </>
  );
}
