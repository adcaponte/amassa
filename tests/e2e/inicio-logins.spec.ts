import { test, expect, type Page } from "@playwright/test";

import { MARCA } from "@/conteudo/marca";
import { linhasDaEmpresa } from "@/lib/inicio/dados-da-empresa";

import { medirCaixa } from "./apoio/medir-caixa";
import { semearFornecedor } from "./apoio/semear-fornecedores";

// A seção "Informações e logins" do Início (quick 261209-fxm, 09/12/2026): os dados da empresa com um
// copiar por linha e um "Copiar tudo"; os cartões de login — os fornecedores ATIVOS com Site ou Login
// e os logins avulsos, que se adicionam, editam e removem ali (com confirmação). Nenhum campo de senha.
//
// Nenhum teste aqui afirma condição global do banco: nomes únicos com o nome do projeto, contagem só
// pelo próprio nome. O vazio global ("nenhum login") está no `@vazio-global` de `inicio.spec.ts`.
// Sites no domínio reservado `example.com` — o repositório é público.

async function fazerLogin(page: Page) {
  await page.goto("/gestao/login");
  await page.getByLabel("E-mail").fill(process.env.E2E_EMAIL_TESTE ?? "");
  await page.getByLabel("Senha").fill(process.env.E2E_SENHA_TESTE ?? "");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/gestao$/);
}

function nomeUnico(rotulo: string): string {
  return `[e2e] ${rotulo} ${test.info().project.name} ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Os blocos chegam por streaming: espera o da seção e nenhum esqueleto antes de contar qualquer coisa.
async function esperarABlocoDosLogins(page: Page) {
  await expect(page.getByTestId("inicio-bloco-logins")).toBeVisible();
  await expect(page.getByTestId("inicio-bloco-esqueleto")).toHaveCount(0);
}

test.describe("inicio logins", () => {
  test("(a) os dados da empresa: sete linhas de MARCA, um copiar por linha, o Copiar tudo, nenhum campo", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await fazerLogin(page);
    await esperarABlocoDosLogins(page);

    const secao = page.getByTestId("inicio-dados-da-empresa");
    const linhas = secao.getByTestId("inicio-empresa-linha");
    const esperadas = linhasDaEmpresa(MARCA);
    await expect(linhas).toHaveCount(7);
    for (const [indice, linha] of esperadas.entries()) {
      await expect(linhas.nth(indice)).toHaveAttribute("data-chave", linha.chave);
      await expect(linhas.nth(indice)).toContainText(linha.texto);
      await expect(linhas.nth(indice).getByRole("button", { name: `Copiar ${linha.rotulo}`, exact: true })).toBeVisible();
    }
    await expect(secao).toContainText(`CNPJ - ${MARCA.empresa.cnpj}`);
    await expect(secao.locator("input, textarea")).toHaveCount(0);

    await secao.getByRole("button", { name: "Copiar CNPJ", exact: true }).click();
    const cnpj = escaparRegex(MARCA.empresa.cnpj);
    await expect(
      page.getByText(new RegExp(`^(Copiado: ${cnpj}|Não deu para copiar\\. Está aqui: ${cnpj})$`)).first(),
    ).toBeVisible();

    await secao.getByTestId("inicio-empresa-copiar-tudo").click();
    await expect(
      page
        .getByText(/^(Dados da empresa copiados\.|Não deu para copiar\. Selecione o texto e copie à mão\.)$/)
        .first(),
    ).toBeVisible();
  });

  test("(b) fornecedor ativo com site e login vira cartão; sem os dois, ou desativado, não aparece", async ({
    page,
  }) => {
    const nomeCom = nomeUnico("Fornecedor com login");
    const nomeSem = nomeUnico("Fornecedor sem login");
    const nomeDesativado = nomeUnico("Fornecedor desativado");
    const idCom = await semearFornecedor({ nome: nomeCom, site: "example.com", login: "cnpj" });
    await semearFornecedor({ nome: nomeSem, whatsapp: "(00) 9 0000-0002" });
    await semearFornecedor({ nome: nomeDesativado, site: "example.com", login: "email", ativo: false });

    await fazerLogin(page);
    await esperarABlocoDosLogins(page);

    const bloco = page.getByTestId("inicio-bloco-logins");
    const cartao = bloco.getByTestId("inicio-login-cartao").filter({ hasText: nomeCom });
    await expect(cartao).toHaveCount(1);
    await expect(cartao).toHaveAttribute("data-origem", "fornecedor");
    const link = cartao.getByRole("link", { name: `Abrir o site de ${nomeCom} numa aba nova` });
    await expect(link).toHaveAttribute("href", "https://example.com/");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(cartao.getByTestId("inicio-login-login")).toContainText("cnpj");
    await expect(cartao.getByRole("button", { name: `Copiar o site de ${nomeCom}` })).toBeVisible();
    await expect(cartao.getByRole("button", { name: `Copiar o login de ${nomeCom}` })).toBeVisible();
    const editar = cartao.getByRole("link", { name: `Editar ${nomeCom} no cadastro de fornecedores` });
    await expect(editar).toHaveAttribute("href", new RegExp(`fornecedor=${idCom}$`));
    await expect(cartao.getByRole("button", { name: /Remover/ })).toHaveCount(0);

    await expect(bloco.getByText(nomeSem)).toHaveCount(0);
    await expect(bloco.getByText(nomeDesativado)).toHaveCount(0);
  });

  test("(c) adicionar, editar e remover um login avulso — três campos, nenhum de senha, remoção com confirmação", async ({
    page,
  }) => {
    const nome = nomeUnico("Site avulso");
    await fazerLogin(page);
    await esperarABlocoDosLogins(page);

    await page.getByTestId("inicio-adicionar-login").click();
    const folha = page.getByTestId("folha-login-avulso");
    await expect(folha).toBeVisible();
    await expect(folha.locator("input")).toHaveCount(3);
    await expect(folha.locator('input[type="password"]')).toHaveCount(0);

    // Só o nome: a frase do "site ou login", embaixo do Site.
    await folha.getByTestId("login-avulso-nome").fill(nome);
    await folha.getByTestId("login-avulso-salvar").click();
    await expect(folha.getByTestId("login-avulso-erro-site")).toHaveText(
      "Preencha o site ou o login — um dos dois basta.",
    );

    await folha.getByTestId("login-avulso-login").fill("email");
    await folha.getByTestId("login-avulso-salvar").click();
    await expect(page.getByText("Login adicionado.").first()).toBeVisible();
    await expect(folha).toHaveCount(0);

    const cartao = page.getByTestId("inicio-login-cartao").filter({ hasText: nome });
    await expect(cartao).toHaveCount(1);
    await expect(cartao).toHaveAttribute("data-origem", "avulso");
    await expect(cartao.getByTestId("inicio-login-login")).toContainText("email");

    // Editar troca o login.
    await cartao.getByRole("button", { name: `Editar o login de ${nome}` }).click();
    await expect(folha).toBeVisible();
    await expect(folha.getByTestId("login-avulso-login")).toHaveValue("email");
    await folha.getByTestId("login-avulso-login").fill("loja.ceramica_01");
    await folha.getByTestId("login-avulso-salvar").click();
    await expect(page.getByText("Login atualizado.").first()).toBeVisible();
    await expect(cartao.getByTestId("inicio-login-login")).toContainText("loja.ceramica_01");

    // Remover pede confirmação e diz o que se perde.
    await cartao.getByRole("button", { name: `Remover o login de ${nome}` }).click();
    const confirmacao = page.getByRole("alertdialog");
    await expect(confirmacao).toBeVisible();
    await expect(confirmacao).toContainText(`Remover o login de ${nome}?`);
    await expect(confirmacao).toContainText("Não dá para desfazer");
    await confirmacao.getByRole("button", { name: "Remover login" }).click();
    await expect(page.getByText("Login removido.").first()).toBeVisible();
    await expect(page.getByTestId("inicio-login-cartao").filter({ hasText: nome })).toHaveCount(0);
  });

  test("(d) /api/health/logins responde 200 e só o status", async ({ request }) => {
    const resposta = await request.get("/api/health/logins");
    expect(resposta.status()).toBe(200);
    expect(await resposta.json()).toEqual({ status: "ok" });
  });

  test("(e) a 320px o Início não rola na horizontal e cada copiar da empresa mede ao menos 44×44", async ({
    page,
  }) => {
    await fazerLogin(page);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto("/gestao");
    await esperarABlocoDosLogins(page);

    const [scrollWidth, clientWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(scrollWidth, `/gestao rola horizontalmente a 320px (${scrollWidth} > ${clientWidth})`).toBeLessThanOrEqual(
      clientWidth,
    );

    const botoes = page.getByTestId("inicio-dados-da-empresa").getByRole("button");
    await expect(botoes).toHaveCount(8);
    for (let indice = 0; indice < 8; indice += 1) {
      const caixa = await medirCaixa(botoes.nth(indice), `copiar ${indice} da empresa`);
      expect(caixa.width).toBeGreaterThanOrEqual(44);
      expect(caixa.height).toBeGreaterThanOrEqual(44);
    }
  });
});
