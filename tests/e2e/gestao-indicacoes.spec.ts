import { test, expect, type Browser, type Page } from "@playwright/test";

import { jpegDeCor } from "./apoio/arquivos-sinteticos";
import { lerIndicacaoPorTitulo, semearCliques, semearIndicacao } from "./apoio/semear-indicacoes";

// A gestão das indicações (quick 261215-0og; briefing §5 e §10, o protótipo, vista "Gestão"): criar pela tela (com a
// dica da loja, o afiliado automático, tipo novo, cupom e foto), editar, esconder e mostrar, reordenar, remover com
// "Desfazer" e o reflexo de cada um na página pública `/indicacoes`, que a ação revalida na hora (D-03). Cada teste
// cria as PRÓPRIAS indicações (título e tipo únicos, `[e2e]`) e acha as próprias linhas por `data-indicacao-id`;
// nenhum afirma condição global do banco.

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

function tipoUnico(): string {
  const projeto = test.info().project.name.slice(0, 3);
  return `E2E ${projeto} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

// Um aviso do `sonner` pelo texto, ainda de pé.
function aviso(page: Page, texto: string) {
  return page.locator('[data-sonner-toast][data-removed="false"]').filter({ hasText: texto });
}

function linha(page: Page, id: string) {
  return page.locator(`[data-testid="indicacao-linha"][data-indicacao-id="${id}"]`);
}

function folha(page: Page) {
  return page.getByTestId("folha-da-indicacao");
}

// Abre `/indicacoes` num contexto SEM sessão e devolve a página (quem chama fecha o contexto).
async function abrirSiteComoVisitante(browser: Browser) {
  const contexto = await browser.newContext();
  const visitante = await contexto.newPage();
  return { contexto, visitante };
}

// Recarrega `/indicacoes` até a condição valer (a revalidação do ISR pode levar uma visita).
async function ateValer(visitante: Page, condicao: () => Promise<void>) {
  await expect(async () => {
    await visitante.goto("/indicacoes");
    await condicao();
  }).toPass({ timeout: 20_000 });
}

// Cria pela tela uma indicação simples (link .example, tipo dado) e devolve o id lido do banco.
async function criarPelaTela(page: Page, titulo: string, tipo: string): Promise<string> {
  await page.goto("/gestao/indicacoes");
  await page.getByTestId("indicacoes-nova").click();
  await expect(folha(page)).toBeVisible();
  await folha(page).getByTestId("indicacao-campo-link").fill(`https://loja.e2e.example/${encodeURIComponent(titulo.slice(-10))}`);
  await folha(page).getByTestId("indicacao-campo-nome").fill(titulo);
  await folha(page).getByTestId("indicacao-campo-tipo").selectOption({ label: "+ Novo tipo…" });
  await folha(page).getByTestId("indicacao-campo-novo-tipo").fill(tipo);
  await folha(page).getByTestId("indicacao-gravar").click();
  await expect(aviso(page, "Indicação criada.").first()).toBeVisible();
  const noBanco = await lerIndicacaoPorTitulo(titulo);
  expect(noBanco).not.toBeNull();
  await expect(linha(page, noBanco!.id)).toBeVisible();
  return noBanco!.id;
}

test.describe("gestao indicacoes", () => {
  test("(a) criar pela tela: dica da loja, afiliado automático, tipo novo, cupom e foto; o visitante vê tudo", async ({
    page,
    browser,
    request,
  }) => {
    const sufixo = sufixoUnico();
    const titulo = `[e2e] Criada ${sufixo}`;
    const tipo = tipoUnico();
    await fazerLogin(page);
    await page.goto("/gestao/indicacoes");
    await page.getByTestId("indicacoes-nova").click();
    await expect(folha(page)).toBeVisible();

    await folha(page).getByTestId("indicacao-campo-link").fill(`https://www.mercadolivre.com.br/e2e-${sufixo}`);
    await expect(folha(page).getByTestId("indicacao-dica-loja")).toHaveText(
      "Loja: Mercado Livre. Marcamos como afiliado; desligue se não for.",
    );
    await expect(folha(page).getByTestId("indicacao-campo-afiliado")).toHaveAttribute("aria-checked", "true");

    await folha(page).getByTestId("indicacao-campo-nome").fill(titulo);
    await folha(page).getByTestId("indicacao-campo-nota").fill("Uma frase inventada para o teste.");
    await folha(page).getByTestId("indicacao-campo-tipo").selectOption({ label: "+ Novo tipo…" });
    await folha(page).getByTestId("indicacao-campo-novo-tipo").fill(tipo);
    await folha(page).getByTestId("indicacao-campo-cupom").fill("e2ecupom");
    await folha(page).getByTestId("indicacao-foto-entrada").setInputFiles({
      name: "foto.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegDeCor(800, 400, { r: 63, g: 127, b: 120 }),
    });
    await expect(folha(page).getByTestId("indicacao-foto-miniatura")).toBeVisible();
    await folha(page).getByTestId("indicacao-gravar").click();

    await expect(aviso(page, "Indicação criada.").first()).toBeVisible({ timeout: 15_000 });
    const noBanco = await lerIndicacaoPorTitulo(titulo);
    expect(noBanco).not.toBeNull();
    expect(noBanco!.cupom).toBe("E2ECUPOM");
    expect(noBanco!.afiliado).toBe(true);
    expect(noBanco!.foto_caminho).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    await expect(linha(page, noBanco!.id)).toBeVisible();

    const { contexto, visitante } = await abrirSiteComoVisitante(browser);
    try {
      const etiqueta = visitante.locator(`[data-testid="indicacao-etiqueta"][data-indicacao-id="${noBanco!.id}"]`);
      await ateValer(visitante, () => expect(etiqueta.first()).toBeVisible({ timeout: 2_000 }));
      await expect(etiqueta.first().getByTestId("indicacao-selo-afiliado")).toBeVisible();
      await expect(etiqueta.first().getByTestId("indicacao-cupom-texto")).toHaveText("E2ECUPOM");
      const imagem = etiqueta.first().getByTestId("indicacao-foto");
      await expect(imagem).toHaveCount(1);
      const src = (await imagem.getAttribute("src")) ?? "";
      const byte = await request.get(src);
      expect(byte.status()).toBe(200);
      expect(byte.headers()["content-type"]).toContain("image/jpeg");
    } finally {
      await contexto.close();
    }
  });

  test("(b) editar o nome: a página pública mostra o novo e não o velho", async ({ page, browser }) => {
    const sufixo = sufixoUnico();
    const antigo = `[e2e] Nome velho ${sufixo}`;
    const novo = `[e2e] Nome novo ${sufixo}`;
    await fazerLogin(page);
    const id = await criarPelaTela(page, antigo, tipoUnico());

    await linha(page, id).getByTestId("indicacao-editar").click();
    await expect(folha(page)).toBeVisible();
    await expect(folha(page).getByTestId("indicacao-campo-nome")).toHaveValue(antigo);
    await folha(page).getByTestId("indicacao-campo-nome").fill(novo);
    await folha(page).getByTestId("indicacao-gravar").click();
    await expect(aviso(page, "Indicação atualizada.").first()).toBeVisible();
    await expect(linha(page, id)).toContainText(novo);

    const { contexto, visitante } = await abrirSiteComoVisitante(browser);
    try {
      const etiqueta = visitante.locator(`[data-testid="indicacao-etiqueta"][data-indicacao-id="${id}"]`);
      await ateValer(visitante, () => expect(etiqueta.first()).toContainText(novo, { timeout: 2_000 }));
      await expect(visitante.getByText(antigo)).toHaveCount(0);
    } finally {
      await contexto.close();
    }
  });

  test("(c) esconder pelo interruptor tira do site e a foto responde 404; ligar de novo devolve", async ({
    page,
    browser,
    request,
  }) => {
    const sufixo = sufixoUnico();
    const titulo = `[e2e] Esconder ${sufixo}`;
    await fazerLogin(page);
    const id = await criarPelaTela(page, titulo, tipoUnico());

    // Uma foto, pela edição, para provar o portão da rota pública.
    await linha(page, id).getByTestId("indicacao-editar").click();
    await folha(page).getByTestId("indicacao-foto-entrada").setInputFiles({
      name: "foto.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegDeCor(640, 640, { r: 201, g: 71, b: 47 }),
    });
    await expect(folha(page).getByTestId("indicacao-foto-miniatura")).toBeVisible();
    await folha(page).getByTestId("indicacao-gravar").click();
    await expect(aviso(page, "Indicação atualizada.").first()).toBeVisible({ timeout: 15_000 });
    const comFoto = await lerIndicacaoPorTitulo(titulo);
    const fotoId = (comFoto!.foto_caminho ?? "").replace(/\.jpg$/, "");
    expect(fotoId).toMatch(/^[0-9a-f-]{36}$/);
    expect((await request.get(`/api/indicacoes/fotos/${fotoId}`)).status()).toBe(200);

    const interruptor = linha(page, id).getByRole("switch", { name: `Mostrar ${titulo} no site` });
    await expect(interruptor).toHaveAttribute("aria-checked", "true");
    await interruptor.click();
    await expect(aviso(page, "Escondida do site.").first()).toBeVisible();
    await expect(interruptor).toHaveAttribute("aria-checked", "false");
    expect((await request.get(`/api/indicacoes/fotos/${fotoId}`)).status()).toBe(404);

    const { contexto, visitante } = await abrirSiteComoVisitante(browser);
    try {
      const etiqueta = visitante.locator(`[data-testid="indicacao-etiqueta"][data-indicacao-id="${id}"]`);
      await ateValer(visitante, () => expect(etiqueta).toHaveCount(0, { timeout: 2_000 }));

      await interruptor.click();
      await expect(aviso(page, "Aparece no site.").first()).toBeVisible();
      await expect(interruptor).toHaveAttribute("aria-checked", "true");
      await ateValer(visitante, () => expect(etiqueta.first()).toBeVisible({ timeout: 2_000 }));
      expect((await request.get(`/api/indicacoes/fotos/${fotoId}`)).status()).toBe(200);
    } finally {
      await contexto.close();
    }
  });

  test("(d) reordenar: Descer a de cima inverte a ordem na gestão e no grupo do tipo no site", async ({
    page,
    browser,
  }) => {
    const sufixo = sufixoUnico();
    const tipo = tipoUnico();
    await fazerLogin(page);
    const primeira = await criarPelaTela(page, `[e2e] Primeira ${sufixo}`, tipo);
    const segunda = await criarPelaTela(page, `[e2e] Segunda ${sufixo}`, tipo);

    // A segunda entrou no TOPO (D-11): na gestão, ela vem antes da primeira.
    const ordemNaGestao = async () =>
      page
        .locator('[data-testid="indicacao-linha"]')
        .evaluateAll((linhas, ids) => linhas.map((l) => l.getAttribute("data-indicacao-id")).filter((id) => ids.includes(id ?? "")), [
          primeira,
          segunda,
        ]);
    expect(await ordemNaGestao()).toEqual([segunda, primeira]);

    // A ordem é UMA para a lista inteira: na suíte paralela, outro teste pode criar indicações entre as duas
    // (a nova entra no topo). Então "Descer" é clicado até a segunda passar a primeira — cada clique troca a
    // segunda com a vizinha de baixo, seja ela qual for (achado da varredura de 15/12/2026).
    const indiceDaSegunda = async () =>
      page
        .locator('[data-testid="indicacao-linha"]')
        .evaluateAll((linhas, id) => linhas.findIndex((l) => l.getAttribute("data-indicacao-id") === id), segunda);
    for (let clique = 0; clique < 15; clique++) {
      if (JSON.stringify(await ordemNaGestao()) === JSON.stringify([primeira, segunda])) break;
      const antes = await indiceDaSegunda();
      await linha(page, segunda).getByRole("button", { name: `Descer [e2e] Segunda ${sufixo}` }).click();
      await expect.poll(indiceDaSegunda).toBeGreaterThan(antes);
    }
    await expect.poll(ordemNaGestao).toEqual([primeira, segunda]);

    const { contexto, visitante } = await abrirSiteComoVisitante(browser);
    try {
      const grupo = visitante.locator(`[data-testid="indicacoes-grupo"][data-tipo="${tipo}"]`);
      await ateValer(visitante, async () => {
        const ids = await grupo
          .locator('[data-testid="indicacao-etiqueta"]')
          .evaluateAll((etiquetas) => etiquetas.map((e) => e.getAttribute("data-indicacao-id")));
        expect(ids).toEqual([primeira, segunda]);
      });
    } finally {
      await contexto.close();
    }
  });

  test("(e) remover: confirma dizendo o que se perde; Desfazer devolve; sem Desfazer, some do banco e do site", async ({
    page,
    browser,
  }) => {
    const sufixo = sufixoUnico();
    const titulo = `[e2e] Remover ${sufixo}`;
    await fazerLogin(page);
    const id = await criarPelaTela(page, titulo, tipoUnico());

    const removerPelaFolha = async () => {
      await linha(page, id).getByTestId("indicacao-editar").click();
      await folha(page).getByTestId("indicacao-remover").click();
      const dialogo = page.getByTestId("dialogo-remover-indicacao");
      await expect(dialogo).toBeVisible();
      await expect(dialogo).toContainText("histórico de");
      await expect(dialogo).toContainText("Mostrar no site");
      await dialogo.getByTestId("indicacao-confirmar-remover").click();
    };

    await removerPelaFolha();
    await expect(linha(page, id)).toHaveCount(0);
    const avisoDaRemocao = aviso(page, "Indicação removida.").first();
    await expect(avisoDaRemocao).toBeVisible();
    await avisoDaRemocao.getByRole("button", { name: "Desfazer" }).click();
    await expect(linha(page, id)).toBeVisible();
    expect(await lerIndicacaoPorTitulo(titulo)).not.toBeNull();

    await removerPelaFolha();
    await expect(linha(page, id)).toHaveCount(0);
    // O mouse fora do aviso: o sonner pausa o relógio com o ponteiro em cima.
    await page.mouse.move(0, 0);
    await expect(aviso(page, "Indicação removida.")).toHaveCount(0, { timeout: 12_000 });
    await expect.poll(() => lerIndicacaoPorTitulo(titulo), { timeout: 10_000 }).toBeNull();

    const { contexto, visitante } = await abrirSiteComoVisitante(browser);
    try {
      const etiqueta = visitante.locator(`[data-testid="indicacao-etiqueta"][data-indicacao-id="${id}"]`);
      await ateValer(visitante, () => expect(etiqueta).toHaveCount(0, { timeout: 2_000 }));
    } finally {
      await contexto.close();
    }
  });

  test("(f) cliques: a linha diz a soma dos últimos 30 dias", async ({ page }) => {
    const sufixo = sufixoUnico();
    const id = await semearIndicacao({
      titulo: `[e2e] Cliques ${sufixo}`,
      url: `https://cliques.e2e.example/${sufixo}`,
      tipo: tipoUnico(),
    });
    await semearCliques(id, [
      { diasAtras: 0, total: 3 },
      { diasAtras: 10, total: 2 },
      { diasAtras: 40, total: 5 },
    ]);
    await fazerLogin(page);
    await page.goto("/gestao/indicacoes");
    await expect(linha(page, id).getByTestId("indicacao-cliques")).toHaveText("5 cliques");
  });

  test("(g) a saúde das indicações responde ok; a foto da gestão sem sessão responde 401", async ({ request }) => {
    const saude = await request.get("/api/health/indicacoes");
    expect(saude.status()).toBe(200);
    expect(await saude.json()).toEqual({ status: "ok" });

    const semSessao = await request.get("/gestao/api/indicacoes/fotos/3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b");
    expect(semSessao.status()).toBe(401);
  });

  test("(h) link sem https: a frase diz o que fazer e nada é gravado", async ({ page }) => {
    const sufixo = sufixoUnico();
    const titulo = `[e2e] Sem https ${sufixo}`;
    await fazerLogin(page);
    await page.goto("/gestao/indicacoes");
    await page.getByTestId("indicacoes-nova").click();
    await folha(page).getByTestId("indicacao-campo-link").fill(`http://loja.e2e.example/${sufixo}`);
    await folha(page).getByTestId("indicacao-campo-nome").fill(titulo);
    await folha(page).getByTestId("indicacao-gravar").click();
    await expect(folha(page).getByTestId("folha-da-indicacao-erro")).toHaveText(
      "Cole o link completo, começando com https://",
    );
    await expect(folha(page).getByTestId("indicacao-campo-link")).toBeFocused();
    expect(await lerIndicacaoPorTitulo(titulo)).toBeNull();
  });
});
