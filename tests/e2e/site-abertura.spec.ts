import { test, expect, type Page } from "@playwright/test";

import { MARCA } from "@/conteudo/marca";
import { CONTEUDO_SITE } from "@/conteudo/site";

import { medirCaixa } from "./apoio/medir-caixa";

// O traçador do site público (SIT-01/SIT-02/SIT-05): a raiz abre sem login, com a faixa "em
// construção", a abertura e as duas barras fixas na mesma ordem — e a âncora para junto ABAIXO
// da barra fixa, nunca atrás dela. Rodam nos dois projetos (desktop e celular) do
// playwright.config.ts.
//
// Escrito no plano 03 (28/09/2026), quando as seções #espaco, #agenda, #encomendas e #onde
// ainda não existiam — os botões fixos já apontavam para lá, mas sem destino. O plano 04 as
// construiu; o caso (f) aqui continua medindo só a âncora de `#topo` (a marca), e o caso
// equivalente para `#agenda`/`#encomendas` está em tests/e2e/site-secoes.spec.ts, caso (b).
//
// Quick 261123-w5l (23/11/2026): desde essa data o site completo mora em `/previa` — a raiz é a tela em
// construção, coberta por tests/e2e/site-em-construcao.spec.ts. Quando o site voltar para a raiz,
// estes casos voltam a abrir a raiz.
test.describe("site abertura", () => {
  test.beforeEach(async ({ page }) => {
    // scroll-behavior: smooth só se aplica sem esta preferência (app/globals.css) — desligá-la
    // aqui torna o salto de âncora instantâneo e o teste determinístico, sem precisar esperar
    // uma animação terminar.
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("(a) /previa responde sem nenhum login", async ({ page }) => {
    await page.goto("/previa");

    expect(page.url()).not.toContain("/gestao");
    expect(await page.title()).toContain(MARCA.nome);
    await expect(page.getByTestId("site-abertura")).toBeVisible();
  });

  test("(b) a faixa \"em construção\" é o primeiro bloco visível, com o texto de CONTEUDO_SITE.obra", async ({
    page,
  }) => {
    await page.goto("/previa");

    const faixa = page.getByTestId("site-faixa-obra");
    await expect(faixa).toBeVisible();
    await expect(faixa).toContainText("Nosso site ainda está em construção");
    await expect(faixa).toContainText("mas pode ir xeretando aí.");

    // "Primeiro bloco visível" = a faixa está acima da abertura no fluxo do documento (a barra
    // fixa não conta: ela é `position: fixed`, fora do fluxo, chrome permanente).
    const caixaFaixa = await medirCaixa(faixa, "faixa em construção");
    const caixaAbertura = await medirCaixa(page.getByTestId("site-abertura"), "abertura");
    expect(caixaFaixa.y).toBeLessThan(caixaAbertura.y);
  });

  test("(c) no computador, a barra superior fica visível mesmo depois de rolar 2000px", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "position: fixed do computador — só o projeto desktop.");

    await page.goto("/previa");
    const barraSuperior = page.getByTestId("site-barra-superior");
    await expect(barraSuperior).toBeVisible();

    await page.mouse.wheel(0, 2000);
    await expect(barraSuperior).toBeVisible();

    const caixa = await medirCaixa(barraSuperior, "barra superior");
    expect(caixa.y).toBe(0); // fixa no topo — não "sticky" que some ao rolar.
  });

  test("(d) no celular, a barra inferior fixa está visível e a superior não mostra os quatro links", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "celular", "Chrome específico do celular — só o projeto celular.");

    await page.goto("/previa");

    await expect(page.getByTestId("site-barra-inferior")).toBeVisible();
    // `exact: true` é obrigatório aqui: por padrão o Playwright casa por SUBSTRING no nome
    // acessível, e "Conhecer o espaço" (o botão de rolagem da abertura) contém "o espaço" —
    // sem `exact`, o teste "encontraria" o botão errado e a asserção de link do menu passaria
    // por acidente, não por medir o que deveria.
    await expect(page.getByRole("link", { name: "O espaço", exact: true })).toBeHidden();
    await expect(page.getByRole("link", { name: "Aulas e oficinas", exact: true })).toBeHidden();
  });

  test("(e) os dois botões fixos aparecem, na ordem Agenda → Encomendas", async ({ page }, testInfo) => {
    await page.goto("/previa");

    const barra =
      testInfo.project.name === "celular"
        ? page.getByTestId("site-barra-inferior")
        : page.getByTestId("site-barra-superior");

    await expect(barra).toBeVisible();
    // Pelos `data-testid`, não pelo nome acessível: a barra superior também tem um link de
    // navegação rotulado exatamente "Encomendas" (`LINKS_DE_SECAO`), que colidiria com um
    // filtro por nome/regex.
    const botaoAgenda = barra.getByTestId("site-botao-agenda");
    const botaoEncomendas = barra.getByTestId("site-botao-encomendas");
    await expect(botaoAgenda).toHaveText("Agenda");
    await expect(botaoEncomendas).toHaveText("Encomendas");
    await expect(botaoAgenda).toHaveAttribute("href", "#agenda");
    await expect(botaoEncomendas).toHaveAttribute("href", "#encomendas");

    // Ordem: Agenda aparece ANTES de Encomendas no DOM (SIT-05) — comparado pela posição
    // horizontal (os dois são vizinhos na mesma linha, `flex`).
    const caixaAgenda = await medirCaixa(botaoAgenda, "botão Agenda");
    const caixaEncomendas = await medirCaixa(botaoEncomendas, "botão Encomendas");
    expect(caixaAgenda.x).toBeLessThan(caixaEncomendas.x);
  });

  test("(f) a âncora fica ABAIXO da barra fixa — clicar na marca (#topo) não deixa o título atrás dela", async ({
    page,
  }) => {
    await page.goto("/previa");

    // Rola para longe do topo primeiro — sem isso, o teste passaria mesmo se scroll-margin-top
    // não existisse, porque a página já carrega em y=0.
    await page.mouse.wheel(0, 800);

    await page.getByRole("link", { name: MARCA.nomeCurto, exact: true }).first().click();

    const alturaDaBarra = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--altura-barra-site")),
    );
    expect(alturaDaBarra).toBeGreaterThan(0);

    const caixaTitulo = await medirCaixa(page.getByRole("heading", { level: 1 }), "título h1");
    // Pequena folga (1px) para arredondamento de subpixel entre navegadores.
    expect(caixaTitulo.y).toBeGreaterThanOrEqual(alturaDaBarra - 1);
  });

  test("(g) a 320px de largura, /previa não exige rolagem horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/previa");

    const [scrollWidth, clientWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);

    expect(
      scrollWidth,
      `/previa rola horizontalmente a 320px (scrollWidth ${scrollWidth} > clientWidth ${clientWidth})`,
    ).toBeLessThanOrEqual(clientWidth);
  });

  test("(h) todo botão e link das duas barras fixas mede ao menos 44px de altura", async ({ page }) => {
    await page.goto("/previa");

    const barras = [page.getByTestId("site-barra-superior"), page.getByTestId("site-barra-inferior")];

    for (const barra of barras) {
      const links = barra.getByRole("link");
      const total = await links.count();
      for (let indice = 0; indice < total; indice++) {
        const link = links.nth(indice);
        if (!(await link.isVisible())) continue; // a barra inferior não existe no desktop, e vice-versa.
        const caixa = await medirCaixa(link, "link visível da barra");
        expect(caixa.height,`${await link.textContent()} mede menos de 44px`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("(i) nenhum link da página aponta para /gestao", async ({ page }) => {
    await page.goto("/previa");

    const hrefs = await page.locator("a[href]").evaluateAll((elementos) =>
      elementos.map((elemento) => elemento.getAttribute("href") ?? ""),
    );

    const paraAPlataforma = hrefs.filter((href) => href.includes("/gestao"));
    expect(paraAPlataforma, `links para /gestao encontrados: ${paraAPlataforma.join(", ")}`).toEqual([]);
  });

  test("(j) o rodapé traz o Instagram e um link de WhatsApp com mensagem preenchida", async ({ page }) => {
    await page.goto("/previa");

    const rodape = page.getByTestId("site-rodape");
    await expect(rodape).toBeVisible();

    const linkInstagram = rodape.getByRole("link", { name: "Instagram" });
    await expect(linkInstagram).toHaveAttribute("href", /instagram\.com/);

    const linkWhatsapp = rodape.getByRole("link", { name: "WhatsApp" });
    const hrefWhatsapp = await linkWhatsapp.getAttribute("href");
    expect(hrefWhatsapp).not.toBeNull();
    expect(hrefWhatsapp!.startsWith("https://wa.me/")).toBe(true);
    const url = new URL(hrefWhatsapp!);
    // O número é o do site (`CONTEUDO_SITE.zap`, o real desde 02/10/2026).
    expect(url.pathname).toBe(`/${CONTEUDO_SITE.zap}`);
    expect(url.searchParams.get("text")?.length ?? 0).toBeGreaterThan(0);
  });

  // Achado da verificação da fase (29/09/2026, SIT-10): no celular a barra de cima mostrava os
  // dois botões fixos e "Encomendas" ficava CORTADO na borda da tela — em 375px lia-se "Encom". O
  // caso (g) não pegava: ele mede rolagem horizontal da PÁGINA, e um elemento que transborda de
  // uma barra `position: fixed` não aumenta a largura da página. Este caso mede o que importa — a
  // borda de cada alvo contra a borda da tela — e em toda a faixa, porque o mesmo defeito voltava
  // em 768px (a virada para desktop, quando os quatro links entram antes de caber).
  //
  // Mede também a outra metade do contrato: esconder os botões de cima no celular só é certo
  // porque a barra de baixo os entrega. Em NENHUMA largura os dois botões podem sumir das duas
  // barras ao mesmo tempo.
  test("(k) em nenhuma largura um alvo da barra de cima passa da borda, e Agenda/Encomendas estão sempre em alguma barra", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "Varre as larguras por conta própria — basta um projeto.");

    await page.goto("/previa");
    await page.evaluate(() => document.fonts.ready);

    // Quick 261213-2vu (13/12/2026): 1199 e 1200 entraram — a virada do link "Portfólio" da barra de cima.
    for (const largura of [320, 375, 393, 430, 767, 768, 800, 879, 880, 1024, 1199, 1200, 1280]) {
      await page.setViewportSize({ width: largura, height: 812 });
      await page.evaluate(() => document.fonts.ready);

      const medida = await page.evaluate(() => {
        const larguraDaTela = document.documentElement.clientWidth;
        const visivel = (e: Element) => {
          const caixa = e.getBoundingClientRect();
          return caixa.width > 0 && caixa.height > 0 && getComputedStyle(e).visibility !== "hidden";
        };
        const barraDeCima = document.querySelector('[data-testid="site-barra-superior"]');
        const alvos = barraDeCima ? [...barraDeCima.querySelectorAll("a, button")].filter(visivel) : [];
        const cortados = alvos
          .filter((e) => e.getBoundingClientRect().right > larguraDaTela + 0.5)
          .map((e) => `"${(e.textContent ?? "").trim()}" termina em ${Math.round(e.getBoundingClientRect().right)}`);
        const botaoVisivel = (id: string) =>
          [...document.querySelectorAll(`[data-testid="${id}"]`)].some(visivel);
        return {
          larguraDaTela,
          cortados,
          agendaAlcancavel: botaoVisivel("site-botao-agenda"),
          encomendasAlcancavel: botaoVisivel("site-botao-encomendas"),
        };
      });

      expect(medida.cortados, `a ${largura}px (tela de ${medida.larguraDaTela}px): ${medida.cortados.join(" ; ")}`).toEqual(
        [],
      );
      expect(medida.agendaAlcancavel, `a ${largura}px o botão Agenda não está em nenhuma barra`).toBe(true);
      expect(medida.encomendasAlcancavel, `a ${largura}px o botão Encomendas não está em nenhuma barra`).toBe(true);
    }
  });
});

// O caso equivalente para `#agenda`/`#encomendas` (a âncora dos botões fixos, não a da marca)
// está em tests/e2e/site-secoes.spec.ts, caso (b) — as seções existem a partir do plano 04.
async function irParaTopo(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 0));
}
void irParaTopo; // sem uso neste arquivo — mantido por se um caso futuro do traçador precisar.
