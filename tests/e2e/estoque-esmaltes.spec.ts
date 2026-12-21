import { randomUUID } from "node:crypto";

import { test, expect, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

import { jpegDeCor } from "./apoio/arquivos-sinteticos";
import { medirCaixa } from "./apoio/medir-caixa";
import {
  codigoUnico,
  darCodigo,
  desativarNoBanco,
  fotoNoBanco,
  materialPeloNome,
  saldoNoBanco,
  semearLinhasNoLivro,
  semearMaterial,
  trocarCategoriaNoBanco,
} from "./apoio/semear-estoque";

// A aba Esmaltes do Estoque (quick 261221-mri; `Claude outputs/esmaltes/BRIEFING.md`): o mostruário, os filtros, o
// consumo de 90 dias, o detalhe e a foto opcional — pela aba e pelas folhas de material. A lista é compartilhada
// pelos testes em paralelo: cada um semeia os próprios esmaltes (nome com sufixo, código aleatório), acha o cartão
// por `data-item-id` e nunca afirma total, contagem de grupo ou "só existem estes". As fotos são geradas em memória.

const CATEGORIA_ESMALTE = "Esmalte";
const ROTA_DA_ABA = "/gestao/estoque?aba=esmaltes";
const VERDE = { r: 63, g: 127, b: 120 };
const VERMELHO = { r: 201, g: 71, b: 47 };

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

async function fotoSintetica(cor = VERDE) {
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

// Um esmalte em gramas, sem código se ninguém pedir; `saldo` e `minimo` em gramas.
async function semearEsmalte(dados: {
  nome: string;
  codigo?: string;
  saldo?: number;
  minimo?: number;
}): Promise<string> {
  const id = await semearMaterial({
    nome: dados.nome,
    unidade: "g",
    categoriaCompra: CATEGORIA_ESMALTE,
    minimoMilesimos: dados.minimo === undefined ? undefined : dados.minimo * 1000,
  });
  if (dados.codigo) await darCodigo(id, dados.codigo);
  if (dados.saldo) {
    await semearLinhasNoLivro(id, [{ tipo: "entrada", quantidadeMilesimos: dados.saldo * 1000 }]);
  }
  return id;
}

async function abrirAba(page: Page) {
  await page.goto(ROTA_DA_ABA);
  await expect(page.getByTestId("aba-esmaltes")).toBeVisible();
}

// Põe a foto pelo círculo do cartão e devolve o nome do arquivo gravado.
async function porFotoPelaAba(page: Page, itemId: string): Promise<string> {
  await cartao(page, itemId).getByTestId("esmalte-foto-entrada").setInputFiles(await fotoSintetica());
  await esperarImagemCarregada(page, itemId);
  const arquivo = await fotoNoBanco(itemId);
  if (arquivo === null) throw new Error(`O material ${itemId} mostra a foto, mas o banco não tem o nome dela.`);
  return arquivo;
}

function enderecoDaFoto(arquivo: string | null): string {
  return `/gestao/api/estoque/fotos/${(arquivo ?? "").replace(".jpg", "")}`;
}

async function abrirDetalhe(page: Page, itemId: string): Promise<Locator> {
  await cartao(page, itemId).getByTestId("esmalte-nome").click();
  const folha = page.getByTestId("folha-esmalte");
  await expect(folha).toBeVisible();
  return folha;
}

async function abrirEdicaoPeloDetalhe(page: Page, itemId: string): Promise<Locator> {
  const detalhe = await abrirDetalhe(page, itemId);
  await detalhe.getByTestId("folha-esmalte-editar").click();
  const edicao = page.getByTestId("folha-editar-material");
  await expect(edicao).toBeVisible();
  await expect(detalhe).toHaveCount(0);
  return edicao;
}

async function salvarEdicao(edicao: Locator) {
  await edicao.getByTestId("editar-material-salvar").click();
  await expect(edicao).toBeHidden();
}

// "Peças · Esmalte" (a área na frente), ancorado no fim — o molde de `estoque-material.spec.ts`.
async function escolherCategoria(folha: Locator, nome: string) {
  const seletor = folha.getByTestId("novo-material-categoria");
  const valor = await seletor
    .locator("option", { hasText: new RegExp(` · ${nome}$`) })
    .first()
    .getAttribute("value");
  await seletor.selectOption(valor ?? "");
}

async function esperarSemRolagemHorizontal(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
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
    expect(endereco).toBe(`${enderecoDaFoto(arquivo)}?mini=1`);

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

  test("(1) sem esmalte nenhum, a aba explica e oferece + Novo material @vazio-global", async ({ page }) => {
    await fazerLogin(page);
    await page.goto(ROTA_DA_ABA);
    const vazio = page.getByTestId("esmaltes-vazio");
    await expect(vazio).toBeVisible();
    await expect(vazio).toContainText("Nenhum esmalte cadastrado ainda");
    await expect(vazio.getByTestId("estoque-vazio-novo-material")).toHaveText("+ Novo material");
    await expect(page.getByTestId("esmalte-cartao")).toHaveCount(0);
  });

  test("(2) entra o ativo da categoria Esmalte, na unidade do cadastro; outra categoria e o desativado, não", async ({
    page,
  }) => {
    const suf = sufixoUnico();
    const ativo = await semearEsmalte({ nome: `[e2e] Esmalte ativo ${suf}`, saldo: 340 });
    const desativado = await semearEsmalte({ nome: `[e2e] Esmalte desativado ${suf}`, saldo: 100 });
    await desativarNoBanco(desativado);
    const insumo = await semearMaterial({
      nome: `[e2e] Esmalte só no nome ${suf}`,
      unidade: "g",
      categoriaCompra: "Insumo",
    });

    await fazerLogin(page);
    await abrirAba(page);
    await expect(cartao(page, ativo).getByTestId("esmalte-tem")).toHaveText("340 g");
    await expect(cartao(page, desativado)).toHaveCount(0);
    await expect(cartao(page, insumo)).toHaveCount(0);
  });

  test("(3) os grupos seguem a letra do código e, dentro deles, a ordem do código", async ({ page }) => {
    const suf = sufixoUnico();
    const base = codigoUnico("B").slice(0, 5);
    // O segundo código tem o nome que viria primeiro: a ordem é do código, não do nome.
    const segundo = await semearEsmalte({ nome: `[e2e] Abacate ${suf}`, codigo: `${base}2` });
    const primeiro = await semearEsmalte({ nome: `[e2e] Zinabre ${suf}`, codigo: `${base}1` });
    const semCodigo = await semearEsmalte({ nome: `[e2e] Sem código ${suf}` });

    await fazerLogin(page);
    await abrirAba(page);
    const brilhantes = page.locator('[data-testid="esmaltes-grupo"][data-tipo="brilhante"]');
    await expect(brilhantes.getByRole("heading", { level: 2 })).toContainText("Brilhantes");
    const ids = await brilhantes
      .getByTestId("esmalte-cartao")
      .evaluateAll((cartoes) => cartoes.map((elemento) => elemento.getAttribute("data-item-id")));
    expect(ids).toContain(primeiro);
    expect(ids).toContain(segundo);
    expect(ids.indexOf(primeiro)).toBeLessThan(ids.indexOf(segundo));

    const grupoSemCodigo = page.locator('[data-testid="esmaltes-grupo"][data-tipo="sem_codigo"]');
    await expect(grupoSemCodigo.getByRole("heading", { level: 2 })).toContainText("Sem código");
    await expect(grupoSemCodigo.locator(`[data-item-id="${semCodigo}"]`)).toHaveCount(1);
    await expect(cartao(page, semCodigo).getByTestId("esmalte-codigo")).toHaveText("sem código");
  });

  test("(4) os números, a busca, o tipo e a visualização filtram e se somam", async ({ page }) => {
    const suf = sufixoUnico();
    const codigoOk = codigoUnico("B");
    const ok = await semearEsmalte({ nome: `[e2e] Céu de açaí ${suf}`, codigo: codigoOk, saldo: 1000, minimo: 250 });
    const acabando = await semearEsmalte({ nome: `[e2e] Menta ${suf}`, codigo: codigoUnico("A"), minimo: 250 });
    await semearLinhasNoLivro(acabando, [
      { tipo: "entrada", quantidadeMilesimos: 300_000 },
      { tipo: "saida", quantidadeMilesimos: -100_000 },
    ]);
    const zerado = await semearEsmalte({ nome: `[e2e] Lua ${suf}`, codigo: codigoUnico("R"), minimo: 250 });
    const semMinimo = await semearEsmalte({ nome: `[e2e] Areia ${suf}`, codigo: codigoUnico("B"), saldo: 500 });

    await fazerLogin(page);
    await abrirAba(page);
    await expect(cartao(page, ok).getByTestId("esmalte-selo")).toHaveText("ok");
    await expect(cartao(page, ok).getByTestId("esmalte-barra")).toHaveCount(1);
    await expect(cartao(page, semMinimo).getByTestId("esmalte-minimo")).toHaveText("sem mínimo");
    await expect(cartao(page, semMinimo).getByTestId("esmalte-barra")).toHaveCount(0);

    // Os números filtram.
    await page.getByTestId("esmaltes-numero-acabando").click();
    await expect(page.getByTestId("esmaltes-numero-acabando")).toHaveAttribute("aria-pressed", "true");
    await expect(cartao(page, acabando).getByTestId("esmalte-selo")).toHaveText("acabando");
    await expect(cartao(page, ok)).toHaveCount(0);
    await expect(cartao(page, semMinimo)).toHaveCount(0);

    await page.getByTestId("esmaltes-numero-sem-estoque").click();
    await expect(cartao(page, zerado).getByTestId("esmalte-selo")).toHaveText("sem estoque");
    await expect(cartao(page, acabando)).toHaveCount(0);

    // A busca acha pelo código e pelo nome sem acento.
    await page.getByTestId("esmaltes-numero-todos").click();
    const busca = page.getByTestId("esmaltes-busca");
    await busca.fill(codigoOk.toLowerCase());
    await expect(cartao(page, ok)).toBeVisible();
    await expect(cartao(page, zerado)).toHaveCount(0);
    await busca.fill(`ceu acai ${suf}`);
    await expect(cartao(page, ok)).toBeVisible();
    await expect(cartao(page, acabando)).toHaveCount(0);

    // O tipo se soma à busca e ao número: nada sobra, e "Limpar filtros" volta.
    await busca.fill(suf);
    await page.getByTestId("esmaltes-tipo-reagente").click();
    await expect(cartao(page, zerado)).toBeVisible();
    await expect(cartao(page, ok)).toHaveCount(0);
    await page.getByTestId("esmaltes-numero-acabando").click();
    await expect(page.getByTestId("esmaltes-sem-resultado")).toContainText("Nenhum esmalte com esse filtro.");
    await page.getByTestId("esmaltes-limpar-filtros").click();
    await expect(busca).toHaveValue("");
    for (const id of [ok, acabando, zerado, semMinimo]) {
      await expect(cartao(page, id)).toBeVisible();
    }

    // Lista: a linha dos números e o selo.
    await page.getByTestId("esmaltes-ver-lista").click();
    await expect(cartao(page, acabando).getByTestId("esmalte-linha")).toHaveText(
      "tem 200 g · mín. 250 g · gastou 100 g em 90 dias",
    );
    await expect(cartao(page, acabando).getByTestId("esmalte-selo")).toBeVisible();
    await expect(cartao(page, semMinimo).getByTestId("esmalte-linha")).toHaveText(
      "tem 500 g · sem mínimo · gastou — em 90 dias",
    );
  });

  test("(5) “Gastou em 90 dias” conta a saída de hoje, não a antiga nem o ajuste — e o detalhe estima os dias", async ({
    page,
  }) => {
    const suf = sufixoUnico();
    const usado = await semearEsmalte({ nome: `[e2e] Usado ${suf}`, codigo: codigoUnico("B") });
    await semearLinhasNoLivro(usado, [
      { tipo: "entrada", quantidadeMilesimos: 1_000_000, diasAtras: 101 },
      { tipo: "saida", quantidadeMilesimos: -200_000, diasAtras: 100 },
      { tipo: "ajuste", quantidadeMilesimos: -50_000, saldoContadoMilesimos: 750_000 },
      { tipo: "saida", quantidadeMilesimos: -300_000 },
    ]);
    const parado = await semearEsmalte({ nome: `[e2e] Parado ${suf}`, codigo: codigoUnico("B"), saldo: 500 });

    await fazerLogin(page);
    await abrirAba(page);
    await expect(cartao(page, usado).getByTestId("esmalte-tem")).toHaveText("450 g");
    await expect(cartao(page, usado).getByTestId("esmalte-gastou")).toHaveText("300 g");
    await expect(cartao(page, parado).getByTestId("esmalte-gastou")).toHaveText("—");

    // 450 g ÷ (300 g ÷ 90 dias) = 135 dias.
    const detalhe = await abrirDetalhe(page, usado);
    await expect(detalhe.getByTestId("folha-esmalte-gastou")).toHaveText("300 g");
    await expect(detalhe.getByTestId("folha-esmalte-dias")).toHaveText("135 dias");
    await detalhe.getByTestId("folha-esmalte-fechar").click();
    await expect(detalhe).toHaveCount(0);

    const semUso = await abrirDetalhe(page, parado);
    await expect(semUso.getByTestId("folha-esmalte-gastou")).toHaveText("—");
    await expect(semUso.getByTestId("folha-esmalte-dias")).toHaveCount(0);
  });

  test("(6) trocar e tirar a foto pelo detalhe: a antiga some, Cancelar mantém, e o saldo não muda", async ({
    page,
  }) => {
    const id = await semearEsmalte({
      nome: `[e2e] Troca de foto ${sufixoUnico()}`,
      codigo: codigoUnico("B"),
      saldo: 500,
    });
    await fazerLogin(page);
    await abrirAba(page);
    const primeira = await porFotoPelaAba(page, id);

    const detalhe = await abrirDetalhe(page, id);
    await detalhe.getByTestId("folha-esmalte-foto-entrada").setInputFiles(await fotoSintetica(VERMELHO));
    await expect(page.getByText("Foto trocada.")).toBeVisible();
    const segunda = await fotoNoBanco(id);
    expect(segunda).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    expect(segunda).not.toBe(primeira);
    await expect(detalhe.getByTestId("folha-esmalte-foto").getByTestId("esmalte-foto-imagem")).toHaveAttribute(
      "src",
      `${enderecoDaFoto(segunda)}?mini=1`,
    );
    expect((await page.request.get(enderecoDaFoto(primeira))).status()).toBe(404);
    expect((await page.request.get(enderecoDaFoto(segunda))).status()).toBe(200);

    const dialogo = page.getByTestId("dialogo-tirar-foto");
    await detalhe.getByTestId("folha-esmalte-tirar-foto").click();
    await expect(dialogo).toContainText("não dá para recuperar");
    await dialogo.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialogo).toHaveCount(0);
    expect(await fotoNoBanco(id)).toBe(segunda);

    await detalhe.getByTestId("folha-esmalte-tirar-foto").click();
    await dialogo.getByTestId("confirmar-tirar-foto").click();
    await expect(dialogo).toHaveCount(0);
    await expect(detalhe.getByTestId("esmalte-sem-foto")).toContainText("(opcional)");
    expect(await fotoNoBanco(id)).toBeNull();
    expect((await page.request.get(enderecoDaFoto(segunda))).status()).toBe(404);
    expect(await saldoNoBanco(id)).toBe(500_000);
    await expect(detalhe.getByTestId("folha-esmalte-tem")).toHaveText("500 g");
  });

  test("(7) a porta da foto: 401 sem sessão, 404 no que não existe, e a mini é um JPEG de 480 × 480", async ({
    page,
    browser,
  }) => {
    const id = await semearEsmalte({ nome: `[e2e] Porta ${sufixoUnico()}`, codigo: codigoUnico("B") });
    await fazerLogin(page);
    await abrirAba(page);
    const endereco = enderecoDaFoto(await porFotoPelaAba(page, id));

    const mini = await page.request.get(`${endereco}?mini=1`);
    expect(mini.status()).toBe(200);
    expect(mini.headers()["content-type"]).toContain("image/jpeg");
    const { format, width, height } = await sharp(await mini.body()).metadata();
    expect({ format, width, height }).toEqual({ format: "jpeg", width: 480, height: 480 });

    expect((await page.request.get(`/gestao/api/estoque/fotos/${randomUUID()}`)).status()).toBe(404);
    expect((await page.request.get("/gestao/api/estoque/fotos/nao-e-uma-foto")).status()).toBe(404);

    const semSessao = await browser.newContext();
    try {
      for (const caminho of [endereco, `${endereco}?mini=1`]) {
        expect((await semSessao.request.get(caminho, { maxRedirects: 0 })).status()).toBe(401);
      }
    } finally {
      await semSessao.close();
    }
  });

  test("(8) ampliar a foto: o Esc fecha só a ampliação, e o segundo fecha o detalhe", async ({ page }) => {
    const id = await semearEsmalte({ nome: `[e2e] Ampliar ${sufixoUnico()}`, codigo: codigoUnico("B") });
    await fazerLogin(page);
    await abrirAba(page);
    await porFotoPelaAba(page, id);

    // Com foto, o círculo do cartão também abre o detalhe.
    await cartao(page, id).getByTestId("esmalte-foto").click();
    const detalhe = page.getByTestId("folha-esmalte");
    await expect(detalhe).toBeVisible();
    await detalhe.getByTestId("folha-esmalte-foto").click();
    const ampliada = page.getByTestId("foto-ampliada");
    await expect(ampliada.getByTestId("foto-ampliada-imagem")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(ampliada).toHaveCount(0);
    await expect(detalhe).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(detalhe).toHaveCount(0);
  });

  test("(9) novo material: o campo só existe com Esmalte, a foto recusada não cria nada, e a boa nasce com ele", async ({
    page,
  }) => {
    const suf = sufixoUnico();
    // Material com movimentação manual: sem isso a página é a da primeira abertura, sem o cabeçalho nem a barra.
    await semearEsmalte({ nome: `[e2e] Âncora ${suf}`, saldo: 10 });
    const nome = `[e2e] Esmalte novo ${suf}`;

    await fazerLogin(page);
    await abrirAba(page);
    const noCelular = (page.viewportSize()?.width ?? 0) < 768;
    await page.getByTestId(noCelular ? "estoque-acao-fixa-material" : "estoque-novo-material").click();
    const folha = page.getByTestId("folha-novo-material");
    await expect(folha).toBeVisible();
    await folha.getByTestId("novo-material-nome").fill(nome);
    await folha.getByTestId("novo-material-unidade").selectOption("g");

    const campo = folha.getByTestId("novo-material-foto");
    const entrada = folha.getByTestId("novo-material-foto-entrada");
    const previa = folha.getByTestId("novo-material-foto-previa");
    await escolherCategoria(folha, "Insumo");
    await expect(campo).toHaveCount(0);
    await escolherCategoria(folha, CATEGORIA_ESMALTE);
    await expect(campo).toContainText("(opcional)");
    await entrada.setInputFiles(await fotoSintetica());
    await expect(previa).toBeVisible();

    // Trocar a categoria esconde o campo; voltar devolve a foto escolhida.
    await escolherCategoria(folha, "Insumo");
    await expect(campo).toHaveCount(0);
    await escolherCategoria(folha, CATEGORIA_ESMALTE);
    await expect(previa).toBeVisible();
    await folha.getByTestId("novo-material-foto-tirar").click();
    await expect(previa).toHaveCount(0);

    // Um texto com nome de foto: o servidor recusa, o erro aparece no campo e nada nasce.
    await entrada.setInputFiles({
      name: "foto.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("[e2e] isto não é uma foto\n"),
    });
    await expect(previa).toHaveCount(1);
    await folha.getByTestId("novo-material-cadastrar").click();
    const erro = folha.getByTestId("material-erro");
    await expect(erro).toBeVisible();
    await expect(erro).toHaveAttribute("data-campo", "foto");
    expect(await materialPeloNome(nome)).toBeNull();

    await entrada.setInputFiles(await fotoSintetica());
    await expect(erro).toHaveCount(0);
    await folha.getByTestId("novo-material-cadastrar").click();
    const movimentacao = page.getByTestId("folha-movimentacao");
    await expect(movimentacao).toBeVisible();
    await expect(movimentacao.getByTestId("folha-tipo-entrada")).toHaveAttribute("aria-checked", "true");
    await expect(movimentacao.getByTestId("folha-escolhido")).toContainText(nome);

    const id = await materialPeloNome(nome);
    if (id === null) throw new Error("O material novo não está no banco.");
    expect(await fotoNoBanco(id)).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    await abrirAba(page);
    await esperarImagemCarregada(page, id);
  });

  test("(10) editar pelo detalhe: sem mexer, a foto fica; Desfazer desiste; Tirar foto vale ao salvar", async ({
    page,
  }) => {
    const id = await semearEsmalte({
      nome: `[e2e] Editar ${sufixoUnico()}`,
      codigo: codigoUnico("B"),
      saldo: 500,
      minimo: 100,
    });
    await fazerLogin(page);
    await abrirAba(page);
    const arquivo = await porFotoPelaAba(page, id);

    let edicao = await abrirEdicaoPeloDetalhe(page, id);
    await edicao.getByTestId("editar-material-minimo").fill("300");
    await salvarEdicao(edicao);
    await expect(cartao(page, id).getByTestId("esmalte-minimo")).toHaveText("300 g");
    expect(await fotoNoBanco(id)).toBe(arquivo);

    edicao = await abrirEdicaoPeloDetalhe(page, id);
    await edicao.getByTestId("editar-material-foto-tirar").click();
    await expect(edicao.getByTestId("editar-material-foto-sai")).toHaveText("A foto sai quando você salvar.");
    await edicao.getByTestId("editar-material-foto-desfazer").click();
    await expect(edicao.getByTestId("editar-material-foto-sai")).toHaveCount(0);
    await salvarEdicao(edicao);
    expect(await fotoNoBanco(id)).toBe(arquivo);

    edicao = await abrirEdicaoPeloDetalhe(page, id);
    await edicao.getByTestId("editar-material-foto-tirar").click();
    await salvarEdicao(edicao);
    await expect(cartao(page, id).getByTestId("esmalte-sem-foto")).toBeVisible();
    expect(await fotoNoBanco(id)).toBeNull();
    await expect(cartao(page, id).getByTestId("esmalte-minimo")).toHaveText("300 g");
  });

  test("(11) mudar a categoria tira o material da aba sem apagar a foto; de volta a Esmalte, ela reaparece", async ({
    page,
  }) => {
    const suf = sufixoUnico();
    const id = await semearEsmalte({ nome: `[e2e] Muda de categoria ${suf}`, codigo: codigoUnico("B") });
    // Fica na aba quando o outro sai: sem ele, a página podia mostrar o vazio.
    const ancora = await semearEsmalte({ nome: `[e2e] Âncora ${suf}` });
    await fazerLogin(page);
    await abrirAba(page);
    const arquivo = await porFotoPelaAba(page, id);

    await trocarCategoriaNoBanco(id, "Insumo");
    await abrirAba(page);
    await expect(cartao(page, ancora)).toBeVisible();
    await expect(cartao(page, id)).toHaveCount(0);
    expect(await fotoNoBanco(id)).toBe(arquivo);

    await trocarCategoriaNoBanco(id, CATEGORIA_ESMALTE);
    await abrirAba(page);
    await esperarImagemCarregada(page, id);
  });

  test("(12) Registrar movimentação do detalhe abre a folha em Saída, com o esmalte escolhido", async ({ page }) => {
    const nome = `[e2e] Registrar ${sufixoUnico()}`;
    const id = await semearEsmalte({ nome, codigo: codigoUnico("B"), saldo: 500 });
    await fazerLogin(page);
    await abrirAba(page);
    const detalhe = await abrirDetalhe(page, id);
    await detalhe.getByTestId("folha-esmalte-registrar").click();
    const movimentacao = page.getByTestId("folha-movimentacao");
    await expect(movimentacao).toBeVisible();
    await expect(detalhe).toHaveCount(0);
    await expect(movimentacao.getByTestId("folha-tipo-saida")).toHaveAttribute("aria-checked", "true");
    await expect(movimentacao.getByTestId("folha-escolhido")).toContainText(nome);
  });

  test("(13) a 320px, com nome de 120 letras: nada rola de lado e os alvos têm 44px", async ({ page }) => {
    const nome = `[e2e] ${sufixoUnico()} esmalte brilhante verde de alta temperatura para pincel e imersão `
      .repeat(3)
      .slice(0, 120)
      .trim();
    const id = await semearEsmalte({ nome, codigo: codigoUnico("B"), saldo: 1_234_567, minimo: 1_000_000 });

    await page.setViewportSize({ width: 320, height: 720 });
    await fazerLogin(page);
    await abrirAba(page);
    await expect(cartao(page, id)).toBeVisible();
    await esperarSemRolagemHorizontal(page);

    const alvos = [
      ...["saldos", "historico", "destino", "esmaltes"].map((aba) => `estoque-aba-${aba}`),
      ...["todos", "acabando", "sem-estoque"].map((numero) => `esmaltes-numero-${numero}`),
      "esmaltes-tipo-todos",
      "esmaltes-tipo-brilhante",
      "esmaltes-ver-amostras",
      "esmaltes-ver-lista",
      "esmaltes-busca",
    ];
    for (const alvo of alvos) {
      const caixa = await medirCaixa(page.getByTestId(alvo), alvo);
      expect(caixa.height, alvo).toBeGreaterThanOrEqual(44);
      expect(caixa.x, alvo).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width, alvo).toBeLessThanOrEqual(320);
    }
    const nomeNoCartao = await medirCaixa(cartao(page, id).getByTestId("esmalte-nome"), "esmalte-nome");
    expect(nomeNoCartao.height).toBeGreaterThanOrEqual(44);

    await page.getByTestId("esmaltes-ver-lista").click();
    await expect(cartao(page, id).getByTestId("esmalte-linha")).toBeVisible();
    await esperarSemRolagemHorizontal(page);

    const detalhe = await abrirDetalhe(page, id);
    for (const alvo of ["folha-esmalte-registrar", "folha-esmalte-editar", "folha-esmalte-fechar"]) {
      const caixa = await medirCaixa(detalhe.getByTestId(alvo), alvo);
      expect(caixa.height, alvo).toBeGreaterThanOrEqual(44);
      expect(caixa.x + caixa.width, alvo).toBeLessThanOrEqual(320);
    }
    expect(await detalhe.evaluate((elemento) => elemento.scrollWidth <= elemento.clientWidth)).toBe(true);
    await esperarSemRolagemHorizontal(page);
  });
});
