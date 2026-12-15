import { test, expect } from "@playwright/test";

import { MARCA } from "@/conteudo/marca";
import { CONTEUDO_SITE, MENSAGENS_DO_WHATSAPP } from "@/conteudo/site";
import { rotuloTelefoneDoZap } from "@/lib/site/whatsapp";

import { medirCaixa } from "./apoio/medir-caixa";

// Quick 261123-w5l (23/11/2026): a raiz do site é a tela em construção — a logo, o aviso do Theo, o
// telefone, o botão do WhatsApp, o Instagram e um rodapé com Privacidade — e o site completo mora,
// igual, em `/previa` (noindex, fora do sitemap, `Disallow` no robots, sem link). Este arquivo cobre a
// raiz e o contrato de `/previa` com os buscadores; o conteúdo de `/previa` é coberto pelas specs do
// site completo (site-abertura, site-secoes, site-agenda, polimento-site), que passaram a abri-la.
//
// Tudo é lido das constantes (`MARCA`, `CONTEUDO_SITE`, `MENSAGENS_DO_WHATSAPP`, `rotuloTelefoneDoZap`):
// repositório público, nenhum nome, número ou usuário escrito à mão. Nenhum caso depende de estado
// do banco — a raiz não lê banco nenhum. Quando o site completo voltar para a raiz, este arquivo sai.
//
// Quick 261215-0og (15/12/2026, D-14): a raiz agora linka `/indicacoes` ("Nossas indicações"), pública e
// indexável — caso (j) e a medida em (g). Continua sem link para `/previa` ou `/gestao`.
test.describe("site em construcao", () => {
  test("(a) / responde 200 sem login e mostra a logo, com o nome da marca como texto alternativo", async ({
    page,
  }) => {
    const resposta = await page.goto("/");
    expect(resposta?.status()).toBe(200);
    expect(page.url()).not.toContain("/gestao");

    await expect(page.getByTestId("site-em-construcao")).toBeVisible();
    await expect(page.getByRole("img", { name: MARCA.nome })).toBeVisible();
  });

  test("(b) um único h1 com o título do aviso; o corpo e o telefone derivado do zap na página", async ({ page }) => {
    await page.goto("/");

    const titulos = page.getByRole("heading", { level: 1 });
    await expect(titulos).toHaveCount(1);
    await expect(titulos).toHaveText(CONTEUDO_SITE.emConstrucao.titulo);

    const tela = page.getByTestId("site-em-construcao");
    await expect(tela).toContainText(CONTEUDO_SITE.emConstrucao.corpo);

    const telefone = rotuloTelefoneDoZap(CONTEUDO_SITE.zap);
    expect(telefone.length).toBeGreaterThan(0);
    await expect(page.getByTestId("site-em-construcao-telefone")).toHaveText(
      `${CONTEUDO_SITE.emConstrucao.antesDoTelefone} ${telefone}.`,
    );
  });

  test("(c) o botão do WhatsApp abre o número do site com a mensagem das aulas; o Instagram é o da marca", async ({
    page,
  }) => {
    await page.goto("/");

    const botao = page.getByRole("link", { name: CONTEUDO_SITE.emConstrucao.rotuloDoBotao });
    await expect(botao).toBeVisible();
    const href = await botao.getAttribute("href");
    expect(href).not.toBeNull();
    expect(href!.startsWith("https://wa.me/5562")).toBe(true);
    const url = new URL(href!);
    expect(url.pathname).toBe(`/${CONTEUDO_SITE.zap}`);
    expect(url.searchParams.get("text")).toBe(MENSAGENS_DO_WHATSAPP.emConstrucao);

    const instagram = page.getByRole("link", { name: CONTEUDO_SITE.contato.instagramUsuario });
    await expect(instagram).toHaveAttribute("href", CONTEUDO_SITE.contato.instagramUrl);
    await expect(instagram).toHaveAttribute("target", "_blank");
    await expect(instagram).toHaveAttribute("rel", /noopener/);
  });

  test("(d) o rodapé traz a linha da marca e o link Privacidade", async ({ page }) => {
    await page.goto("/");

    const rodape = page.getByTestId("site-em-construcao-rodape");
    await expect(rodape).toContainText(CONTEUDO_SITE.rodape.linha);
    await expect(rodape.getByRole("link", { name: "Privacidade" })).toHaveAttribute("href", "/privacidade");
  });

  test("(e) o HTML da raiz não traz nenhuma seção do site completo, nem link para /previa ou /gestao", async ({
    page,
    request,
  }) => {
    const resposta = await request.get("/");
    expect(resposta.status()).toBe(200);
    const html = await resposta.text();

    for (const texto of [
      CONTEUDO_SITE.heroTitulo.linha1,
      CONTEUDO_SITE.heroTitulo.linha2,
      CONTEUDO_SITE.obra.destaque,
      CONTEUDO_SITE.espacoTitulo,
      CONTEUDO_SITE.ondeTitulo,
    ]) {
      expect(html, `a raiz não deveria trazer "${texto}"`).not.toContain(texto);
    }
    for (const testId of [
      "site-abertura",
      "site-faixa-obra",
      "site-barra-superior",
      "site-barra-inferior",
      "site-rodape",
    ]) {
      expect(html, `a raiz não deveria trazer data-testid="${testId}"`).not.toContain(`data-testid="${testId}"`);
    }
    expect(html).not.toMatch(/href="\/previa/);
    expect(html).not.toMatch(/href="\/gestao/);

    await page.goto("/");
    const textoVisivel = await page.locator("body").innerText();
    expect(textoVisivel, "colchete no texto visível da raiz").not.toMatch(/[[\]]/);
  });

  test("(f) a 320px de largura, / não exige rolagem horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("site-em-construcao")).toBeVisible();

    const [scrollWidth, clientWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);

    expect(
      scrollWidth,
      `/ rola horizontalmente a 320px (scrollWidth ${scrollWidth} > clientWidth ${clientWidth})`,
    ).toBeLessThanOrEqual(clientWidth);
  });

  // Até 15/12/2026: "(g) WhatsApp, Instagram e Privacidade medem ao menos 44px de altura".
  test("(g) WhatsApp, Nossas indicações, Instagram e Privacidade medem ao menos 44px de altura", async ({ page }) => {
    await page.goto("/");

    for (const [nome, rotulo] of [
      [CONTEUDO_SITE.emConstrucao.rotuloDoBotao, "botão do WhatsApp"],
      [CONTEUDO_SITE.emConstrucao.rotuloDasIndicacoes, "link Nossas indicações"],
      [CONTEUDO_SITE.contato.instagramUsuario, "link do Instagram"],
      ["Privacidade", "link Privacidade"],
    ] as const) {
      const caixa = await medirCaixa(page.getByRole("link", { name: nome }), rotulo);
      expect(caixa.height, `${rotulo} mede menos de 44px`).toBeGreaterThanOrEqual(44);
    }
  });

  test("(h) o título da aba diz o nome e \"em construção\"; o og:image é o quadro da logo", async ({ page }) => {
    await page.goto("/");

    const titulo = await page.title();
    expect(titulo).toContain(MARCA.nome);
    expect(titulo).toContain("em construção");

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(ogImage).toMatch(/\/site\/logo-amuleto-og\.png$/);
  });

  test("(i) /previa tem noindex e nofollow e mostra o site completo; robots.txt bloqueia /previa; sitemap não a lista", async ({
    page,
    request,
  }) => {
    await page.goto("/previa");
    const robots = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robots).toContain("noindex");
    expect(robots).toContain("nofollow");
    await expect(page.getByTestId("site-abertura")).toBeVisible();

    const respostaRobots = await request.get("/robots.txt");
    expect(respostaRobots.status()).toBe(200);
    const robotsTxt = await respostaRobots.text();
    expect(robotsTxt).toMatch(/Disallow:\s*\/previa/);
    expect(robotsTxt).toMatch(/Disallow:\s*\/gestao/);

    const respostaSitemap = await request.get("/sitemap.xml");
    expect(respostaSitemap.status()).toBe(200);
    expect(await respostaSitemap.text()).not.toContain("/previa");
  });

  test("(j) \"Nossas indicações\" leva a /indicacoes, ao lado do WhatsApp; a 320px os dois cabem sem rolagem lateral", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/");

    const indicacoes = page.getByRole("link", { name: CONTEUDO_SITE.emConstrucao.rotuloDasIndicacoes });
    await expect(indicacoes).toHaveAttribute("href", "/indicacoes");
    const whatsapp = page.getByRole("link", { name: CONTEUDO_SITE.emConstrucao.rotuloDoBotao });
    await expect(whatsapp).toBeVisible();
    await expect(indicacoes).toBeVisible();

    // Os dois moram na mesma faixa (a linha que quebra no celular estreito).
    const faixaDoWhatsapp = whatsapp.locator("xpath=..");
    await expect(faixaDoWhatsapp.getByTestId("site-em-construcao-indicacoes")).toHaveCount(1);

    const [scrollWidth, clientWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(scrollWidth, `/ rola horizontalmente a 320px (${scrollWidth} > ${clientWidth})`).toBeLessThanOrEqual(clientWidth);

    await indicacoes.click();
    await expect(page).toHaveURL(/\/indicacoes$/);
    await expect(page.getByTestId("site-indicacoes")).toBeVisible();
  });
});
