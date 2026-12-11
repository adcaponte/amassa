import { test, expect, type Page } from "@playwright/test";

import { fraseVendaContinuaAoCancelar, TOAST_CONTRATADO_CANCELADO } from "@/lib/agenda/textos-fichas";
import { TOAST_LANCADO } from "@/lib/agenda/textos";
import { formatarReais } from "@/lib/financeiro/formato";
import { formatarDiaMes } from "@/lib/producao/calendario";

import { eventoNoBanco } from "./apoio/semear-agenda";
import {
  eventoPelaFichaNoBanco,
  parcelasDaVenda,
  semearClienteDoEvento,
  semearFichaDeTipo,
  semearMaterialDeAula,
  vendaCanceladaNoBanco,
} from "./apoio/semear-fichas";
import { hojeNoAtelie, somarDiasAoHoje } from "./apoio/semear-financeiro";

// Os eventos lançados pela ficha (quick 261211-guo, entrega 2 de 4; decisões do Theo no chat em 11/12/2026):
// a aula avulsa por uma ficha, com tema e a cópia do dia (D-01..D-03); o evento contratado com a venda e as
// parcelas em aberto até a véspera (D-04..D-07); a folha dele (D-09); fora do site (D-08); e cancelar com a
// venda ativa (D-10, DP-09). Cada teste semeia o PRÓPRIO material, a PRÓPRIA ficha e o PRÓPRIO cliente, e usa
// um dia reservado por caso e por projeto (90+, dentro da janela de 6 meses do site e longe dos outros
// arquivos). Datas sempre pelo dia de Brasília (`hojeNoAtelie`/`somarDiasAoHoje`). Nomes com `[e2e]`.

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

function diaReservado(caso: number): number {
  const projeto = test.info().project.name === "celular" ? 1 : 0;
  return 90 + caso * 4 + projeto;
}

function folha(page: Page) {
  return page.getByTestId("folha-lancar");
}

async function abrirFolhaNoDia(page: Page, data: string) {
  await page.goto(`/gestao/agenda?semana=${data}`);
  await page.getByTestId(`agenda-dia-${data}`).getByTestId("agenda-lancar-no-dia").click();
  await expect(folha(page)).toBeVisible();
  await expect(folha(page).getByTestId("lancar-data")).toHaveValue(data);
}

function cartaoComTitulo(page: Page, data: string, titulo: string) {
  return page.getByTestId(`agenda-dia-${data}`).getByTestId("agenda-cartao").filter({ hasText: titulo });
}

// Abre a folha do evento pelo cartão e devolve o id dele.
async function abrirEvento(page: Page, data: string, titulo: string): Promise<string> {
  const cartao = cartaoComTitulo(page, data, titulo);
  await expect(cartao).toHaveCount(1);
  const id = await cartao.getAttribute("data-evento-id");
  expect(id).not.toBeNull();
  await cartao.click();
  await expect(page).toHaveURL(new RegExp(`[?&]evento=${id}`));
  return id ?? "";
}

type Contratado = {
  titulo: string;
  clienteId: string;
  clienteNome: string;
  convidados: string;
  local: "atelie" | "cliente";
  endereco?: string;
  valor?: string;
  fichaId?: string;
  vezes?: string;
};

// Preenche a pílula "Evento contratado" (a folha já aberta no dia).
async function preencherContratado(page: Page, dados: Contratado) {
  const f = folha(page);
  await f.getByTestId("lancar-tipo-contratado").click();
  await expect(f.getByTestId("lancar-tipo-contratado")).toHaveAttribute("aria-checked", "true");
  await expect(f.getByTestId("lancar-gravar")).toHaveText("Lançar evento");
  if (dados.fichaId) {
    await f.getByTestId("lancar-ficha").selectOption(dados.fichaId);
  }
  await f.getByRole("combobox", { name: "Cliente" }).fill(dados.clienteNome);
  await f.locator(`[data-testid="seletor-opcao"][data-cliente-id="${dados.clienteId}"]`).click();
  await f.getByTestId("lancar-nome").fill(dados.titulo);
  await f.getByTestId("lancar-inicio").fill("15:00");
  await f.getByTestId("lancar-fim").fill("18:00");
  await f.getByTestId("lancar-convidados").fill(dados.convidados);
  await f.getByTestId(`lancar-local-${dados.local}`).click();
  if (dados.endereco) {
    await f.getByTestId("lancar-endereco").fill(dados.endereco);
  }
  if (dados.valor) {
    await f.getByTestId("lancar-valor").fill(dados.valor);
  }
  if (dados.vezes) {
    await f.getByTestId("lancar-cobranca-parcelado").click();
    await f.getByTestId("lancar-vezes").fill(dados.vezes);
  }
}

async function gravarContratado(page: Page) {
  await folha(page).getByTestId("lancar-gravar").click();
  await expect(page.getByText(/^Evento lançado\. A venda nº \d+ está no Financeiro/).first()).toBeVisible();
  await expect(folha(page)).toHaveCount(0);
}

function mesesEntre(de: string, ate: string): number {
  const [anoDe, mesDe] = de.split("-").map(Number);
  const [anoAte, mesAte] = ate.split("-").map(Number);
  return (anoAte - anoDe) * 12 + (mesAte - mesDe);
}

test.describe("eventos pela ficha", () => {
  test("(a) aula avulsa pela ficha: título, vagas e preço preenchidos, tema digitado; a folha do evento mostra a ficha e o tema; a cópia do dia no banco", async ({
    page,
  }) => {
    const dia = somarDiasAoHoje(diaReservado(0));
    const nomeDaFicha = nomeUnico("Aula de aquarela");
    const itemId = await semearMaterialDeAula(nomeUnico("Papel de aula"));
    const fichaId = await semearFichaDeTipo({
      nome: nomeDaFicha,
      itemId,
      tipo: "aula_avulsa",
      vagas: 7,
      precoPessoaCentavos: 6500,
    });

    await fazerLogin(page);
    await abrirFolhaNoDia(page, dia);
    const f = folha(page);
    await expect(f.getByTestId("lancar-tipo-avulsa")).toHaveAttribute("aria-checked", "true");
    await f.getByTestId("lancar-ficha").selectOption(fichaId);
    await expect(f.getByTestId("lancar-nome")).toHaveValue(nomeDaFicha);
    await expect(f.getByTestId("lancar-vagas")).toHaveValue("7");
    await expect(f.getByTestId("lancar-preco")).toHaveValue("65,00");
    await f.getByTestId("lancar-tema").fill("Inverno na janela");
    await f.getByTestId("lancar-inicio").fill("15:00");
    await f.getByTestId("lancar-fim").fill("17:30");
    await f.getByTestId("lancar-gravar").click();
    await expect(page.getByText(TOAST_LANCADO).first()).toBeVisible();
    await expect(folha(page)).toHaveCount(0);

    const cartao = cartaoComTitulo(page, dia, nomeDaFicha);
    await expect(cartao.getByTestId("cartao-tema")).toHaveText("Inverno na janela");
    const id = await abrirEvento(page, dia, nomeDaFicha);
    await expect(page.getByTestId("folha-evento-ficha")).toContainText(nomeDaFicha);
    await expect(page.getByTestId("folha-evento-tema")).toHaveText("Inverno na janela");

    const noBanco = await eventoPelaFichaNoBanco(id);
    expect(noBanco).toMatchObject({
      tipo: "avulsa",
      fichaEventoId: fichaId,
      nomeNaCopia: nomeDaFicha,
      pessoasNaCopia: 7,
      tema: "Inverno na janela",
    });
  });

  test("(b) evento contratado parcelado pela ficha de aniversário: a prévia com 3 parcelas até a véspera; a folha com as parcelas em aberto; o link abre a venda no Caixa, que o Corrigir não refaz", async ({
    page,
  }) => {
    const deslocamento = diaReservado(1);
    const dia = somarDiasAoHoje(deslocamento);
    const vespera = somarDiasAoHoje(deslocamento - 1);
    const nomeDaFicha = nomeUnico("Aniversário infantil");
    const itemId = await semearMaterialDeAula(nomeUnico("Avental de aula"));
    const fichaId = await semearFichaDeTipo({
      nome: nomeDaFicha,
      itemId,
      tipo: "aniversario",
      vagas: 15,
      pacoteCentavos: 90000,
      pacoteAtePessoas: 10,
      extraPessoaCentavos: 6000,
    });
    const clienteNome = nomeUnico("Cliente Inventada");
    const clienteId = await semearClienteDoEvento({ nome: clienteNome, telefone: "(62) 9 0000-0000" });
    const titulo = nomeUnico("Aniversário do Davi");
    const endereco = "Rua das Cigarras, 140 — Setor Inventado";

    await fazerLogin(page);
    await abrirFolhaNoDia(page, dia);
    await preencherContratado(page, {
      titulo,
      clienteId,
      clienteNome,
      convidados: "12",
      local: "cliente",
      endereco,
      fichaId,
      vezes: "3",
    });
    const f = folha(page);
    // Pacote de R$ 900,00 até 10 + 2 × R$ 60,00 = R$ 1.020,00, sugerido pela ficha (não editado).
    await expect(f.getByTestId("lancar-valor")).toHaveValue("1020,00");
    const previa = f.getByTestId("lancar-previa-parcela");
    await expect(previa).toHaveCount(3);
    await expect(previa.first()).toHaveAttribute("data-vencimento", hojeNoAtelie());
    await expect(previa.last()).toHaveAttribute("data-vencimento", vespera);
    await gravarContratado(page);

    const cartao = cartaoComTitulo(page, dia, titulo);
    await expect(cartao.getByTestId("cartao-contratado")).toHaveText("12 convidados · no local do cliente");
    const id = await abrirEvento(page, dia, titulo);
    const detalhe = page.getByTestId("detalhe-contratado");
    await expect(detalhe.getByTestId("contratado-cliente")).toContainText(clienteNome);
    await expect(detalhe.getByTestId("contratado-convidados")).toHaveText("12 convidados");
    await expect(detalhe.getByTestId("contratado-local")).toContainText(endereco);
    await expect(detalhe.getByTestId("contratado-valor")).toHaveText(/R\$\s1\.020,00/);
    const parcelas = detalhe.getByTestId("contratado-parcela");
    await expect(parcelas).toHaveCount(3);
    for (let indice = 0; indice < 3; indice += 1) {
      await expect(parcelas.nth(indice)).toHaveAttribute("data-situacao", "em_aberto");
    }
    await expect(parcelas.last()).toContainText(`Em aberto · vence ${formatarDiaMes(vespera)}`);
    await expect(page.getByTestId("quem-vem")).toHaveCount(0);

    const noBanco = await eventoPelaFichaNoBanco(id);
    expect(noBanco).toMatchObject({
      tipo: "contratado",
      fichaEventoId: fichaId,
      nomeNaCopia: nomeDaFicha,
      pessoasNaCopia: 12,
      vagas: 12,
      clienteId,
      local: "cliente",
      endereco,
      publico: false,
    });
    const documentoId = noBanco?.documentoId ?? "";
    const daVenda = await parcelasDaVenda(documentoId);
    expect(daVenda.map((parcela) => parcela.pago)).toEqual([false, false, false]);
    expect(daVenda.reduce((soma, parcela) => soma + parcela.valorCentavos, 0)).toBe(102000);
    expect(daVenda[2].vencimento).toBe(vespera);

    await detalhe.getByTestId("contratado-abrir-venda").click();
    await expect(page).toHaveURL(new RegExp(`/gestao/financeiro\\?aba=caixa&documentoId=${documentoId}`));
    const documento = page.getByTestId("documento-detalhe");
    await expect(documento).toBeVisible();
    await expect(documento).toContainText(clienteNome);
    await expect(documento.getByTestId("documento-parcela")).toHaveCount(3);
    // DP-10: a venda do contratado é origem Agenda — o Corrigir não aparece, a explicação sim.
    await expect(documento.getByTestId("documento-corrigir")).toHaveCount(0);
    await expect(documento.getByTestId("documento-sem-corrigir")).toBeVisible();
  });

  test("(c) fora do site: no mesmo dia, a aula pública aparece em /previa e o evento contratado não aparece em lugar nenhum do HTML", async ({
    page,
  }) => {
    const dia = somarDiasAoHoje(diaReservado(2));
    const clienteNome = nomeUnico("Cliente Reservada");
    const clienteId = await semearClienteDoEvento({ nome: clienteNome });
    const contratado = nomeUnico("Festa fechada");
    const aula = nomeUnico("Aula aberta");

    await fazerLogin(page);
    await abrirFolhaNoDia(page, dia);
    await preencherContratado(page, {
      titulo: contratado,
      clienteId,
      clienteNome,
      convidados: "8",
      local: "atelie",
      valor: "500,00",
    });
    await gravarContratado(page);
    await expect(cartaoComTitulo(page, dia, contratado)).toHaveCount(1);

    // A aula pública lançada PELA TELA revalida /previa — com o contratado já gravado no mesmo dia.
    await abrirFolhaNoDia(page, dia);
    const f = folha(page);
    await f.getByTestId("lancar-nome").fill(aula);
    await f.getByTestId("lancar-inicio").fill("09:00");
    await f.getByTestId("lancar-fim").fill("11:00");
    await f.getByTestId("lancar-vagas").fill("5");
    await f.getByTestId("lancar-preco").fill("80");
    await f.getByTestId("lancar-publico").click();
    await f.getByTestId("lancar-gravar").click();
    await expect(folha(page)).toHaveCount(0);

    await page.goto("/previa");
    const viva = page.getByTestId("site-agenda-viva");
    await expect(viva).toBeVisible();
    await viva.getByRole("tab", { name: "Calendário" }).click();
    const calendario = page.getByTestId("site-calendario");
    for (let passo = 0; passo < mesesEntre(hojeNoAtelie(), dia); passo += 1) {
      await calendario.getByRole("button", { name: "Próximo mês" }).click();
    }
    await calendario.locator(`[data-testid="site-dia"][data-data="${dia}"]`).click();
    await expect(calendario.getByTestId("site-cartao-evento").filter({ hasText: aula })).toHaveCount(1);
    const html = await page.content();
    expect(html).not.toContain(contratado);
    expect(html).not.toContain(clienteNome);
  });

  test("(d) cancelar o contratado com a venda ativa sempre confirma, diz que a venda continua e leva ao Financeiro; a venda não é cancelada", async ({
    page,
  }) => {
    const dia = somarDiasAoHoje(diaReservado(3));
    const clienteNome = nomeUnico("Cliente Desistente");
    const clienteId = await semearClienteDoEvento({ nome: clienteNome });
    const titulo = nomeUnico("Confraternização cancelada");

    await fazerLogin(page);
    await abrirFolhaNoDia(page, dia);
    await preencherContratado(page, {
      titulo,
      clienteId,
      clienteNome,
      convidados: "20",
      local: "atelie",
      valor: "1.200,00",
      vezes: "2",
    });
    await gravarContratado(page);
    const id = await abrirEvento(page, dia, titulo);
    const documentoId = (await eventoPelaFichaNoBanco(id))?.documentoId ?? "";
    expect(documentoId).not.toBe("");

    await page.getByTestId("cancelar-data").click();
    const confirmacao = page.getByTestId("confirmar-cancelar-data");
    await expect(confirmacao).toBeVisible();
    const numero = Number(
      /venda nº (\d+)/.exec((await confirmacao.getByTestId("confirmar-cancelar-data-corpo").textContent()) ?? "")?.[1],
    );
    await expect(confirmacao.getByTestId("confirmar-cancelar-data-corpo")).toHaveText(
      fraseVendaContinuaAoCancelar(numero, 2, formatarReais(120000)),
    );
    await expect(confirmacao.getByTestId("confirmar-cancelar-data-abrir-venda")).toHaveAttribute(
      "href",
      `/gestao/financeiro?aba=caixa&documentoId=${documentoId}`,
    );
    await confirmacao.getByTestId("confirmar-cancelar-data-sim").click();
    await expect(page.getByText(TOAST_CONTRATADO_CANCELADO).first()).toBeVisible();

    await expect.poll(async () => (await eventoNoBanco(id))?.canceladoEm !== null).toBe(true);
    expect(await vendaCanceladaNoBanco(documentoId)).toBe(false);
  });
});
