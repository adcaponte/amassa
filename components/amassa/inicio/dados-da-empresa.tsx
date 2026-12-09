import { MARCA } from "@/conteudo/marca";

// Os dados cadastrais da empresa no canto de cima do Início (quick 261209-fxm, pedido do Theo em
// 09/12/2026): texto puro, sem edição e sem botão — selecionar e copiar é o uso todo. Tudo vem de
// `MARCA` (a guarda `marca-fonte-unica` proíbe o nome escrito à mão fora de `conteudo/marca.ts`).
// `<address>` porque é o contato de quem é dono da página; `not-italic` desfaz o itálico padrão.
export function DadosDaEmpresa() {
  const { empresa } = MARCA;

  return (
    <address
      data-testid="inicio-dados-da-empresa"
      className="text-apoio text-muted-foreground not-italic select-text md:text-right"
    >
      <span className="block font-medium text-foreground">{MARCA.nomeEmFrase}</span>
      <span className="block">{empresa.razaoSocial}</span>
      <span className="block">CNPJ - {empresa.cnpj}</span>
      <span className="block">IE - {empresa.inscricaoEstadual}</span>
      <span className="block">{MARCA.email}</span>
      <span className="block">{empresa.endereco}</span>
      <span className="block">{empresa.cepECidade}</span>
    </address>
  );
}
