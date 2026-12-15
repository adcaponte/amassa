import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Browser, type Page } from "@playwright/test";

import { MARCA } from "@/conteudo/marca";
import { CONTEUDO_SITE } from "@/conteudo/site";

import { medirCaixa } from "./apoio/medir-caixa";
import { lerTotalDeCliques, semearIndicacao, type IndicacaoParaSemear } from "./apoio/semear-indicacoes";

// A página pública `/indicacoes` (quick 261215-0og; `Claude outputs/indicacoes/BRIEFING.md` §2 e §10).
//
// A página é estática com ISR de 5 minutos (D-03): semear direto no banco NÃO aparece até ela revalidar. Por isso
// cada teste semeia as PRÓPRIAS indicações com um tipo ÚNICO (projeto + instante) e mais UMA indicação "gatilho"
// escondida; depois, num contexto com sessão, liga o "Mostrar no site" do gatilho pela gestão — a ação revalida
// `/indicacoes` na hora (`revalidatePath`) — e só então abre a página (o mesmo molde de `site-agenda.spec.ts`).
// Nenhuma afirmação global do banco: outros testes criam indicações em paralelo, e cada caso acha as PRÓPRIAS
// etiquetas por `data-indicacao-id`. Textos `[e2e]`; links de loja com caminho `/e2e-…`, os outros em `.example`.

const REGRAS_AUDITADAS = ["color-contrast", "button-name", "link-name", "aria-allowed-attr"];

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

// Um tipo que nenhum outro teste usa (até 30 caracteres, o limite do banco).
function tipoUnico(): string {
  const projeto = test.info().project.name.slice(0, 3);
  return `E2E ${projeto} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

// Semeia as indicações do caso e um gatilho escondido; liga o gatilho pela tela (revalida `/indicacoes`) e
// devolve os ids, na ordem em que foram pedidas.
async function semearEPublicar(browser: Browser, indicacoes: IndicacaoParaSemear[]): Promise<string[]> {
  const ids: string[] = [];
  for (const indicacao of indicacoes) ids.push(await semearIndicacao(indicacao));
  const gatilho = `[e2e] Gatilho ${sufixoUnico()}`;
  await semearIndicacao({
    titulo: gatilho,
    url: `https://gatilho.e2e.example/${encodeURIComponent(gatilho.slice(-12))}`,
    tipo: indicacoes[0]?.tipo ?? tipoUnico(),
    mostrarNoSite: false,
  });

  const contexto = await browser.newContext();
  try {
    const gestao = await contexto.newPage();
    await fazerLogin(gestao);
    await gestao.goto("/gestao/indicacoes");
    const interruptor = gestao.getByRole("switch", { name: `Mostrar ${gatilho} no site` });
    await expect(interruptor).toHaveAttribute("aria-checked", "false");
    await interruptor.click();
    await expect(gestao.locator("[data-sonner-toast]").filter({ hasText: "Aparece no site." }).first()).toBeVisible();
    await expect(interruptor).toHaveAttribute("aria-checked", "true");
  } finally {
    await contexto.close();
  }
  return ids;
}

function etiqueta(page: Page, id: string) {
  return page.locator(`[data-testid="indicacao-etiqueta"][data-indicacao-id="${id}"]`);
}

// Abre `/indicacoes` até a etiqueta pedida aparecer (a revalidação do ISR pode levar uma visita).
async function abrirAteVer(page: Page, id: string) {
  await expect(async () => {
    await page.goto("/indicacoes");
    await expect(etiqueta(page, id).first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

test.describe("site indicacoes", () => {
  test("(a) /indicacoes sem login: 200, o título, a frase, a logo que leva à raiz, indexável", async ({ page }) => {
    const resposta = await page.goto("/indicacoes");
    expect(resposta?.status()).toBe(200);
    expect(page.url()).not.toContain("/gestao");

    await expect(page.getByTestId("site-indicacoes")).toBeVisible();
    const titulos = page.getByRole("heading", { level: 1 });
    await expect(titulos).toHaveCount(1);
    await expect(titulos).toHaveText(CONTEUDO_SITE.indicacoes.titulo);
    await expect(page.getByText(CONTEUDO_SITE.indicacoes.descricao)).toBeVisible();
    await expect(page.getByText("Sobre os links")).toHaveCount(0);

    await expect(page.getByTestId("indicacoes-logo")).toHaveAttribute("href", "/");

    const robots = page.locator('meta[name="robots"]');
    if ((await robots.count()) > 0) {
      expect(await robots.getAttribute("content")).not.toContain("noindex");
    }
    expect(await page.title()).toBe(`${CONTEUDO_SITE.indicacoes.titulo} · ${MARCA.nomeEmFrase}`);
  });

  test("(b) afiliado com rel sponsored e o selo; não afiliado só com noopener e o domínio como loja", async ({
    page,
    browser,
  }) => {
    const tipo = tipoUnico();
    const sufixo = sufixoUnico();
    const urlAfiliado = `https://www.mercadolivre.com.br/e2e-${sufixo}`;
    const urlComum = `https://www.fornecedor-e2e.example/${sufixo}`;
    const [afiliado, comum] = await semearEPublicar(browser, [
      { titulo: `[e2e] Afiliado ${sufixo}`, url: urlAfiliado, tipo, afiliado: true, ordem: -2 },
      { titulo: `[e2e] Comum ${sufixo}`, url: urlComum, tipo, afiliado: false, ordem: -1 },
    ]);

    await abrirAteVer(page, afiliado);

    const linkAfiliado = etiqueta(page, afiliado).getByTestId("indicacao-link");
    await expect(linkAfiliado).toHaveAttribute("href", urlAfiliado);
    await expect(linkAfiliado).toHaveAttribute("target", "_blank");
    await expect(linkAfiliado).toHaveAttribute("rel", "sponsored nofollow noopener");
    await expect(etiqueta(page, afiliado).getByTestId("indicacao-loja")).toHaveText("Mercado Livre");
    await expect(etiqueta(page, afiliado).getByTestId("indicacao-selo-afiliado")).toHaveText(
      CONTEUDO_SITE.indicacoes.seloAfiliado,
    );

    const linkComum = etiqueta(page, comum).getByTestId("indicacao-link");
    await expect(linkComum).toHaveAttribute("href", urlComum);
    await expect(linkComum).toHaveAttribute("rel", "noopener");
    await expect(etiqueta(page, comum).getByTestId("indicacao-loja")).toHaveText("fornecedor-e2e.example");
    await expect(etiqueta(page, comum).getByTestId("indicacao-selo-afiliado")).toHaveCount(0);
  });

  test("(c) o filtro: o chip do tipo mostra só o grupo dele, com a fixada; Todos devolve Mais usados", async ({
    page,
    browser,
  }) => {
    const tipo = tipoUnico();
    const sufixo = sufixoUnico();
    const [fixada, comum] = await semearEPublicar(browser, [
      { titulo: `[e2e] Fixada ${sufixo}`, url: `https://fixada.e2e.example/${sufixo}`, tipo, fixada: true, ordem: -2 },
      { titulo: `[e2e] Do tipo ${sufixo}`, url: `https://comum.e2e.example/${sufixo}`, tipo, ordem: -1 },
    ]);
    await abrirAteVer(page, fixada);

    const maisUsados = page.locator('[data-testid="indicacoes-grupo"][data-tipo=""]');
    await expect(maisUsados).toHaveCount(1);
    await expect(maisUsados.locator(`[data-indicacao-id="${fixada}"]`)).toHaveCount(1);

    const filtro = page.getByTestId("indicacoes-filtro");
    await expect(filtro).toHaveAttribute("role", "group");
    await expect(filtro).toHaveAttribute("aria-label", CONTEUDO_SITE.indicacoes.filtroRotulo);
    const chip = filtro.getByRole("button", { name: tipo, exact: true });
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");

    await expect(maisUsados).toHaveCount(0);
    const grupos = page.getByTestId("indicacoes-grupo");
    await expect(grupos).toHaveCount(1);
    await expect(grupos.first()).toHaveAttribute("data-tipo", tipo);
    await expect(grupos.first().locator(`[data-indicacao-id="${fixada}"]`)).toHaveCount(1);
    await expect(grupos.first().locator(`[data-indicacao-id="${comum}"]`)).toHaveCount(1);

    await filtro.getByRole("button", { name: CONTEUDO_SITE.indicacoes.todos, exact: true }).click();
    await expect(maisUsados).toHaveCount(1);
    await expect(maisUsados.locator(`[data-indicacao-id="${fixada}"]`)).toHaveCount(1);
  });

  test("(d) o cupom copia o código, diz copiado e não navega", async ({ page, browser, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const sufixo = sufixoUnico();
    const [id] = await semearEPublicar(browser, [
      {
        titulo: `[e2e] Com cupom ${sufixo}`,
        url: `https://cupom.e2e.example/${sufixo}`,
        tipo: tipoUnico(),
        cupom: "E2ECUPOM",
        ordem: -1,
      },
    ]);
    await abrirAteVer(page, id);
    const endereco = page.url();
    const paginasAntes = context.pages().length;

    const cupom = etiqueta(page, id).getByTestId("indicacao-cupom");
    await expect(cupom).toHaveAccessibleName(CONTEUDO_SITE.indicacoes.rotuloCopiarCupom("E2ECUPOM"));
    await cupom.click();
    await expect(cupom).toContainText(CONTEUDO_SITE.indicacoes.copiado);
    expect(page.url()).toBe(endereco);
    expect(context.pages().length).toBe(paginasAntes);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("E2ECUPOM");
  });

  test("(e) o clique soma 1 sem segurar o link; escondida, lixo e outro site não somam", async ({
    page,
    browser,
    context,
    request,
  }) => {
    const sufixo = sufixoUnico();
    const urlDaLoja = `https://www.mercadolivre.com.br/e2e-${sufixo}`;
    const [visivel] = await semearEPublicar(browser, [
      { titulo: `[e2e] Clicada ${sufixo}`, url: urlDaLoja, tipo: tipoUnico(), afiliado: true, ordem: -1 },
    ]);
    const escondida = await semearIndicacao({
      titulo: `[e2e] Escondida ${sufixo}`,
      url: `https://escondida.e2e.example/${sufixo}`,
      tipo: tipoUnico(),
      mostrarNoSite: false,
    });

    // Nenhuma rede externa: a "loja" responde vazio aqui mesmo.
    await context.route(urlDaLoja, (rota) => rota.fulfill({ status: 200, body: "", contentType: "text/html" }));

    await abrirAteVer(page, visivel);
    const abaNova = context.waitForEvent("page");
    await etiqueta(page, visivel).getByTestId("indicacao-link").click();
    await (await abaNova).close();
    await expect.poll(() => lerTotalDeCliques(visivel), { timeout: 10_000 }).toBe(1);

    const naEscondida = await request.post("/api/indicacoes/clique", {
      data: JSON.stringify({ id: escondida }),
      headers: { "content-type": "text/plain" },
    });
    expect(naEscondida.status()).toBe(404);
    expect(await lerTotalDeCliques(escondida)).toBe(0);

    const lixo = await request.post("/api/indicacoes/clique", {
      data: "lixo",
      headers: { "content-type": "text/plain" },
    });
    expect(lixo.status()).toBe(400);

    const deOutroSite = await request.post("/api/indicacoes/clique", {
      data: JSON.stringify({ id: visivel }),
      headers: { "content-type": "text/plain", "sec-fetch-site": "cross-site" },
    });
    expect(deOutroSite.status()).toBe(403);
    expect(await lerTotalDeCliques(visivel)).toBe(1);
  });

  test("(f) a 320px: sem rolagem lateral; chips, cupom, WhatsApp, Instagram, Privacidade e etiquetas com 44px", async ({
    page,
    browser,
  }) => {
    const sufixo = sufixoUnico();
    const [id] = await semearEPublicar(browser, [
      {
        // Até 70 caracteres (o check do banco): longo o bastante para quebrar a linha a 320 px.
        titulo: `[e2e] Nome comprido para quebrar linha ${sufixo}`.slice(0, 70),
        url: `https://www.amazon.com.br/e2e-${sufixo}`,
        tipo: tipoUnico(),
        cupom: "E2EMEDIDA",
        afiliado: true,
        ordem: -1,
      },
    ]);
    await page.setViewportSize({ width: 320, height: 800 });
    await abrirAteVer(page, id);

    const [scrollWidth, clientWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(scrollWidth, `/indicacoes rola a 320px (${scrollWidth} > ${clientWidth})`).toBeLessThanOrEqual(clientWidth);

    const rodape = page.getByTestId("indicacoes-rodape");
    const alvos = [
      [page.getByTestId("indicacoes-chip").first(), "chip"],
      [etiqueta(page, id).getByTestId("indicacao-cupom"), "cupom"],
      [etiqueta(page, id), "etiqueta"],
      [rodape.getByRole("link", { name: CONTEUDO_SITE.indicacoes.rotuloDoWhatsapp }), "WhatsApp"],
      [rodape.getByRole("link", { name: "Privacidade" }), "Privacidade"],
    ] as const;
    for (const [alvo, rotulo] of alvos) {
      const caixa = await medirCaixa(alvo, rotulo);
      expect(caixa.height, `${rotulo} mede menos de 44px`).toBeGreaterThanOrEqual(44);
    }
    if (CONTEUDO_SITE.contato.instagramUsuario.trim().length > 0) {
      const caixa = await medirCaixa(
        rodape.getByRole("link", { name: CONTEUDO_SITE.contato.instagramUsuario }),
        "Instagram",
      );
      expect(caixa.height, "Instagram mede menos de 44px").toBeGreaterThanOrEqual(44);
    }
  });

  test("(g) axe: sem violação de color-contrast, button-name, link-name ou aria-allowed-attr", async ({
    page,
    browser,
  }) => {
    const sufixo = sufixoUnico();
    const [id] = await semearEPublicar(browser, [
      {
        titulo: `[e2e] Para o axe ${sufixo}`,
        url: `https://shopee.com.br/e2e-${sufixo}`,
        tipo: tipoUnico(),
        cupom: "E2EAXE",
        afiliado: true,
        fixada: true,
        nota: "Uma frase inventada para o teste.",
        ordem: -1,
      },
    ]);
    await abrirAteVer(page, id);
    const resultado = await new AxeBuilder({ page }).withRules(REGRAS_AUDITADAS).analyze();
    expect(
      resultado.violations,
      resultado.violations.map((violacao) => `${violacao.id}: ${violacao.help} (${violacao.nodes.length} nó(s))`).join("\n"),
    ).toEqual([]);
  });

  test("(h) os endereços com acento e maiúscula voltam com 308 para /indicacoes, com a query", async ({ request }) => {
    for (const caminho of [
      "/indica%C3%A7%C3%B5es?origem=bio",
      "/indicac%CC%A7o%CC%83es",
      "/indicacoes/",
      "/Indicacoes",
      "/INDICACOES",
      "/Indica%C3%A7%C3%B5es",
    ]) {
      const resposta = await request.get(caminho, { maxRedirects: 0 });
      expect(resposta.status(), `${caminho} deveria responder 308`).toBe(308);
      const destino = new URL(resposta.headers()["location"] ?? "", "http://localhost");
      expect(destino.pathname, `${caminho} deveria levar a /indicacoes`).toBe("/indicacoes");
      if (caminho.includes("origem=bio")) {
        expect(destino.searchParams.get("origem")).toBe("bio");
      }
    }
    const certa = await request.get("/indicacoes?origem=bio", { maxRedirects: 0 });
    expect(certa.status()).toBe(200);
  });

  test("(i) robots.txt não bloqueia /indicacoes; o sitemap a lista", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).not.toMatch(/Disallow:\s*\/indicacoes/);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toMatch(/<loc>[^<]*\/indicacoes<\/loc>/);
  });
});

// Roda na cadeia do vazio (`playwright.config.ts`: `vazio-*` antes de `desktop`/`celular`), antes de qualquer teste
// criar indicação — o build do e2e acontece com o banco vazio, então a página estática nasce no estado vazio. Só
// leitura.
test.describe("site indicacoes vazio", () => {
  test("@vazio-global /indicacoes sem nenhuma indicação mostra o estado vazio", async ({ page }) => {
    const resposta = await page.goto("/indicacoes");
    expect(resposta?.status()).toBe(200);
    // No pipeline a imagem é construída SEM banco: a primeira versão é a "indisponível", até a revalidação (60 s
    // contados do build) trocar pela de verdade. Recarrega até ela chegar (15/12/2026: o run 49542433908 caiu aqui).
    await expect(async () => {
      await page.reload();
      await expect(page.getByTestId("indicacoes-vazio")).toHaveText(CONTEUDO_SITE.indicacoes.vazio, { timeout: 2_000 });
    }).toPass({ timeout: 90_000, intervals: [1_000, 3_000, 5_000] });
  });
});
