import { MARCA } from "@/conteudo/marca";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { listarIndicacoesDaGestao, tiposUsados } from "@/lib/indicacoes/consultas";
import { GestaoDasIndicacoes } from "@/components/amassa/indicacoes/lista-da-gestao";

// `/gestao/indicacoes` (quick 261215-0og; briefing §5 e o protótipo, vista "Gestão"): os links da página pública
// `/indicacoes` — a lista na ordem do site, com os números do topo, subir/descer, "Mostrar no site" e Editar, e a
// folha de criar/editar. Item do menu lateral logo depois de Portfólio (no celular, pelo Início; nunca na barra de
// baixo). `exigirUsuario()` é a primeira instrução.
export default async function PaginaIndicacoes() {
  await exigirUsuario();
  const [indicacoes, tipos] = await Promise.all([listarIndicacoesDaGestao(), tiposUsados()]);

  return <GestaoDasIndicacoes indicacoes={indicacoes} tiposUsados={tipos} dominio={MARCA.dominio} />;
}
