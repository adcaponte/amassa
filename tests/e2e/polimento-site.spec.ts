import { test, expect, type APIRequestContext } from "@playwright/test";

import { FOTOS_DO_INSTAGRAM } from "@/conteudo/site";

import { medirCaixa } from "./apoio/medir-caixa";

// Fase 06.5, plano 21 (D-29, POL-14): o site público para a abertura. O link "Pular para o conteúdo"
// é o primeiro elemento focável de `/` e de `/privacidade` e leva o foco ao `<main id="conteudo">`.
// Sem sessão e sem dado semeado: as duas páginas são estáticas e iguais para qualquer visitante.
//
// Quick 261123-w5l (23/11/2026): desde essa data o site completo mora em `/previa` — a raiz é a tela em
// construção (sem navegação antes do conteúdo, então sem "Pular para o conteúdo"), coberta por
// tests/e2e/site-em-construcao.spec.ts. Os casos do "Pular" e da foto de abertura abrem `/previa`; a
// tabela de metadados cobre as três páginas, cada uma com a sua imagem de compartilhamento; o sitemap
// continua sem `/previa`. Quando o site voltar para a raiz, estes casos voltam a abrir a raiz.

test.describe("polimento site — pular", () => {
  for (const caminho of ["/previa", "/privacidade"]) {
    test(`${caminho}: o primeiro Tab mostra "Pular para o conteúdo" e Enter leva o foco ao <main>`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "Navegação por Tab de teclado físico — só o projeto desktop.");

      await page.goto(caminho);

      // Exatamente um `<main>`, o alvo do link.
      await expect(page.locator("main")).toHaveCount(1);
      await expect(page.locator("main#conteudo")).toHaveAttribute("tabindex", "-1");

      const pular = page.getByTestId("site-pular");
      await expect(pular).toHaveText("Pular para o conteúdo");
      await expect(pular).toHaveAttribute("href", "#conteudo");

      await page.keyboard.press("Tab");
      await expect(pular).toBeFocused();

      // Focado, ele aparece inteiro dentro da janela e com o alvo de 44 px.
      const caixa = await medirCaixa(pular, "site-pular focado");
      const janela = page.viewportSize();
      expect(janela).not.toBeNull();
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.y).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(janela!.width);
      expect(caixa.y + caixa.height).toBeLessThanOrEqual(janela!.height);
      expect(caixa.height).toBeGreaterThanOrEqual(44);

      // "Acima da barra fixa": no centro do link, o elemento de cima é o próprio link — não a barra
      // superior do site, que também é `fixed` e vem depois dele no documento.
      const noCentro = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-testid]")?.getAttribute("data-testid") ?? null,
        { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 },
      );
      expect(noCentro).toBe("site-pular");

      await page.keyboard.press("Enter");
      await expect(page.locator("main#conteudo")).toBeFocused();
      await expect(pular).not.toBeFocused();
    });
  }
});

// D-32 / UI-D18: a faixa do Instagram só existe com fotos do dono. No estado do repositório
// (`FOTOS_DO_INSTAGRAM` vazio), ela não deixa rastro nenhum entre "Encomendas" e "Onde fica".
test.describe("polimento site — instagram", () => {
  test("com FOTOS_DO_INSTAGRAM vazio, a faixa não existe e nada fala de Instagram entre Encomendas e Onde fica", async ({
    page,
  }) => {
    test.skip(FOTOS_DO_INSTAGRAM.length > 0, "Só vale enquanto o dono não mandou as fotos.");

    await page.goto("/previa");
    await expect(page.getByTestId("site-encomendas")).toBeVisible();
    await expect(page.getByTestId("site-onde")).toBeVisible();

    await expect(page.getByTestId("site-instagram")).toHaveCount(0);
    await expect(page.getByTestId("site-instagram-foto")).toHaveCount(0);
    await expect(page.locator("#instagram")).toHaveCount(0);

    // Os irmãos entre as duas seções, no DOM: o texto de cada um (a faixa da fachada, se um dia
    // existir, não fala de Instagram). Hoje a lista é vazia — fachada e Instagram são slots vazios.
    const entreAsSecoes = await page.evaluate(() => {
      const encomendas = document.querySelector('[data-testid="site-encomendas"]');
      const textos: string[] = [];
      for (let irmao = encomendas?.nextElementSibling; irmao; irmao = irmao.nextElementSibling) {
        if (irmao.getAttribute("data-testid") === "site-onde") break;
        textos.push(irmao.textContent ?? "");
      }
      return textos;
    });
    for (const texto of entreAsSecoes) expect(texto).not.toMatch(/instagram/i);

    // A seção seguinte às Encomendas, descontada a fachada (slot vazio), é o "Onde fica".
    const proximaDepoisDasEncomendas = await page.evaluate(() => {
      let irmao = document.querySelector('[data-testid="site-encomendas"]')?.nextElementSibling;
      while (irmao && irmao.getAttribute("data-testid") === "site-faixa-fachada") irmao = irmao.nextElementSibling;
      return irmao?.getAttribute("data-testid") ?? null;
    });
    expect(proximaDepoisDasEncomendas).toBe("site-onde");
  });
});

// D-29: o que o Google e o WhatsApp leem. Os endereços absolutos saem do `metadataBase` das duas
// páginas (o domínio de produção), também quando o teste roda em localhost.
//
// Quick 261030-n01 (30/10/2026): a origem é `urlDoSite()` — `NEXT_PUBLIC_SITE_URL` do build, com
// `MARCA.url` de padrão. O processo do Playwright no CI NÃO recebe essa variável (só a imagem a
// recebe, como build-arg, no entrega.yml), e o build local pode lê-la do `.env.local`: este arquivo
// não tem como recalcular o domínio certo. Então ele prova que `metadataBase` e sitemap usam UMA
// origem só — a lida do primeiro `<loc>` do sitemap — e o VALOR (variável × padrão) fica com
// tests/unit/site-url.test.ts. Até 30/10 havia aqui uma constante com o domínio escrito à mão.
async function origemDoSitemap(request: APIRequestContext): Promise<string> {
  const resposta = await request.get("/sitemap.xml");
  expect(resposta.status()).toBe(200);
  const primeiroLoc = /<loc>([^<]+)<\/loc>/.exec(await resposta.text());
  expect(primeiroLoc, "o sitemap não tem <loc>").not.toBeNull();
  const origem = new URL(primeiroLoc![1]!).origin;
  expect(origem).toMatch(/^https?:\/\/[^/]+$/);
  return origem;
}

test.describe("polimento site — metadados", () => {
  // Quick 261123-w5l (23/11/2026): a terceira coluna é a imagem de compartilhamento de cada página — a
  // raiz em construção mostra a logo num quadro 1200×630 de fundo branco; `/previa` e `/privacidade`
  // continuam com o recorte da foto de abertura. `/previa` tem canonical e og:url PRÓPRIOS.
  // Quick 261215-0og (15/12/2026, D-13): `/indicacoes`, com canonical próprio e o quadro da logo.
  for (const [caminho, sufixo, imagem] of [
    ["/", "/", "/site/logo-amuleto-og.png"],
    ["/privacidade", "/privacidade", "/site/abertura-og.jpg"],
    ["/previa", "/previa", "/site/abertura-og.jpg"],
    ["/indicacoes", "/indicacoes", "/site/logo-amuleto-og.png"],
  ] as const) {
    test(`${caminho}: canonical e og:url apontam para a origem do sitemap + ${sufixo}; og:image 1200×630 é ${imagem}`, async ({
      page,
      request,
    }) => {
      const origem = await origemDoSitemap(request);
      const absoluto = `${origem}${sufixo}`;

      await page.goto(caminho);

      // Comparados depois de `new URL(...).href`: para a raiz, o Next escreve a origem sem a barra
      // final — a MESMA URL que a origem com barra do sitemap (a forma normalizada de uma origem
      // sempre leva a barra).
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      const ogUrl = await page.locator('meta[property="og:url"]').getAttribute("content");
      expect(canonical).not.toBeNull();
      expect(ogUrl).not.toBeNull();
      expect(new URL(canonical!).href).toBe(absoluto);
      expect(new URL(ogUrl!).href).toBe(absoluto);

      const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
      expect(ogImage).toBe(`${origem}${imagem}`);
      await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
      await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute("content", "630");

      // O arquivo existe e é servido como imagem — pedido ao servidor de teste, pelo mesmo caminho.
      const resposta = await request.get(new URL(ogImage!).pathname);
      expect(resposta.status()).toBe(200);
      expect(resposta.headers()["content-type"]).toMatch(/^image\//);
    });
  }

  test("a foto de abertura carrega com prioridade e as flores sem preload", async ({ page }) => {
    await page.goto("/previa");

    // `preload` do next/image: a foto de abertura não é `lazy` e tem um `<link rel="preload">` no head.
    const fotoDeAbertura = page.getByTestId("site-abertura").locator("img:not([aria-hidden])");
    await expect(fotoDeAbertura).toHaveCount(1);
    await expect(fotoDeAbertura).not.toHaveAttribute("loading", "lazy");
    await expect(page.locator('link[rel="preload"][as="image"][imagesrcset*="abertura.jpg"]')).toHaveCount(1);

    // As flores: decorativas, `lazy` e `async`, nunca no preload.
    const flores = page.locator('img[src^="/site/decoracao/"]');
    expect(await flores.count()).toBeGreaterThan(0);
    for (const flor of await flores.all()) {
      await expect(flor).toHaveAttribute("loading", "lazy");
      await expect(flor).toHaveAttribute("decoding", "async");
    }
    await expect(page.locator('link[rel="preload"][href*="/site/decoracao/"]')).toHaveCount(0);
  });

  // Até 15/12/2026: "/sitemap.xml lista a raiz e /privacidade, com lastmod, e não lista /previa" (dois <lastmod>).
  // A quick 261215-0og pôs `/indicacoes` no sitemap (pública e indexável).
  test("/sitemap.xml lista a raiz, /privacidade e /indicacoes, com lastmod, e não lista /previa", async ({ request }) => {
    const origem = await origemDoSitemap(request);
    const resposta = await request.get("/sitemap.xml");
    expect(resposta.status()).toBe(200);

    const corpo = await resposta.text();
    expect(corpo).toContain(`<loc>${origem}/</loc>`);
    expect(corpo).toContain(`<loc>${origem}/privacidade</loc>`);
    expect(corpo).toContain(`<loc>${origem}/indicacoes</loc>`);
    expect(corpo.match(/<lastmod>/g)).toHaveLength(3);
    expect(corpo).not.toContain("gestao");
    expect(corpo).not.toContain("/previa");
  });
});
