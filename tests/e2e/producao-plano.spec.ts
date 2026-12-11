import { test, expect, type Page } from "@playwright/test";

import {
  baixasDaOrdemNoBanco,
  diaEmBrasilia,
  semearFicha,
  semearOrdem,
  semearOrdemEncerrada,
} from "./apoio/semear-producao";
import {
  codigoUnico,
  garantirTransparente,
  linhasDoPlanoNoBanco,
  semearLinhasDoPlano,
  semearMaterialDoPlano,
  type MaterialDoPlano,
} from "./apoio/semear-plano";

// O plano das peças e o "Material usado" por argila e esmalte (quick 261211-0zn, esmaltação — entrega 2;
// desenho do Theo no chat em 11/12/2026): o "Planejar" no canto do card Peças divide a peça em linhas
// (a primeira fica com o resto), escolhe argila e esmalte, marca "pintada" (põe o T00) e grava tudo no
// "Salvar"; o "Material usado" mostra uma linha por item do plano, com o previsto daquele item e os
// botões de baixa já no item. Cada teste semeia os PRÓPRIOS dados com sufixo único. Nomes com `[e2e]`.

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
  transparente: MaterialDoPlano;
  // Quick 261211-cj7: um insumo (categoria Insumo), que nenhum seletor do plano mostra.
  insumo: MaterialDoPlano;
};

// Uma ordem da CASA, ativa, com uma peça de 12 (ficha de 350 g de argila e 40 g de esmalte), duas
// argilas e um esmalte com código próprio (20 kg de saldo cada) e o Transparente T00.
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
    pecas: [{ descricao: `${nome} · prato`, quantidade: 12, fichaId }],
  });
  const [argilaA, argilaB, esmalte, transparente, insumo] = await Promise.all([
    semearMaterialDoPlano({ nome: `${nome} · argila A`, categoria: "argila", codigo: codigoUnico("A"), saldoKg: 20 }),
    semearMaterialDoPlano({ nome: `${nome} · argila B`, categoria: "argila", codigo: codigoUnico("L"), saldoKg: 20 }),
    semearMaterialDoPlano({ nome: `${nome} · esmalte`, categoria: "esmalte", codigo: codigoUnico("B"), saldoKg: 20 }),
    garantirTransparente(),
    // Quick 261211-cj7: um insumo (categoria Insumo) nunca aparece nos seletores do plano.
    semearMaterialDoPlano({ nome: `${nome} · insumo`, categoria: "insumo", codigo: codigoUnico("I") }),
  ]);
  return { nome, ordemId, argilaA, argilaB, esmalte, transparente, insumo };
}

test.describe("producao plano", () => {
  test("(a) Planejar: dividir, −/+, argila por linha, pintada põe o T00; Salvar volta ao texto e grava", async ({
    page,
  }) => {
    const c = await semearCenario("Planejar");
    await fazerLogin(page);
    await page.goto(`/gestao/producao/${c.ordemId}`);

    const bloco = page.getByTestId("ordem-pecas");
    // Vista normal: só texto, sem o antigo campo de a mais.
    await expect(bloco.getByTestId("ordem-a-mais")).toHaveCount(0);
    await expect(bloco.getByTestId("ordem-peca-plano-linha")).toHaveCount(0);
    await bloco.getByTestId("ordem-planejar").click();

    const editor = bloco.getByTestId("ordem-plano-editor");
    await expect(editor).toBeVisible();
    const linhas = editor.getByTestId("ordem-plano-linha");
    await expect(linhas).toHaveCount(1);
    await expect(linhas.nth(0).getByTestId("ordem-plano-quantidade")).toContainText("12 peças");
    await expect(linhas.nth(0)).toContainText("fica com o resto");
    // Casa: sem peças de segurança.
    await expect(editor.getByTestId("ordem-plano-a-mais")).toHaveCount(0);

    // Quick 261211-cj7: o seletor de argila lista só a categoria Argila; o de esmalte, só a Esmalte.
    const argilaDaLinha = linhas.nth(0).getByTestId("ordem-plano-argila");
    const esmalteDaLinha = linhas.nth(0).getByTestId("ordem-plano-esmalte");
    await expect(argilaDaLinha.locator(`option[value="${c.argilaA.id}"]`)).toHaveCount(1);
    await expect(argilaDaLinha.locator(`option[value="${c.argilaB.id}"]`)).toHaveCount(1);
    await expect(argilaDaLinha.locator(`option[value="${c.esmalte.id}"]`)).toHaveCount(0);
    await expect(argilaDaLinha.locator(`option[value="${c.insumo.id}"]`)).toHaveCount(0);
    await expect(esmalteDaLinha.locator(`option[value="${c.esmalte.id}"]`)).toHaveCount(1);
    await expect(esmalteDaLinha.locator(`option[value="${c.transparente.id}"]`)).toHaveCount(1);
    await expect(esmalteDaLinha.locator(`option[value="${c.argilaA.id}"]`)).toHaveCount(0);
    await expect(esmalteDaLinha.locator(`option[value="${c.insumo.id}"]`)).toHaveCount(0);
    await expect(editor.getByTestId("ordem-plano-sem-argila")).toHaveCount(0);
    await expect(editor.getByTestId("ordem-plano-sem-esmalte")).toHaveCount(0);

    await linhas.nth(0).getByTestId("ordem-plano-argila").selectOption(c.argilaA.id);
    await linhas.nth(0).getByTestId("ordem-plano-esmalte").selectOption(c.esmalte.id);
    await editor.getByTestId("ordem-plano-dividir").click();
    await expect(linhas).toHaveCount(2);
    await expect(linhas.nth(0).getByTestId("ordem-plano-quantidade")).toContainText("11 peças");
    await expect(linhas.nth(1).getByTestId("ordem-plano-quantidade")).toHaveText("1 peça");
    for (let i = 0; i < 3; i += 1) {
      await linhas.nth(1).getByTestId("ordem-plano-mais").click();
    }
    await expect(linhas.nth(0).getByTestId("ordem-plano-quantidade")).toContainText("8 peças");
    await expect(linhas.nth(1).getByTestId("ordem-plano-quantidade")).toHaveText("4 peças");

    await linhas.nth(1).getByTestId("ordem-plano-argila").selectOption(c.argilaB.id);
    await linhas.nth(1).getByTestId("ordem-plano-pintada").check();
    // "Pintada" põe o Transparente.
    await expect(linhas.nth(1).getByTestId("ordem-plano-esmalte")).toHaveValue(c.transparente.id);

    await editor.getByTestId("ordem-plano-salvar").click();
    await expect(page.getByText("Plano salvo.")).toBeVisible();
    await expect(editor).toHaveCount(0);

    const texto = bloco.getByTestId("ordem-peca-plano-linha-texto");
    await expect(texto).toHaveCount(2);
    await expect(texto.nth(0)).toHaveText(`8× ${c.argilaA.codigo} · ${c.esmalte.codigo} ${c.esmalte.nome}`);
    await expect(texto.nth(1)).toContainText(`4× ${c.argilaB.codigo} · T00`);
    await expect(texto.nth(1)).toContainText("pintada");

    expect(await linhasDoPlanoNoBanco(c.ordemId)).toEqual([
      { peca: 0, quantidade: 8, argilaItemId: c.argilaA.id, esmalteItemId: c.esmalte.id, pintada: false },
      { peca: 0, quantidade: 4, argilaItemId: c.argilaB.id, esmalteItemId: c.transparente.id, pintada: true },
    ]);

    // Material usado: uma linha por argila e por esmalte do plano, com o previsto de cada uma.
    const material = page.getByTestId("ordem-material");
    await expect(material.getByTestId("ordem-material-argila")).toHaveCount(0);
    const deA = material.locator(`[data-testid="ordem-material-item"][data-item-id="${c.argilaA.id}"]`);
    await expect(deA.getByTestId("ordem-material-rotulo")).toHaveText(`${c.argilaA.codigo} · ${c.argilaA.nome}`);
    await expect(deA.getByTestId("ordem-material-conta")).toHaveText("0 g de 2,8 kg");
    const deB = material.locator(`[data-testid="ordem-material-item"][data-item-id="${c.argilaB.id}"]`);
    await expect(deB.getByTestId("ordem-material-conta")).toHaveText("0 g de 1,4 kg");
    const doEsmalte = material.locator(`[data-testid="ordem-material-item"][data-item-id="${c.esmalte.id}"]`);
    await expect(doEsmalte.getByTestId("ordem-material-conta")).toHaveText("0 g de 320 g");
    const doT00 = material.locator(`[data-testid="ordem-material-item"][data-item-id="${c.transparente.id}"]`);
    await expect(doT00.getByTestId("ordem-material-conta")).toHaveText("0 g de 160 g");
  });

  test("(b) Baixa total na linha de uma argila do plano: item já escolhido, o que falta dele, grava ligada ao item", async ({
    page,
  }) => {
    const c = await semearCenario("Baixa por item");
    await semearLinhasDoPlano(c.ordemId, 0, [
      { quantidade: 8, argilaItemId: c.argilaA.id, esmalteItemId: c.esmalte.id },
      { quantidade: 4, argilaItemId: c.argilaB.id },
    ]);
    await fazerLogin(page);
    await page.goto(`/gestao/producao/${c.ordemId}`);

    const material = page.getByTestId("ordem-material");
    const deA = material.locator(`[data-testid="ordem-material-item"][data-item-id="${c.argilaA.id}"]`);
    await deA.getByTestId("ordem-baixa-total-item").click();

    const folha = page.getByTestId("folha-baixa");
    await expect(
      folha.getByRole("heading", { name: `Baixa total · ${c.argilaA.codigo} · ${c.argilaA.nome}` }),
    ).toBeVisible();
    await expect(folha.getByTestId("folha-baixa-escolhido")).toHaveAttribute("data-item-id", c.argilaA.id);
    await expect(folha.getByLabel("Quantidade medida")).toHaveValue("2,8");
    await folha.getByTestId("folha-baixa-dar").click();
    await expect(page.getByText(`Baixa registrada: 2,8 kg de ${c.argilaA.nome}.`)).toBeVisible();

    await expect(deA.getByTestId("ordem-material-conta")).toHaveText("2,8 kg de 2,8 kg");
    await expect(deA.getByTestId("ordem-material-situacao")).toHaveText("previsto todo baixado");
    // A outra argila não se mexeu; a lista de baixas feitas não existe mais.
    const deB = material.locator(`[data-testid="ordem-material-item"][data-item-id="${c.argilaB.id}"]`);
    await expect(deB.getByTestId("ordem-material-conta")).toHaveText("0 g de 1,4 kg");
    await expect(material.getByTestId("ordem-baixas-feitas")).toHaveCount(0);

    const noBanco = await baixasDaOrdemNoBanco(c.ordemId);
    expect(noBanco).toHaveLength(1);
    expect(noBanco[0]).toMatchObject({
      itemId: c.argilaA.id,
      quantidadeMilesimos: -2800,
      materialDaOrdem: "argila",
      encomendaId: c.ordemId,
    });
  });

  test("(c) remover linha pede confirmação e devolve as peças à primeira; Cancelar descarta tudo", async ({
    page,
  }) => {
    const c = await semearCenario("Remover linha");
    await semearLinhasDoPlano(c.ordemId, 0, [
      { quantidade: 8, argilaItemId: c.argilaA.id },
      { quantidade: 4, argilaItemId: c.argilaB.id },
    ]);
    await fazerLogin(page);
    await page.goto(`/gestao/producao/${c.ordemId}`);

    const bloco = page.getByTestId("ordem-pecas");
    await expect(bloco.getByTestId("ordem-peca-plano-linha")).toHaveCount(2);
    await bloco.getByTestId("ordem-planejar").click();
    const editor = bloco.getByTestId("ordem-plano-editor");
    const linhas = editor.getByTestId("ordem-plano-linha");
    // A primeira linha não tem remover.
    await expect(linhas.nth(0).getByTestId("ordem-plano-remover")).toHaveCount(0);

    await linhas.nth(1).getByTestId("ordem-plano-remover").click();
    const confirmar = page.getByTestId("ordem-plano-confirmar-remover");
    await expect(confirmar).toContainText("As 4 peças voltam para a primeira linha");
    await confirmar.getByTestId("ordem-plano-confirmar-remover-sim").click();
    await expect(linhas).toHaveCount(1);
    await expect(linhas.nth(0).getByTestId("ordem-plano-quantidade")).toContainText("12 peças");

    // Cancelar: nada foi gravado — a vista volta com as duas linhas.
    await editor.getByTestId("ordem-plano-cancelar").click();
    await expect(bloco.getByTestId("ordem-peca-plano-linha")).toHaveCount(2);
    expect(await linhasDoPlanoNoBanco(c.ordemId)).toHaveLength(2);
  });

  test("(d) a folha impressa traz as linhas do plano; ordem cancelada não tem Planejar", async ({ page }) => {
    const c = await semearCenario("Folha e cancelada");
    await semearLinhasDoPlano(c.ordemId, 0, [
      { quantidade: 9, argilaItemId: c.argilaA.id, esmalteItemId: c.esmalte.id },
      { quantidade: 3, argilaItemId: c.argilaB.id, esmalteItemId: c.transparente.id, pintada: true },
    ]);
    await fazerLogin(page);
    await page.goto(`/gestao/producao/${c.ordemId}/imprimir`);
    const plano = page.getByTestId("folha-ordem-plano-linha");
    await expect(plano).toHaveCount(2);
    await expect(plano.nth(0)).toHaveText(`9× ${c.argilaA.codigo} · ${c.esmalte.codigo} ${c.esmalte.nome}`);
    await expect(plano.nth(1)).toContainText("pintada");

    const cancelada = await semearOrdemEncerrada({
      nome: nomeUnico("Cancelada sem Planejar"),
      tipo: "casa",
      quantidade: 3,
      inicio: diaEmBrasilia(),
      status: "cancelada",
      canceladaEm: diaEmBrasilia(),
    });
    await page.goto(`/gestao/producao/${cancelada}`);
    await expect(page.getByTestId("ordem-pecas")).toBeVisible();
    await expect(page.getByTestId("ordem-planejar")).toHaveCount(0);
  });
});
