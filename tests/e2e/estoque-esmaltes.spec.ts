import { test, expect, type Page } from "@playwright/test";

import { jpegDeCor } from "./apoio/arquivos-sinteticos";
import { codigoUnico, darCodigo, fotoNoBanco, semearMaterial } from "./apoio/semear-estoque";

// A aba Esmaltes do Estoque (quick 261221-mri; `Claude outputs/esmaltes/BRIEFING.md`): o mostruário, os filtros, o
// consumo de 90 dias, o detalhe e a foto opcional — pela aba e pelas folhas de material. A lista é compartilhada
// pelos testes em paralelo: cada um semeia os próprios esmaltes (nome com sufixo, código aleatório), acha o cartão
// por `data-item-id` e nunca afirma total, contagem de grupo ou "só existem estes". As fotos são geradas em memória.

const CATEGORIA_ESMALTE = "Esmalte";

async function fazerLogin(page: Page) {
  await page.goto("/gestao/login");
  await page.getByLabel("E-mail").fill(process.env.E2E_EMAIL_TESTE ?? "");
  await page.getByLabel("Senha").fill(process.env.E2E_SENHA_TESTE ?? "");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/gestao$/);
}

function sufixoUnico(): string {
  return `${test.info().project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function cartao(page: Page, itemId: string) {
  return page.locator(`[data-testid="esmalte-cartao"][data-item-id="${itemId}"]`);
}

async function fotoSintetica(cor = { r: 63, g: 127, b: 120 }) {
  return { name: "foto.jpg", mimeType: "image/jpeg", buffer: await jpegDeCor(800, 600, cor) };
}

// O círculo mostra uma imagem de verdade (não o ícone quebrado nem "foto não abriu").
async function esperarImagemCarregada(page: Page, itemId: string) {
  const imagem = cartao(page, itemId).getByTestId("esmalte-foto-imagem");
  await imagem.scrollIntoViewIfNeeded();
  await expect
    .poll(() => imagem.evaluate((elemento) => (elemento as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  return imagem;
}

test.describe("estoque esmaltes", () => {
  test("(traçador) tocar no círculo põe a foto: disco, banco e tela; sem sessão a porta dá 401", async ({
    page,
    browser,
  }) => {
    const id = await semearMaterial({
      nome: `[e2e] Esmalte traçador ${sufixoUnico()}`,
      unidade: "g",
      categoriaCompra: CATEGORIA_ESMALTE,
    });
    await darCodigo(id, codigoUnico("B"));

    await fazerLogin(page);
    await page.goto("/gestao/estoque");
    await page.getByTestId("estoque-aba-esmaltes").click();
    await expect(page).toHaveURL(/aba=esmaltes/);
    await expect(cartao(page, id).getByTestId("esmalte-sem-foto")).toContainText("(opcional)");

    await cartao(page, id).getByTestId("esmalte-foto-entrada").setInputFiles(await fotoSintetica());
    const imagem = await esperarImagemCarregada(page, id);

    const arquivo = await fotoNoBanco(id);
    expect(arquivo).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    const endereco = await imagem.getAttribute("src");
    expect(endereco).toBe(`/gestao/api/estoque/fotos/${arquivo?.replace(".jpg", "")}?mini=1`);

    const semSessao = await browser.newContext();
    try {
      const resposta = await semSessao.request.get(endereco ?? "", { maxRedirects: 0 });
      expect(resposta.status()).toBe(401);
      const corpo = (await resposta.json()) as { erro?: string };
      // Quem responde sem sessão é a cerca do `middleware.ts`; a rota tem a própria frase, por trás dela.
      expect(corpo.erro).toMatch(/Não autorizado|Entre na gestão/);
    } finally {
      await semSessao.close();
    }
  });
});
