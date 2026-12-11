import { test, expect, type Page } from "@playwright/test";

import { jpegDeCor } from "./apoio/arquivos-sinteticos";
import { diaEmBrasilia, semearFicha, semearOrdem, semearOrdemEncerrada } from "./apoio/semear-producao";
import { codigoUnico, semearLinhasDoPlano, semearMaterialDoPlano, type MaterialDoPlano } from "./apoio/semear-plano";

// Fotos por linha do plano, ficha da combinação e página "Combinações" (quick 261211-1tx, esmaltação —
// entrega 3; desenho do Theo no chat em 11/12/2026): a linha com argila e esmalte ganha "Fotos" no card
// Peças; a primeira foto do par cria a ficha (código = código da argila + código do esmalte); a ficha tem
// galeria, capa (marcada; senão a mais recente), observação por foto e geral, remover com confirmação e o
// mesmo esmalte em outras argilas. Cada teste semeia os PRÓPRIOS materiais (código único) e ordem — nada
// depende de a grade estar vazia. Nomes com `[e2e]`.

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

type Cenario = {
  nome: string;
  ordemId: string;
  argilaA: MaterialDoPlano;
  argilaB: MaterialDoPlano;
  esmalte: MaterialDoPlano;
};

// Uma ordem da casa, ativa, com uma peça de 12 em três linhas: argila A + esmalte (8), argila B + esmalte
// (3) e só a argila A, sem esmalte (1).
async function semearCenario(rotulo: string): Promise<Cenario> {
  const nome = nomeUnico(rotulo);
  const { fichaId } = await semearFicha({
    nome: `${nome} · ficha`,
    exclusiva: true,
    comItem: false,
    argilaMiligramas: 350_000,
    esmalteMiligramas: 40_000,
    larguraMm: 100,
    profundidadeMm: 100,
    alturaMm: 100,
    horasMilesimos: 500,
  });
  const ordemId = await semearOrdem({
    nome,
    tipo: "casa",
    caminho: "completo",
    status: "ativa",
    inicio: diaEmBrasilia(),
    etapasFeitas: [],
    pecas: [{ descricao: `${nome} · caneca`, quantidade: 12, fichaId }],
  });
  const [argilaA, argilaB, esmalte] = await Promise.all([
    semearMaterialDoPlano({ nome: `${nome} · argila A`, categoria: "argila", codigo: codigoUnico("A") }),
    semearMaterialDoPlano({ nome: `${nome} · argila B`, categoria: "argila", codigo: codigoUnico("L") }),
    semearMaterialDoPlano({ nome: `${nome} · esmalte`, categoria: "esmalte", codigo: codigoUnico("B") }),
  ]);
  await semearLinhasDoPlano(ordemId, 0, [
    { quantidade: 8, argilaItemId: argilaA.id, esmalteItemId: esmalte.id },
    { quantidade: 3, argilaItemId: argilaB.id, esmalteItemId: esmalte.id },
    { quantidade: 1, argilaItemId: argilaA.id },
  ]);
  return { nome, ordemId, argilaA, argilaB, esmalte };
}

function botaoFotos(page: Page, codigo: string) {
  return page.getByRole("button", { name: new RegExp(`^Fotos de ${codigo}:`) });
}

// Abre a folha "Fotos" da linha, escreve a observação (se houver) e manda as fotos pela galeria.
async function enviarFotos(page: Page, codigo: string, fotos: Buffer[], observacao?: string) {
  await botaoFotos(page, codigo).click();
  const folha = page.getByTestId("folha-fotos-da-linha");
  await expect(folha).toBeVisible();
  if (observacao) {
    await folha.getByTestId("folha-fotos-observacao").fill(observacao);
  }
  await folha.getByTestId("folha-fotos-galeria").setInputFiles(
    fotos.map((buffer, indice) => ({ name: `foto-${indice + 1}.jpg`, mimeType: "image/jpeg", buffer })),
  );
  // `.first()`: o toast de um envio anterior pode ainda estar na tela com o mesmo texto.
  await expect(
    page.getByText(fotos.length === 1 ? "Foto salva na ficha da combinação." : `${fotos.length} fotos salvas na ficha da combinação.`).first(),
  ).toBeVisible();
  await expect(folha.getByTestId("folha-fotos-foto")).toHaveCount(fotos.length, { timeout: 15_000 });
  return folha;
}

test.describe("combinacoes", () => {
  test("a linha com argila e esmalte guarda fotos, cria a ficha e a grade mostra a capa", async ({ page }) => {
    const cenario = await semearCenario("Fotos da linha");
    const codigo = `${cenario.argilaA.codigo}${cenario.esmalte.codigo}`;
    await fazerLogin(page);
    await page.goto(`/gestao/producao/${cenario.ordemId}`);

    // Duas linhas com argila e esmalte têm "Fotos" (nenhuma ainda); a linha só com argila não tem.
    await expect(page.getByTestId("linha-fotos")).toHaveCount(2);
    await expect(botaoFotos(page, codigo)).toHaveAttribute("aria-label", `Fotos de ${codigo}: nenhuma ainda — adicionar`);

    const folha = await enviarFotos(
      page,
      codigo,
      [await jpegDeCor(800, 600, { r: 60, g: 128, b: 120 }), await jpegDeCor(600, 800, { r: 70, g: 140, b: 130 })],
      "Duas demãos, com R40 por cima na borda",
    );
    await expect(folha.getByText("Duas demãos, com R40 por cima na borda")).toHaveCount(2);

    // Observação escrita DEPOIS do envio (pedido do Theo, 11/12/2026): cada foto já enviada tem a sua.
    const primeira = folha.getByTestId("folha-fotos-foto").first();
    await primeira.getByTestId("folha-fotos-foto-editar-observacao").click();
    await primeira.getByTestId("folha-fotos-foto-observacao-campo").fill("Escorreu um pouco no pé");
    await primeira.getByTestId("folha-fotos-foto-observacao-salvar").click();
    await expect(primeira.getByTestId("folha-fotos-foto-observacao")).toHaveText("Escorreu um pouco no pé");
    await expect(folha.getByText("Duas demãos, com R40 por cima na borda")).toHaveCount(1);

    await folha.getByTestId("folha-fotos-abrir-ficha").click();

    await expect(page).toHaveURL(/\/gestao\/combinacoes\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1, name: codigo })).toBeVisible();
    await expect(page.getByTestId("ficha-nomes")).toHaveText(`${cenario.nome} · argila A · ${cenario.nome} · esmalte`);
    await expect(page.getByTestId("ficha-foto")).toHaveCount(2);
    // Sem capa escolhida, o selo vai na mais recente — a primeira da galeria.
    await expect(page.getByTestId("ficha-foto").first().getByTestId("ficha-foto-selo-capa")).toBeVisible();
    await expect(page.getByTestId("ficha-foto-selo-capa")).toHaveCount(1);
    await expect(page.getByTestId("ficha-foto-ordem").first()).toHaveAttribute("href", `/gestao/producao/${cenario.ordemId}`);

    // O byte sai pela rota autenticada, como JPEG.
    const src = await page.getByTestId("ficha-foto").first().locator("img").getAttribute("src");
    expect(src).toMatch(/^\/gestao\/api\/combinacoes\/fotos\/[0-9a-f-]{36}$/);
    const resposta = await page.request.get(src ?? "");
    expect(resposta.status()).toBe(200);
    expect(resposta.headers()["content-type"]).toBe("image/jpeg");

    // A grade acha pelo código e mostra a capa.
    await page.goto("/gestao/combinacoes");
    await page.getByTestId("combinacoes-busca").fill(codigo.toLowerCase());
    const cartao = page.locator(`[data-testid="combinacao-cartao"][data-codigo="${codigo}"]`);
    await expect(cartao).toHaveCount(1);
    await expect(cartao.getByTestId("combinacao-capa")).toBeVisible();
    await page.getByTestId("combinacoes-busca").fill(`${codigo}zzz`);
    await expect(page.getByTestId("combinacoes-busca-vazia")).toBeVisible();

    // A volta à ordem: a linha conta 2.
    await page.goto(`/gestao/producao/${cenario.ordemId}`);
    await expect(botaoFotos(page, codigo)).toHaveAttribute("aria-label", `Fotos de ${codigo}: 2 fotos`);
  });

  test("na ficha: usar como capa, editar a observação, observação geral e remover com confirmação", async ({ page }) => {
    const cenario = await semearCenario("Ficha");
    const codigo = `${cenario.argilaA.codigo}${cenario.esmalte.codigo}`;
    await fazerLogin(page);
    await page.goto(`/gestao/producao/${cenario.ordemId}`);
    const folha = await enviarFotos(page, codigo, [
      await jpegDeCor(400, 400, { r: 200, g: 70, b: 50 }),
      await jpegDeCor(400, 400, { r: 210, g: 80, b: 60 }),
    ]);
    await folha.getByTestId("folha-fotos-abrir-ficha").click();
    await expect(page.getByTestId("ficha-foto")).toHaveCount(2);

    // A mais antiga (a última da galeria) vira a capa.
    const maisAntiga = page.getByTestId("ficha-foto").last();
    const idDaAntiga = await maisAntiga.getAttribute("data-foto-id");
    await maisAntiga.getByTestId("ficha-foto-usar-como-capa").click();
    await expect(page.getByText("Capa trocada.")).toBeVisible();
    await expect(page.locator(`[data-foto-id="${idDaAntiga}"]`).getByTestId("ficha-foto-selo-capa")).toBeVisible();
    await expect(page.getByTestId("ficha-foto-selo-capa")).toHaveCount(1);

    // A observação da foto.
    const alvo = page.locator(`[data-foto-id="${idDaAntiga}"]`);
    await alvo.getByTestId("ficha-foto-editar").click();
    await alvo.getByTestId("ficha-foto-observacao-campo").fill("Saiu da queima com o verde bem fechado");
    await alvo.getByTestId("ficha-foto-observacao-salvar").click();
    await expect(alvo.getByTestId("ficha-foto-observacao")).toHaveText("Saiu da queima com o verde bem fechado");

    // A observação geral (o reagente é observação, não combinação).
    await page.getByTestId("ficha-observacoes-campo").fill("Com Laguna R40 por cima fica azulado");
    await page.getByTestId("ficha-observacoes-salvar").click();
    await expect(page.getByText("Observações salvas.")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("ficha-observacoes-campo")).toHaveValue("Com Laguna R40 por cima fica azulado");

    // Remover a capa: pede confirmação dizendo o que se perde; a capa volta à mais recente.
    await page.locator(`[data-foto-id="${idDaAntiga}"]`).getByTestId("foto-combinacao-remover").click();
    const dialogo = page.getByTestId("dialogo-remover-foto-combinacao");
    await expect(dialogo).toContainText("não voltam");
    await dialogo.getByRole("button", { name: "Remover foto" }).click();
    await expect(page.getByText("Foto removida.")).toBeVisible();
    await expect(page.getByTestId("ficha-foto")).toHaveCount(1);
    await expect(page.getByTestId("ficha-foto").first().getByTestId("ficha-foto-selo-capa")).toBeVisible();
  });

  test("o mesmo esmalte em outra argila aparece como irmã, e cada par tem a sua ficha", async ({ page }) => {
    const cenario = await semearCenario("Irmãs");
    const codigoA = `${cenario.argilaA.codigo}${cenario.esmalte.codigo}`;
    const codigoB = `${cenario.argilaB.codigo}${cenario.esmalte.codigo}`;
    await fazerLogin(page);
    await page.goto(`/gestao/producao/${cenario.ordemId}`);
    let folha = await enviarFotos(page, codigoB, [await jpegDeCor(300, 300, { r: 90, g: 60, b: 95 })]);
    await folha.getByTestId("folha-fotos-fechar").click();
    folha = await enviarFotos(page, codigoA, [await jpegDeCor(300, 300, { r: 80, g: 55, b: 90 })]);
    await folha.getByTestId("folha-fotos-abrir-ficha").click();

    await expect(page.getByRole("heading", { level: 1, name: codigoA })).toBeVisible();
    const irma = page.getByTestId("ficha-irma");
    await expect(irma).toHaveCount(1);
    await expect(irma).toContainText(codigoB);
    await irma.click();
    await expect(page.getByRole("heading", { level: 1, name: codigoB })).toBeVisible();
    await expect(page.getByTestId("ficha-foto")).toHaveCount(1);
    await expect(page.getByTestId("ficha-irma")).toContainText(codigoA);
  });

  test("ordem cancelada não oferece Fotos, e a foto sem sessão é recusada", async ({ page, request }) => {
    const nome = nomeUnico("Cancelada com plano");
    const ordemId = await semearOrdemEncerrada({
      nome,
      tipo: "casa",
      quantidade: 4,
      inicio: diaEmBrasilia(),
      status: "cancelada",
      canceladaEm: diaEmBrasilia(),
    });
    const [argila, esmalte] = await Promise.all([
      semearMaterialDoPlano({ nome: `${nome} · argila`, categoria: "argila", codigo: codigoUnico("A") }),
      semearMaterialDoPlano({ nome: `${nome} · esmalte`, categoria: "esmalte", codigo: codigoUnico("B") }),
    ]);
    await semearLinhasDoPlano(ordemId, 0, [{ quantidade: 4, argilaItemId: argila.id, esmalteItemId: esmalte.id }]);

    await fazerLogin(page);
    await page.goto(`/gestao/producao/${ordemId}`);
    await expect(page.getByTestId("ordem-peca-plano-linha")).toHaveCount(1);
    await expect(page.getByTestId("linha-fotos")).toHaveCount(0);

    // O `request` do Playwright é um contexto à parte, sem os cookies da página: sem sessão.
    const semSessao = await request.get("/gestao/api/combinacoes/fotos/00000000-0000-4000-8000-000000000000");
    expect(semSessao.status()).toBe(401);
  });
});
