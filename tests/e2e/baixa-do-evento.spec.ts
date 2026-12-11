import { test, expect, type Page } from "@playwright/test";

import { segundaDaSemana } from "@/lib/agenda/semana";
import { ROTULO_CANCELAR_DATA } from "@/lib/agenda/textos";
import { FRASE_BAIXA_JA_FEITA, ROTULO_ABRIR_BAIXA, toastBaixaFeita } from "@/lib/agenda/textos-fichas";

import {
  baixaDoEvento,
  contasDoEvento,
  movimentosDoEvento,
  semearEventoPelaFichaNoPassado,
  semearFichaEvento,
  semearMaterialDeAula,
} from "./apoio/semear-fichas";
import { hojeNoAtelie, somarDiasAoHoje } from "./apoio/semear-financeiro";

// A baixa do evento (quick 261211-jgz, entrega 3 de 4; decisões do Theo no chat em 11/12/2026): "Aconteceu: dar
// baixa" registra quem veio, tira o material do Estoque (destino aula, ligado ao evento) e lança os outros custos
// como contas a pagar, numa transação, uma vez só (D-01..D-06, DP-02..DP-07); a folha mostra previsto × realizado
// (D-07); e o evento passado sem baixa aparece em "Falta dar baixa" no Início (D-08). Cada teste semeia o PRÓPRIO
// material, a PRÓPRIA ficha e o PRÓPRIO evento, num dia PASSADO reservado por caso e por projeto (40+, sempre fora
// do mês corrente — não mexe nos Números do mês nem nos testes `@vazio-historico`). Datas sempre pelo dia de
// Brasília (`hojeNoAtelie`/`somarDiasAoHoje`). Nomes com `[e2e]`.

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

function diaReservado(caso: number): string {
  const projeto = test.info().project.name === "celular" ? 1 : 0;
  return somarDiasAoHoje(-(40 + caso * 4 + projeto));
}

async function abrirFolhaDoEvento(page: Page, data: string, eventoId: string) {
  await page.goto(`/gestao/agenda?semana=${segundaDaSemana(data)}&evento=${eventoId}`);
  await expect(page.getByTestId("folha-evento")).toBeVisible();
}

async function abrirBaixa(page: Page) {
  await page.getByTestId("abrir-baixa").click();
  await expect(page.getByTestId("folha-baixa")).toBeVisible();
}

test.describe("baixa do evento", () => {
  test("dar baixa: material no Estoque, contas no Caixa, previsto × realizado e uma vez só", async ({ browser }) => {
    const contexto = await browser.newContext();
    const page = await contexto.newPage();
    await fazerLogin(page);
    const segunda = await contexto.newPage();

    const itemId = await semearMaterialDeAula(nomeUnico("Argila da baixa"));
    const fichaId = await semearFichaEvento({ nome: nomeUnico("Ficha da baixa"), itemId });
    const data = diaReservado(1);
    const titulo = nomeUnico("Oficina que aconteceu");
    const eventoId = await semearEventoPelaFichaNoPassado({ data, fichaId, titulo, veio: 2 });

    // As duas páginas abrem a folha da baixa ANTES de qualquer uma confirmar.
    await abrirFolhaDoEvento(page, data, eventoId);
    await expect(page.getByTestId("abrir-baixa")).toHaveText(ROTULO_ABRIR_BAIXA);
    await abrirBaixa(page);
    await abrirFolhaDoEvento(segunda, data, eventoId);
    await abrirBaixa(segunda);

    // A sugestão: 2 pessoas (as que vieram) e 1 un por pessoa × 2.
    const folha = page.getByTestId("folha-baixa");
    await expect(folha.getByTestId("baixa-pessoas")).toHaveValue("2");
    const linhaDoMaterial = folha.locator(`[data-testid="baixa-material-linha"][data-item-id="${itemId}"]`);
    await expect(linhaDoMaterial.getByTestId("baixa-material-quantidade")).toHaveValue("2");
    await expect(folha.getByTestId("baixa-custo-linha")).toHaveCount(1);

    // O custo avulso, e a confirmação.
    await folha.getByTestId("baixa-avulso-descricao").fill("Transporte");
    await folha.getByTestId("baixa-avulso-valor").fill("30,00");
    await folha.getByTestId("baixa-acrescentar-avulso").click();
    await expect(folha.getByTestId("baixa-custo-linha")).toHaveCount(2);
    await folha.getByTestId("baixa-dar-baixa").click();
    await expect(folha.getByTestId("baixa-confirmacao")).toBeVisible();
    await folha.getByTestId("baixa-confirmar").click();
    await expect(page.getByText(toastBaixaFeita(1, 2))).toBeVisible();

    // Pelo banco: 1 saída destino aula ligada ao evento; 2 contas (custo da ficha + Transporte), despesa, em
    // "Custos de eventos", em aberto, vencendo hoje; 2 pessoas.
    const movimentos = await movimentosDoEvento(eventoId);
    expect(movimentos).toEqual([{ itemId, destino: "aula", quantidadeMilesimos: -2000 }]);
    const contas = await contasDoEvento(eventoId);
    expect(contas).toHaveLength(2);
    for (const conta of contas) {
      expect(conta.tipo).toBe("despesa");
      expect(conta.emAberto).toBe(true);
      expect(conta.vencimento).toBe(hojeNoAtelie());
      expect(conta.categoriaChave).toBe("custos_evento");
    }
    expect(contas.map((conta) => conta.valorCentavos).sort((a, b) => a - b)).toEqual([2000, 3000]);
    expect(contas.some((conta) => conta.descricao.startsWith(`Transporte — ${titulo}`))).toBe(true);
    expect(await baixaDoEvento(eventoId)).toEqual({ pessoasVieram: 2 });

    // A folha do evento baixado: previsto × realizado, sem "Cancelar esta data" e sem o botão da baixa.
    const folhaDoEvento = page.getByTestId("folha-evento");
    await expect(folhaDoEvento.getByTestId("baixa-feita")).toBeVisible();
    const resultado = folhaDoEvento.getByTestId("resultado-do-evento");
    await expect(resultado).toBeVisible();
    await expect(resultado).toContainText("Previsto");
    await expect(resultado).toContainText("Realizado");
    await expect(resultado.getByTestId("resultado-contas").getByRole("link")).toHaveCount(2);
    await expect(folhaDoEvento.getByText(ROTULO_CANCELAR_DATA, { exact: true })).toHaveCount(0);
    await expect(folhaDoEvento.getByTestId("abrir-baixa")).toHaveCount(0);

    // A segunda página, aberta antes, tenta dar baixa de novo: recusa e nada a mais no banco.
    const folhaDaSegunda = segunda.getByTestId("folha-baixa");
    await folhaDaSegunda.getByTestId("baixa-dar-baixa").click();
    await expect(folhaDaSegunda.getByTestId("baixa-confirmacao")).toBeVisible();
    await folhaDaSegunda.getByTestId("baixa-confirmar").click();
    await expect(folhaDaSegunda.getByTestId("baixa-erro")).toHaveText(FRASE_BAIXA_JA_FEITA);
    expect(await movimentosDoEvento(eventoId)).toHaveLength(1);
    expect(await contasDoEvento(eventoId)).toHaveLength(2);

    await contexto.close();
  });

  test("pendente: o evento passado sem baixa aparece no Início e o link abre a folha", async ({ page }) => {
    await fazerLogin(page);
    const itemId = await semearMaterialDeAula(nomeUnico("Argila pendente"));
    const fichaId = await semearFichaEvento({ nome: nomeUnico("Ficha pendente"), itemId });
    const data = diaReservado(2);
    const titulo = nomeUnico("Oficina sem baixa");
    const eventoId = await semearEventoPelaFichaNoPassado({ data, fichaId, titulo, veio: 1 });

    await page.goto("/gestao");
    const pendentes = page.getByTestId("inicio-falta-baixa");
    await expect(pendentes).toBeVisible();
    const linha = pendentes.locator(`[data-testid="inicio-falta-baixa-linha"][data-id="${eventoId}"]`);
    await expect(linha).toContainText(titulo);
    await linha.click();
    await expect(page).toHaveURL(new RegExp(`[?&]evento=${eventoId}`));
    await expect(page.getByTestId("folha-evento").getByTestId("abrir-baixa")).toHaveText(ROTULO_ABRIR_BAIXA);
  });
});
