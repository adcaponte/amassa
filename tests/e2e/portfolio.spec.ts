import { test, expect, type Page } from "@playwright/test";

import { jpegDeCor } from "./apoio/arquivos-sinteticos";

// Portfólio em quatro galerias (quick 261213-2vu; desenho do Theo no chat em 13/12/2026): o álbum nasce fora do
// site (D-04), "Mostrar no site" é o único portão — a foto pública só existe enquanto o álbum está ligado (D-09,
// D-11) — e a prévia (`/previa/portfolio`) é a única porta pública; a raiz em construção não tem link (D-08).
// Cada teste cria o PRÓPRIO álbum (título único com `[e2e]`); nenhum afirma ausência global de cartões —
// outros testes criam álbuns em paralelo.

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

// Cria um álbum de oficina pela tela (sem evento) e devolve o id lido da URL.
async function criarAlbumDeOficina(page: Page, titulo: string): Promise<string> {
  await page.goto("/gestao/portfolio");
  await page.getByTestId("portfolio-novo-album-oficina").click();
  const folha = page.getByTestId("folha-novo-album-oficina");
  await expect(folha).toBeVisible();
  await folha.getByTestId("portfolio-titulo-do-album").fill(titulo);
  await folha.getByTestId("portfolio-criar-album").click();
  await expect(page).toHaveURL(/\/gestao\/portfolio\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop() ?? "";
  await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();
  return id;
}

// Envia UMA foto pela galeria e devolve o id dela (`data-foto-id` da grade).
async function enviarUmaFoto(page: Page): Promise<string> {
  await page.getByTestId("portfolio-enviar-galeria").setInputFiles({
    name: "foto-1.jpg",
    mimeType: "image/jpeg",
    buffer: await jpegDeCor(640, 480, { r: 63, g: 127, b: 120 }),
  });
  await expect(page.getByText("Foto salva no álbum.").first()).toBeVisible({ timeout: 15_000 });
  const foto = page.getByTestId("portfolio-foto");
  await expect(foto).toHaveCount(1, { timeout: 15_000 });
  const id = await foto.first().getAttribute("data-foto-id");
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  return id ?? "";
}

test.describe("portfolio", () => {
  test("(a) oficina no site e fora dele: a foto e a página públicas só existem com o álbum ligado", async ({
    page,
    browser,
    request,
  }) => {
    const titulo = nomeUnico("Oficina no site");
    await fazerLogin(page);
    const albumId = await criarAlbumDeOficina(page, titulo);
    const fotoId = await enviarUmaFoto(page);

    // Antes de ligar: o álbum nasce fora do site (D-04) — a rota pública da foto não a conhece.
    expect((await request.get(`/api/portfolio/fotos/${fotoId}`)).status()).toBe(404);

    const interruptor = page.getByTestId("portfolio-interruptor-no-site");
    await expect(interruptor).toHaveAttribute("aria-checked", "false");
    await interruptor.click();
    await expect(page.getByText("O álbum foi para o site.").first()).toBeVisible();
    await expect(interruptor).toHaveAttribute("aria-checked", "true");

    // Um visitante, sem sessão nenhuma.
    const contexto = await browser.newContext();
    try {
      const visitante = await contexto.newPage();
      await visitante.goto(`/previa/portfolio/oficinas/${albumId}`);
      await expect(visitante.getByTestId("portfolio-publico-titulo")).toHaveText(titulo);
      const imagem = visitante.getByTestId("portfolio-publico-foto");
      await expect(imagem).toHaveCount(1);
      const src = (await imagem.getAttribute("src")) ?? "";
      expect(src.endsWith(`/api/portfolio/fotos/${fotoId}`)).toBe(true);
      const byte = await request.get(src);
      expect(byte.status()).toBe(200);
      expect(byte.headers()["content-type"]).toContain("image/jpeg");
      await expect(visitante.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

      // A foto abre ampliada NA MESMA PÁGINA, no visor (pedido do Theo, 13/12/2026), e o Esc fecha.
      const endereco = visitante.url();
      await imagem.click();
      const visor = visitante.getByTestId("portfolio-visor");
      await expect(visor).toBeVisible();
      await expect(visitante.getByTestId("portfolio-visor-foto")).toHaveAttribute("src", src);
      expect(visitante.url()).toBe(endereco);
      await visitante.keyboard.press("Escape");
      await expect(visor).toBeHidden();

      await visitante.goto("/previa/portfolio/oficinas");
      await expect(visitante.getByText(titulo)).toBeVisible();

      await visitante.goto("/previa/portfolio");
      await expect(visitante.getByTestId("portfolio-publico-secao-oficina")).toBeVisible();
      await expect(visitante.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

      // Desliga: a foto some na hora (o portão de verdade) e a página do álbum responde 404.
      await interruptor.click();
      await expect(page.getByText("O álbum saiu do site.").first()).toBeVisible();
      await expect(interruptor).toHaveAttribute("aria-checked", "false");
      expect((await request.get(src)).status()).toBe(404);
      expect((await request.get(`/previa/portfolio/oficinas/${albumId}`)).status()).toBe(404);
    } finally {
      await contexto.close();
    }
  });

  test("(b) álbum que nunca foi ao site: a foto pública é 404, a da gestão pede sessão", async ({ page, request }) => {
    await fazerLogin(page);
    await criarAlbumDeOficina(page, nomeUnico("Oficina só na gestão"));
    const fotoId = await enviarUmaFoto(page);

    expect((await request.get(`/api/portfolio/fotos/${fotoId}`)).status()).toBe(404);
    expect((await request.get(`/gestao/api/portfolio/fotos/${fotoId}`)).status()).toBe(401);
    const logado = await page.request.get(`/gestao/api/portfolio/fotos/${fotoId}`);
    expect(logado.status()).toBe(200);
    expect(logado.headers()["content-type"]).toContain("image/jpeg");
  });

  test("(c) o link Portfólio fica no rodapé da prévia; a raiz em construção não tem link nenhum para ele", async ({
    page,
  }) => {
    await page.goto("/previa");
    const link = page.getByRole("contentinfo").getByRole("link", { name: "Portfólio" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/previa/portfolio");

    await page.goto("/");
    await expect(page.locator('a[href*="portfolio"]')).toHaveCount(0);
  });
});
