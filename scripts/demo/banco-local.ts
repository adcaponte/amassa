// Guarda do semeador de demonstração (quick 261210-we2): o `npm run semear-demo` só pode tocar um
// banco NESTA máquina. Módulo puro — nenhum import, nenhuma conexão — para o teste unitário provar a
// regra sem banco (`tests/unit/demo-banco-local.test.ts`).
//
// Local = o host da URL é `localhost`, `127.0.0.1` ou `::1`. Qualquer outra coisa (o nome de um
// serviço do compose, um IP de rede, um domínio, uma URL que nem se lê) é recusada: a dúvida conta
// como produção.

const HOSTS_LOCAIS = new Set(["localhost", "127.0.0.1", "::1"]);

// O host da URL do banco, em minúsculas e sem colchetes do IPv6; `null` se a URL não se lê.
export function hostDoBanco(url: string | undefined): string | null {
  if (!url) {
    return null;
  }
  try {
    const endereco = new URL(url);
    if (endereco.protocol !== "postgres:" && endereco.protocol !== "postgresql:") {
      return null;
    }
    const host = endereco.hostname.toLowerCase().replace(/^\[(.*)\]$/, "$1");
    return host === "" ? null : host;
  } catch {
    return null;
  }
}

export function ehBancoLocal(url: string | undefined): boolean {
  const host = hostDoBanco(url);
  return host !== null && HOSTS_LOCAIS.has(host);
}

// `host:porta/banco` para a mensagem — nunca usuário nem senha.
export function destinoSemCredenciais(url: string | undefined): string {
  if (!url) {
    return "(DATABASE_URL vazia)";
  }
  try {
    const endereco = new URL(url);
    return `${endereco.hostname}:${endereco.port || "5432"}${endereco.pathname}`;
  } catch {
    return "(DATABASE_URL que não se lê como URL)";
  }
}
