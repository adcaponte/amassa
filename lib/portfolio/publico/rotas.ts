// Os endereços PÚBLICOS do portfólio (quick 261213-2vu, D-08) num lugar só. Puro, sem import da gestão:
// o site (`components/site/portfolio/`, `app/previa/portfolio/`) e as ações da gestão (o `revalidatePath`)
// montam por aqui.
//
// O portfólio mora na PRÉVIA enquanto a raiz mostra a tela em construção (quick 261123-w5l). Quando o site
// completo voltar para a raiz (comentário do topo de `app/page.tsx`), muda só esta constante — e a pasta
// `app/previa/portfolio/` vai para `app/portfolio/`.
import { SEGMENTO_DA_SECAO, type TipoDeAlbum } from "../regras";

export {
  agruparFotosPorMes,
  albumComFotoMaisNova,
  capaDoAlbum,
  cartoesVisiveisDoPortfolio,
  dataCurta,
  ehGaleriaFixa,
  ordenarAlbunsDaSecao,
  ordenarFotosDoAlbum,
  ROTULO_DA_SECAO,
  TIPOS_DE_ALBUM,
  type TipoDeAlbum,
} from "../regras";

export const INICIO_DO_SITE = "/previa";
export const PREFIXO_PUBLICO_DO_PORTFOLIO = "/previa/portfolio";

export function hrefDoPortfolioPublico(): string {
  return PREFIXO_PUBLICO_DO_PORTFOLIO;
}

export function hrefDaSecaoPublica(tipo: TipoDeAlbum): string {
  return `${PREFIXO_PUBLICO_DO_PORTFOLIO}/${SEGMENTO_DA_SECAO[tipo]}`;
}

// Oficina e aula têm página por álbum (pelo uuid: o site está noindex, slug fica para a volta à raiz);
// Pinturas e Peças são a própria seção.
export function hrefDoAlbumPublico(tipo: TipoDeAlbum, id: string): string {
  if (tipo === "pinturas" || tipo === "pecas") return hrefDaSecaoPublica(tipo);
  return `${hrefDaSecaoPublica(tipo)}/${id}`;
}

// O byte público (D-09): fora de `/gestao`, serve só foto de álbum com "Mostrar no site" ligado.
export function urlDaFotoPublica(fotoId: string): string {
  return `/api/portfolio/fotos/${fotoId}`;
}
