import { test, expect, type Page } from "@playwright/test";

import { fichaEventoNoBanco, semearFichaEvento, semearMaterialDeAula } from "./apoio/semear-fichas";

// As fichas de evento da Agenda (quick 261211-fa2, entrega 1 de 4; decisões do Theo no chat em
// 11/12/2026): a aba "Fichas", o editor com os dois modelos de preço (D-04), o material do Estoque pelo
// custo médio de agora (D-05), os outros custos (D-06), a taxa estimada (D-08) e o resultado ao vivo
// (D-07); arquivar, desarquivar e apagar com confirmação. Cada teste semeia o PRÓPRIO material (100 c/un)
// e as PRÓPRIAS fichas — nada depende de a lista estar vazia. Valores em reais casados com `\s` (o Intl
// separa "R$" do número com espaço não separável). Nomes com `[e2e]`.

async function fazerLogin(page: Page) {
  await page.goto("/gestao/login");
  await page.getByLabel("E-mail").fill(process.env.E2E_EMAIL_TESTE ?? "");
  await page.getByLabel("Senha").fill(process.env.E2E_SENHA_TESTE ?? "");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/gestao$/);
}

function nomeUnico(rotulo: string): string {
  const sufixo = `${test.info().project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return `[e2e] ${rotulo} ${sufixo}`;
}

const URL_DA_FICHA = /\/gestao\/agenda\/fichas\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

async function escolherMaterial(page: Page, itemId: string, nome: string) {
  await page.getByTestId("ficha-mais-material").click();
  const seletor = page.getByTestId("seletor-material");
  await expect(seletor).toBeVisible();
  await seletor.getByTestId("seletor-busca").fill(nome);
  await seletor.locator(`[data-testid="seletor-linha"][data-item-id="${itemId}"]`).click();
  await expect(seletor).toBeHidden();
}

// Espera a linha nova existir (nunca `.last()` antes dela) e confere cada campo depois de preencher.
async function acrescentarCusto(page: Page, descricao: string, valor: string, base: "evento" | "pessoa") {
  const linhas = page.getByTestId("ficha-custo");
  const antes = await linhas.count();
  await page.getByTestId("ficha-mais-custo").click();
  await expect(linhas).toHaveCount(antes + 1);
  const custo = linhas.nth(antes);
  await expect(custo.getByTestId("ficha-custo-descricao")).toBeFocused();
  await custo.getByTestId("ficha-custo-descricao").fill(descricao);
  await custo.getByTestId("ficha-custo-valor").fill(valor);
  await custo.getByTestId(`ficha-custo-base-${base}`).click();
  await expect(custo.getByTestId("ficha-custo-descricao")).toHaveValue(descricao);
  await expect(custo.getByTestId("ficha-custo-valor")).toHaveValue(valor);
  await expect(custo.getByTestId(`ficha-custo-base-${base}`)).toHaveAttribute("aria-checked", "true");
}

function idDaUrl(page: Page): string {
  const achado = URL_DA_FICHA.exec(new URL(page.url()).pathname);
  if (!achado) {
    throw new Error(`A URL não é a de uma ficha: ${page.url()}`);
  }
  return achado[1];
}

test.describe("fichas de evento", () => {
  test("(a) por pessoa + material do Estoque + professora por evento + cartão: o painel lotado, o ponto de equilíbrio e a linha de 2 pessoas negativa; salvar leva à ficha e o cartão mostra a sobra", async ({
    page,
  }) => {
    const nome = nomeUnico("Aula de aquarela");
    const nomeMaterial = nomeUnico("Papel de aula");
    const itemId = await semearMaterialDeAula(nomeMaterial);
    await fazerLogin(page);

    await page.goto("/gestao/agenda?aba=fichas");
    // O fallback do Suspense e as abas com o contador podem estar os dois no DOM: só a visível conta.
    const abas = page.locator(`[data-testid="abas-da-agenda"] >> visible=true`).first();
    await expect(abas.getByTestId("aba-fichas")).toHaveAttribute("aria-selected", "true");
    await page.getByRole("link", { name: "Nova ficha" }).first().click();
    await expect(page).toHaveURL(/\/gestao\/agenda\/fichas\/nova$/);

    await page.getByTestId("ficha-nome").fill(nome);
    await page.getByTestId("ficha-tipo-aula_avulsa").click();
    await page.getByTestId("ficha-vagas").fill("10");
    await page.getByTestId("ficha-preco-pessoa").fill("90,00");

    await escolherMaterial(page, itemId, nomeMaterial);
    const linha = page.locator(`[data-testid="ficha-material"][data-item-id="${itemId}"]`);
    await linha.getByTestId("ficha-material-quantidade").fill("2");
    await expect(linha.getByTestId("ficha-material-custo")).toHaveText(/R\$\s2,00 por pessoa/);

    await acrescentarCusto(page, "Professora convidada", "300,00", "evento");
    await page.getByTestId("ficha-meio-cartao").click();

    const painel = page.getByTestId("resultado-ficha");
    await expect(painel.getByTestId("resultado-lotado")).toHaveText("Com 10 pessoas (lotado)");
    await expect(painel.getByTestId("resultado-receita")).toHaveText(/R\$\s900,00/);
    await expect(painel.getByTestId("resultado-material")).toHaveText(/R\$\s20,00/);
    await expect(painel.getByTestId("resultado-taxa")).toHaveText(/R\$\s31,50/);
    await expect(painel.getByTestId("resultado-sobra")).toHaveText(/R\$\s548,50/);
    await expect(painel.getByTestId("resultado-sobra-por-pessoa")).toHaveText(/R\$\s54,85/);
    await expect(painel.getByTestId("resultado-margem")).toHaveText("60,94%");
    await expect(painel.getByTestId("resultado-se-paga")).toHaveText("Se paga a partir de 4 pessoas");
    const duasPessoas = painel.locator('[data-testid="resultado-tabela-linha"][data-pessoas="2"]');
    await expect(duasPessoas.getByTestId("resultado-tabela-sobra")).toHaveText(/-R\$\s130,30/);

    await page.getByTestId("salvar-ficha").click();
    await expect(page).toHaveURL(URL_DA_FICHA);
    const gravada = await fichaEventoNoBanco(idDaUrl(page));
    expect(gravada).toEqual({ existe: true, modelo: "por_pessoa", arquivada: false, materiais: 1, custos: 1 });
    // A página da ficha salva mostra a mesma conta.
    await expect(page.getByTestId("resultado-sobra")).toHaveText(/R\$\s548,50/);

    await page.goto("/gestao/agenda?aba=fichas");
    const cartao = page.getByTestId("fichas-ativas").getByTestId("cartao-ficha").filter({ hasText: nome });
    await expect(cartao.getByTestId("cartao-ficha-sobra")).toHaveText(
      /Sobra com 10 pessoas: R\$\s548,50 · margem 60,94%/,
    );
  });

  test("(b) pacote até 8 + por pessoa a mais, deslocamento por evento, monitora por pessoa, Pix: lotado com 12, tabela 2…12; salvar", async ({
    page,
  }) => {
    const nome = nomeUnico("Pacote de oficina");
    await fazerLogin(page);

    await page.goto("/gestao/agenda/fichas/nova");
    await page.getByTestId("ficha-nome").fill(nome);
    await page.getByTestId("ficha-tipo-oficina").click();
    await page.getByTestId("ficha-vagas").fill("12");
    await page.getByTestId("ficha-modelo-pacote").click();
    await page.getByTestId("ficha-pacote").fill("600,00");
    await page.getByTestId("ficha-pacote-ate").fill("8");
    await page.getByTestId("ficha-extra").fill("50,00");
    await acrescentarCusto(page, "Deslocamento", "120,00", "evento");
    await acrescentarCusto(page, "Monitora", "15,00", "pessoa");
    await page.getByTestId("ficha-meio-pix").click();

    const painel = page.getByTestId("resultado-ficha");
    await expect(painel.getByTestId("resultado-lotado")).toHaveText("Com 12 pessoas (lotado)");
    await expect(painel.getByTestId("resultado-receita")).toHaveText(/R\$\s800,00/);
    await expect(painel.getByTestId("resultado-taxa")).toHaveText(/R\$\s0,00/);
    await expect(painel.getByTestId("resultado-sobra")).toHaveText(/R\$\s500,00/);
    await expect(painel.getByTestId("resultado-sobra-por-pessoa")).toHaveText(/R\$\s41,67/);
    await expect(painel.getByTestId("resultado-margem")).toHaveText("62,5%");
    const pessoasDaTabela = await painel
      .getByTestId("resultado-tabela-linha")
      .evaluateAll((linhas) => linhas.map((linha) => linha.getAttribute("data-pessoas")));
    expect(pessoasDaTabela).toEqual(["2", "4", "6", "8", "10", "12"]);

    await page.getByTestId("salvar-ficha").click();
    await expect(page).toHaveURL(URL_DA_FICHA);
    const gravada = await fichaEventoNoBanco(idDaUrl(page));
    expect(gravada).toEqual({ existe: true, modelo: "pacote", arquivada: false, materiais: 0, custos: 2 });
  });

  test("(c) arquivar tira da lista principal (vai para Arquivadas), desarquivar devolve; apagar diz o que some e a ficha some", async ({
    page,
  }) => {
    const nome = nomeUnico("Ficha para arquivar");
    const itemId = await semearMaterialDeAula(nomeUnico("Material da ficha"));
    const fichaId = await semearFichaEvento({ nome, itemId });
    await fazerLogin(page);

    await page.goto(`/gestao/agenda/fichas/${fichaId}`);
    await page.getByTestId("arquivar-ficha").click();
    await expect(page.getByTestId("ficha-arquivada")).toBeVisible();
    expect((await fichaEventoNoBanco(fichaId)).arquivada).toBe(true);

    await page.goto("/gestao/agenda?aba=fichas");
    await expect(page.getByTestId("lista-fichas")).toBeVisible();
    await expect(page.locator(`[data-testid="fichas-ativas"] [data-ficha-id="${fichaId}"]`)).toHaveCount(0);
    const arquivadas = page.getByTestId("fichas-arquivadas");
    await arquivadas.locator("summary").click();
    await arquivadas.locator(`[data-ficha-id="${fichaId}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/gestao/agenda/fichas/${fichaId}$`));

    await page.getByTestId("desarquivar-ficha").click();
    await expect(page.getByTestId("ficha-arquivada")).toBeHidden();
    await expect(page.getByTestId("arquivar-ficha")).toBeVisible();
    await page.goto("/gestao/agenda?aba=fichas");
    await expect(page.locator(`[data-testid="fichas-ativas"] [data-ficha-id="${fichaId}"]`)).toBeVisible();

    await page.goto(`/gestao/agenda/fichas/${fichaId}`);
    await page.getByTestId("apagar-ficha").click();
    const confirmacao = page.getByTestId("confirmar-apagar-ficha");
    await expect(confirmacao).toContainText(`Apagar a ficha “${nome}”?`);
    await expect(confirmacao).toContainText("Somem junto 1 material e 1 outro custo. Isso não se desfaz");
    await confirmacao.getByTestId("confirmar-apagar-ficha-sim").click();
    await expect(page).toHaveURL(/\/gestao\/agenda\?aba=fichas$/);
    await expect(page.locator(`[data-ficha-id="${fichaId}"]`)).toHaveCount(0);
    expect(await fichaEventoNoBanco(fichaId)).toEqual({
      existe: false,
      modelo: null,
      arquivada: false,
      materiais: 0,
      custos: 0,
    });
  });
});
