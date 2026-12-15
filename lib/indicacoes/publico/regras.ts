// O que o SITE usa da regra das indicações (quick 261215-0og) — reexportado de `../regras` para a cerca
// `tests/unit/site-isolamento.test.ts` ("components/site/ só importa de @/lib/indicacoes/publico/"). O resto do
// módulo (tipos do formulário, ordem da gestão, números do topo) fica fora do alcance direto do site.
export {
  FILTRO_TODOS,
  gruposDaPagina,
  inicialDoNome,
  reconhecerLoja,
  relDoLink,
  tiposDoFiltro,
  type FiltroDaPagina,
  type GrupoDaPagina,
  type IndicacaoPublica,
} from "../regras";
