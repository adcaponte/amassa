// Módulo puro da coluna "Dados da empresa" da seção "Informações e logins" do Início (quick 261209-fxm,
// 09/12/2026). Sem import: recebe o objeto da marca como parâmetro (quem chama passa `MARCA`), para o
// teste poder dar outro. Nenhum valor escrito aqui — a guarda `marca-fonte-unica` proíbe.
//
// Sete linhas. `texto` é o que aparece (CNPJ e IE com o prefixo, como o Theo escreveu); `valor` é o
// que o copiar da linha leva (só o número no CNPJ e no IE). O "Copiar tudo" leva os sete `texto`,
// uma linha cada — inclusive a do nome, para o texto colado num cadastro ficar completo (Claude's
// Discretion do CONTEXT).

export type DadosDaMarca = {
  nomeEmFrase: string;
  email: string;
  empresa: {
    razaoSocial: string;
    cnpj: string;
    inscricaoEstadual: string;
    endereco: string;
    cepECidade: string;
  };
};

export type ChaveDaLinhaDaEmpresa = "nome" | "razaoSocial" | "cnpj" | "ie" | "email" | "endereco" | "cepECidade";

export type LinhaDaEmpresa = {
  chave: ChaveDaLinhaDaEmpresa;
  // Vai no `aria-label` do copiar ("Copiar CNPJ", "Copiar razão social").
  rotulo: string;
  valor: string;
  texto: string;
};

export function linhasDaEmpresa(marca: DadosDaMarca): LinhaDaEmpresa[] {
  const { empresa } = marca;
  return [
    { chave: "nome", rotulo: "nome", valor: marca.nomeEmFrase, texto: marca.nomeEmFrase },
    { chave: "razaoSocial", rotulo: "razão social", valor: empresa.razaoSocial, texto: empresa.razaoSocial },
    { chave: "cnpj", rotulo: "CNPJ", valor: empresa.cnpj, texto: `CNPJ - ${empresa.cnpj}` },
    { chave: "ie", rotulo: "IE", valor: empresa.inscricaoEstadual, texto: `IE - ${empresa.inscricaoEstadual}` },
    { chave: "email", rotulo: "e-mail", valor: marca.email, texto: marca.email },
    { chave: "endereco", rotulo: "endereço", valor: empresa.endereco, texto: empresa.endereco },
    { chave: "cepECidade", rotulo: "CEP e cidade", valor: empresa.cepECidade, texto: empresa.cepECidade },
  ];
}

export function textoParaCopiarTudo(linhas: readonly LinhaDaEmpresa[]): string {
  return linhas.map((linha) => linha.texto).join("\n");
}
