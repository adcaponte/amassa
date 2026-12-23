import { test, expect, type Locator, type Page } from "@playwright/test";

import { diaDaSemanaPorExtenso, segundaDaSemana } from "../../lib/agenda/semana";
import { somarDias } from "../../lib/producao/calendario";
import { medirCaixa } from "./apoio/medir-caixa";
import { cancelarDataNoBanco, semearFechado, semearOficina, semearTurmaComDatas } from "./apoio/semear-agenda";
import {
  apagarPostagemDoBanco,
  lerPostagemPorTitulo,
  limparAnoReservado,
  mudarSituacaoNoBanco,
  semearPostagem,
} from "./apoio/semear-postagens";

// O calendário do Instagram (quick 261223-2bh; `Claude outputs/postagens/`), nos dois aparelhos.
//
// Isolamento: cada teste usa um ANO só dele, distante (2041 em diante; o celular, vinte anos depois), esvaziado no
// começo — contar "no feed" ou esperar "Nada planejado" num mês dividido com outro teste seria premissa falsa. As
// ideias (sem data) e o aviso de quem passou do dia são da casa inteira: ali o teste só olha os PRÓPRIOS posts, pelo
// título ou pelo id.

async function fazerLogin(page: Page) {
  await page.goto("/gestao/login");
  await page.getByLabel("E-mail").fill(process.env.E2E_EMAIL_TESTE ?? "");
  await page.getByLabel("Senha").fill(process.env.E2E_SENHA_TESTE ?? "");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/gestao$/);
}

function noCelular(): boolean {
  return test.info().project.name === "celular";
}

function anoReservado(indice: number): number {
  return (noCelular() ? 2061 : 2041) + indice;
}

function tituloUnico(base: string): string {
  return `[e2e] ${base} ${test.info().project.name}-${Math.random().toString(36).slice(2, 8)}`;
}

function aviso(page: Page, texto: string) {
  return page.locator('[data-sonner-toast][data-removed="false"]').filter({ hasText: texto });
}

const folha = (page: Page) => page.getByTestId("folha-da-postagem");
const campo = (page: Page, nome: string) => folha(page).getByTestId(`postagem-${nome}`);
const item = (raiz: Page | Locator, id: string) =>
  raiz.locator(`[data-testid="postagem-item"][data-postagem-id="${id}"]`);
const numero = (page: Page, chave: string) => page.getByTestId(`postagens-numero-${chave}`).locator("dd");

async function abrirMes(page: Page, mes: string, vista: "mes" | "lista" = "lista") {
  await page.goto(`/gestao/postagens?mes=${mes}&vista=${vista}`);
  await expect(page.getByTestId("postagens-titulo-do-mes")).toBeVisible();
}

test.describe("postagens", () => {
  test("(a) criar com hora, tirar a hora depois; os números do mês e a frase do mês vazio", async ({ page }) => {
    const ano = anoReservado(0);
    await limparAnoReservado(ano);
    const titulo = tituloUnico("Do barro à peça");
    await fazerLogin(page);
    await abrirMes(page, `${ano}-06`);
    await expect(page.getByTestId("postagens-titulo-do-mes")).toHaveText(`Junho de ${ano}`);
    await expect(page.getByTestId("postagens-nota")).toHaveText(
      "Nada planejado em junho. Toque em + Novo post ou puxe uma das Ideias.",
    );

    await page.getByTestId("postagens-nova").click();
    await expect(campo(page, "campo-titulo")).toBeFocused();
    // O dia sugerido é o primeiro do mês sem post no feed.
    await expect(campo(page, "campo-dia")).toHaveValue(`${ano}-06-01`);
    await campo(page, "campo-titulo").fill(titulo);
    await folha(page).getByRole("button", { name: "Carrossel" }).click();
    await campo(page, "campo-dia").fill(`${ano}-06-05`);
    await campo(page, "campo-hora").fill("18:00");
    await campo(page, "salvar").click();

    await expect(aviso(page, "Salvo para 5/06 às 18h.")).toBeVisible();
    await expect(folha(page)).toBeHidden();
    const criado = (await lerPostagemPorTitulo(titulo))!;
    expect(criado).toMatchObject({ formato: "carrossel", data: `${ano}-06-05`, hora: "18:00", assunto: "ceramica" });
    await expect(item(page, criado.id)).toContainText("18h · Carrossel · Cerâmica");
    await expect(numero(page, "feed")).toHaveText("1");
    await expect(numero(page, "stories")).toHaveText("0");

    // Com o dia 1 ocupado pelo feed, o próximo sugerido é o 2.
    await semearPostagem({ titulo: tituloUnico("Ocupa o dia"), data: `${ano}-06-01` });
    await page.reload();
    await page.getByTestId("postagens-nova").click();
    await expect(campo(page, "campo-dia")).toHaveValue(`${ano}-06-02`);
    // Sem mudança, fechar não pergunta nada.
    await campo(page, "cancelar").click();
    await expect(folha(page)).toBeHidden();

    await item(page, criado.id).getByRole("button").first().click();
    await campo(page, "campo-hora").fill("");
    await campo(page, "salvar").click();
    await expect(aviso(page, "Salvo para 5/06.")).toBeVisible();
    await expect(item(page, criado.id)).not.toContainText("18h");
    expect((await lerPostagemPorTitulo(titulo))?.hora).toBeNull();
  });

  test("(b) voltar para Ideias apaga o dia e a hora; Agendar sugere um dia e devolve ao calendário", async ({ page }) => {
    const ano = anoReservado(1);
    await limparAnoReservado(ano);
    const titulo = tituloUnico("Receita do café");
    const id = await semearPostagem({ titulo, data: `${ano}-03-10`, hora: "08:30", assunto: "cafe" });
    await fazerLogin(page);
    await abrirMes(page, `${ano}-03`);
    await item(page, id).getByRole("button").first().click();
    await campo(page, "sem-data").check();
    await expect(campo(page, "campo-dia")).toBeDisabled();
    await expect(campo(page, "campo-dia")).toHaveValue("");
    await expect(campo(page, "campo-hora")).toHaveValue("");
    await campo(page, "salvar").click();
    await expect(aviso(page, "Guardado em Ideias.")).toBeVisible();
    await expect(item(page, id)).toHaveCount(0);
    expect(await lerPostagemPorTitulo(titulo)).toMatchObject({ data: null, hora: null });

    await page.getByRole("tab", { name: /^Ideias \(\d+\)$/ }).click();
    await expect(page).toHaveURL(/aba=ideias/);
    const cartao = page.locator(`[data-testid="postagens-ideia"][data-postagem-id="${id}"]`);
    await expect(cartao).toContainText("Foto · Café");
    // O filtro das Ideias é só delas.
    await page.getByTestId("postagens-filtros-ideias").getByRole("button", { name: "Aquarela" }).click();
    await expect(cartao).toHaveCount(0);
    await page.getByTestId("postagens-filtros-ideias").getByRole("button", { name: "Café" }).click();
    await cartao.getByRole("button", { name: /^Agendar/ }).click();
    await expect(campo(page, "campo-dia")).toBeFocused();
    await expect(campo(page, "campo-dia")).toHaveValue(`${ano}-03-01`);
    await campo(page, "salvar").click();
    await expect(aviso(page, "Salvo para 1/03.")).toBeVisible();
    await expect(cartao).toHaveCount(0);
    await page.getByRole("tab", { name: "Calendário" }).click();
    await expect(item(page, id)).toBeVisible();
  });

  test("(c) marcar postado na hora, Desfazer, desmarcar volta para Pronto; e o conflito com o outro celular", async ({
    page,
  }) => {
    const ano = anoReservado(2);
    await limparAnoReservado(ano);
    const titulo = tituloUnico("Abrindo o forno");
    const id = await semearPostagem({ titulo, data: `${ano}-04-12`, formato: "story" });
    await fazerLogin(page);
    await abrirMes(page, `${ano}-04`);
    const circulo = item(page, id).getByTestId("postagem-marcar");
    const situacao = item(page, id).getByTestId("postagem-situacao");
    await expect(situacao).toHaveText("Planejado");
    await expect(circulo).toHaveAccessibleName(`Marcar como postado: ${titulo}`);
    await circulo.click();
    await expect(situacao).toHaveText("Postado");
    await expect(numero(page, "postados")).toHaveText("1");
    await expect(circulo).toHaveAccessibleName(`Desmarcar postado: ${titulo}`);
    await aviso(page, "Marcado como postado.").getByRole("button", { name: "Desfazer" }).click();
    await expect(situacao).toHaveText("Planejado");
    await expect(aviso(page, "Desfeito.")).toBeVisible();
    expect((await lerPostagemPorTitulo(titulo))?.situacao).toBe("planejado");

    await circulo.click();
    await expect(aviso(page, "Marcado como postado.")).toBeVisible();
    await circulo.click();
    await expect(aviso(page, "Voltou para Pronto.")).toBeVisible();
    await expect(situacao).toHaveText("Pronto");
    expect((await lerPostagemPorTitulo(titulo))?.situacao).toBe("pronto");

    // O outro celular voltou o post para Planejado: esta tela ainda diz Pronto e não pode atropelar em silêncio.
    await mudarSituacaoNoBanco(id, "planejado");
    await circulo.click();
    await expect(aviso(page, "Alguém mudou a situação desse post em outro aparelho.")).toBeVisible();
    await expect(situacao).toHaveText("Planejado");
    expect((await lerPostagemPorTitulo(titulo))?.situacao).toBe("planejado");
  });

  test("(d) quem passou do dia ganha o aviso em qualquer mês, e Ver leva até lá", async ({ page }) => {
    const ano = anoReservado(3);
    const titulo = tituloUnico("Passou do dia");
    // Janeiro de 2020 é o começo do alcance da tela: nenhum outro teste semeia post mais antigo.
    const id = await semearPostagem({ titulo, data: "2020-01-08", situacao: "pronto", assunto: "loja" });
    try {
      await fazerLogin(page);
      await abrirMes(page, `${ano}-02`, "mes");
      await page.getByTestId("postagens-filtros").getByRole("button", { name: "Aquarela" }).click();
      await expect(page.getByTestId("postagens-passaram")).toContainText(/passou do dia|passaram do dia/);
      await page.getByRole("button", { name: "Ver o post mais antigo que passou do dia" }).click();
      await expect(page).toHaveURL(/mes=2020-01/);
      await expect(page).toHaveURL(/vista=lista/);
      await expect(page.getByTestId("postagens-filtros").getByRole("button", { name: "Todos" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(item(page, id).getByTestId("postagem-situacao")).toHaveText("Passou do dia");
      await expect(item(page, id)).toBeInViewport();
      // Quem passou do dia continua podendo ser marcado; semana que já acabou não oferece post novo.
      await expect(page.getByTestId("postagens-nova-na-semana")).toHaveCount(0);
      await item(page, id).getByTestId("postagem-marcar").click();
      await expect(item(page, id).getByTestId("postagem-situacao")).toHaveText("Postado");
    } finally {
      await apagarPostagemDoBanco(id);
    }
  });

  test("(e) o evento público da Agenda vira divulgação e reabre; privado, cancelado e fechado não aparecem", async ({
    page,
  }) => {
    const ano = anoReservado(4);
    await limparAnoReservado(ano);
    const oficina = tituloUnico("Oficina de torno");
    const eventoId = await semearOficina({
      titulo: oficina,
      data: `${ano}-07-20`,
      inicio: "14:00",
      fim: "17:00",
      vagas: 6,
      precoCentavos: 10_000,
      publico: true,
    });
    const privada = tituloUnico("Oficina privada");
    const cancelada = tituloUnico("Oficina cancelada");
    const fechado = tituloUnico("Fechado");
    const base = { data: `${ano}-07-21`, inicio: "09:00", fim: "11:00", vagas: 6, precoCentavos: 10_000 };
    await semearOficina({ ...base, titulo: privada, publico: false });
    await cancelarDataNoBanco(await semearOficina({ ...base, titulo: cancelada, publico: true }));
    await semearFechado({ data: `${ano}-07-22`, motivo: fechado });
    const turma = tituloUnico("Turma de aquarela");
    await semearTurmaComDatas({
      nome: turma,
      diaSemana: 3,
      inicio: "19:00",
      fim: "21:00",
      vagas: 6,
      mensalidadeCentavos: 10_000,
      diaVencimento: 5,
      datas: [`${ano}-07-23`],
      publica: true,
    });

    await fazerLogin(page);
    await abrirMes(page, `${ano}-07`);
    const lista = page.getByTestId("postagens-lista");
    const linha = lista.getByTestId("postagens-evento-linha").filter({ hasText: oficina });
    await expect(linha).toContainText(`Na Agenda: ${oficina} às 14h`);
    await expect(lista).toContainText(`${turma} às 19h`);
    for (const naoAparece of [privada, cancelada, fechado]) await expect(lista).not.toContainText(naoAparece);

    await linha.getByRole("button", { name: "Criar post de divulgação" }).click();
    const titulo = `Divulgar: ${oficina} (20/07, 14h)`;
    await expect(campo(page, "campo-titulo")).toHaveValue(titulo);
    await expect(campo(page, "campo-dia")).toHaveValue(`${ano}-07-13`);
    await expect(folha(page).getByRole("button", { name: "Carrossel" })).toHaveAttribute("aria-pressed", "true");
    await campo(page, "salvar").click();
    await expect(linha.getByRole("button", { name: "✓ Divulgação em 13/07" })).toBeVisible();
    expect(await lerPostagemPorTitulo(titulo)).toMatchObject({ evento_id: eventoId, assunto: "aulas" });

    await linha.getByRole("button", { name: "✓ Divulgação em 13/07" }).click();
    await expect(campo(page, "campo-titulo")).toHaveValue(titulo);
    await campo(page, "sem-data").check();
    await campo(page, "salvar").click();
    await expect(linha.getByRole("button", { name: "✓ Divulgação em Ideias" })).toBeVisible();
    expect(await lerPostagemPorTitulo(titulo)).toMatchObject({ evento_id: eventoId, data: null });

    // A turma de aquarela nasce no assunto Aquarela.
    await lista
      .getByTestId("postagens-evento-linha")
      .filter({ hasText: turma })
      .getByRole("button", { name: "Criar post de divulgação" })
      .click();
    await expect(campo(page, "campo-assunto").locator("option:checked")).toHaveText("Aquarela");
    await campo(page, "cancelar").click();
    await expect(folha(page)).toBeHidden();
    // A divulgação foi para Ideias: sem data, o ano reservado não a alcança.
    await apagarPostagemDoBanco((await lerPostagemPorTitulo(titulo))!.id);
  });

  test("(f) título vazio, dia vazio e link torto dizem o que fazer e levam o foco; sair com mudança pergunta antes", async ({
    page,
  }) => {
    const ano = anoReservado(5);
    await limparAnoReservado(ano);
    await fazerLogin(page);
    await abrirMes(page, `${ano}-05`);
    await page.getByTestId("postagens-nova").click();
    await campo(page, "salvar").click();
    const erro = page.getByTestId("folha-da-postagem-erro");
    await expect(erro).toHaveText("Dê um título curto ao post, para achar ele no calendário.");
    await expect(campo(page, "campo-titulo")).toBeFocused();

    const titulo = tituloUnico("Rascunho");
    await campo(page, "campo-titulo").fill(titulo);
    await campo(page, "campo-dia").fill("");
    await campo(page, "salvar").click();
    await expect(erro).toHaveText('Escolha o dia ou marque "Ainda sem data".');
    await expect(campo(page, "campo-dia")).toBeFocused();

    await campo(page, "campo-dia").fill(`${ano}-05-10`);
    await expect(campo(page, "campo-link")).toHaveCount(0);
    await campo(page, "situacoes").getByRole("button", { name: "Postado" }).click();
    await campo(page, "campo-link").fill("javascript:alert(1)");
    await campo(page, "salvar").click();
    await expect(erro).toHaveText("Cole o link completo do post, começando com https://");
    await expect(campo(page, "campo-link")).toBeFocused();

    // Esc e Cancelar perguntam; "Continuar editando" mantém o que foi escrito.
    const sair = page.getByTestId("dialogo-sair-da-postagem");
    await page.keyboard.press("Escape");
    await expect(sair).toContainText("Sair sem salvar?");
    await expect(sair).toContainText("O que você mudou neste post se perde.");
    await sair.getByRole("button", { name: "Continuar editando" }).click();
    await expect(campo(page, "campo-titulo")).toHaveValue(titulo);
    await campo(page, "cancelar").click();
    await sair.getByRole("button", { name: "Sair sem salvar" }).click();
    await expect(folha(page)).toBeHidden();
    expect(await lerPostagemPorTitulo(titulo)).toBeNull();
    // O foco volta a quem abriu a folha.
    await expect(page.getByTestId("postagens-nova")).toBeFocused();
  });

  test("(g) apagar pede confirmação; Desfazer devolve, e só o fim do aviso apaga de verdade", async ({ page }) => {
    const ano = anoReservado(6);
    await limparAnoReservado(ano);
    const titulo = tituloUnico("Enquete");
    const id = await semearPostagem({
      titulo,
      data: `${ano}-09-03`,
      situacao: "postado",
      link: "https://instagram.com/p/e2e",
    });
    await fazerLogin(page);
    await abrirMes(page, `${ano}-09`);

    const apagar = async () => {
      await item(page, id).getByRole("button").first().click();
      await campo(page, "apagar").click();
      const dialogo = page.getByTestId("dialogo-apagar-postagem");
      await expect(dialogo).toContainText(`Apagar “${titulo}”?`);
      await expect(dialogo).toContainText(
        "Some o post, a legenda e o link. O que já está no Instagram não muda.",
      );
      await dialogo.getByRole("button", { name: "Apagar post" }).click();
      await expect(folha(page)).toBeHidden();
      await expect(item(page, id)).toHaveCount(0);
      await expect(aviso(page, "Post apagado.")).toBeVisible();
    };

    await apagar();
    await aviso(page, "Post apagado.").getByRole("button", { name: "Desfazer" }).click();
    await expect(item(page, id)).toBeVisible();
    expect(await lerPostagemPorTitulo(titulo)).not.toBeNull();

    await apagar();
    await expect.poll(async () => lerPostagemPorTitulo(titulo), { timeout: 20_000 }).toBeNull();
    await expect(item(page, id)).toHaveCount(0);
  });

  test("(h) as setas cruzam o ano, a caixa do ano troca, e o filtro não mexe nos números", async ({ page }) => {
    const ano = anoReservado(7);
    await limparAnoReservado(ano);
    const cafe = await semearPostagem({ titulo: tituloUnico("Café"), data: `${ano}-12-10`, assunto: "cafe" });
    const loja = await semearPostagem({ titulo: tituloUnico("Loja"), data: `${ano}-12-11`, assunto: "loja" });
    await fazerLogin(page);
    await abrirMes(page, `${ano}-12`);
    await expect(page.getByTestId("postagens-meses").locator(`[data-mes="${ano}-12"]`)).toContainText("2 posts");
    await expect(page.getByTestId("postagens-meses").locator(`[data-mes="${ano}-12"]`)).toBeInViewport();

    await page.getByTestId("postagens-filtros").getByRole("button", { name: "Café" }).click();
    await expect(item(page, cafe)).toBeVisible();
    await expect(item(page, loja)).toHaveCount(0);
    await expect(numero(page, "feed")).toHaveText("2");
    await expect(page.getByTestId("postagens-nota")).toHaveText(
      "Mostrando só Café. Os números contam todos os assuntos.",
    );
    await expect(page.getByTestId("postagens-lista")).toContainText("Nada de Café nesta semana.");
    await expect(page.getByTestId("postagens-lista")).toContainText("Natal");
    await page.getByTestId("postagens-filtros").getByRole("button", { name: "Todos" }).click();
    await expect(item(page, loja)).toBeVisible();

    await page.getByRole("button", { name: "Próximo mês" }).click();
    await expect(page.getByTestId("postagens-titulo-do-mes")).toHaveText(`Janeiro de ${ano + 1}`);
    await expect(page.getByTestId("postagens-ano")).toHaveValue(String(ano + 1));
    await page.getByRole("button", { name: "Mês anterior" }).click();
    await expect(page.getByTestId("postagens-titulo-do-mes")).toHaveText(`Dezembro de ${ano}`);
    await page.getByTestId("postagens-ano").selectOption(String(ano - 1));
    await expect(page.getByTestId("postagens-titulo-do-mes")).toHaveText(`Dezembro de ${ano - 1}`);
    await page.goBack();
    await expect(page.getByTestId("postagens-titulo-do-mes")).toHaveText(`Dezembro de ${ano}`);
  });

  test("(i) a vista Mês: no computador os chips e o vazio que cria; no celular os pontos e o painel do dia", async ({
    page,
  }) => {
    const ano = anoReservado(8);
    await limparAnoReservado(ano);
    const titulo = tituloUnico("Esmaltes novos");
    const id = await semearPostagem({ titulo, data: `${ano}-10-14`, hora: "12:00" });
    await fazerLogin(page);
    await abrirMes(page, `${ano}-10`, "mes");
    const dia = (data: string) => page.locator(`[data-testid="postagens-dia"][data-dia="${data}"]`);
    const chip = dia(`${ano}-10-14`).getByTestId("postagem-chip");

    if (noCelular()) {
      await expect(chip).toBeHidden();
      const painel = page.getByTestId("postagens-painel-do-dia");
      const quarta = `${ano}-10-14`;
      const botao = dia(quarta).getByRole("button", { name: `${diaDaSemanaPorExtenso(quarta)}, 14 de outubro: 1 post` });
      await botao.click();
      await expect(botao).toHaveAttribute("aria-pressed", "true");
      await expect(item(painel, id)).toBeVisible();
      await dia(`${ano}-10-15`).getByRole("button").first().click();
      await expect(painel).toContainText("Nada planejado neste dia.");
      await painel.getByRole("button", { name: "+ Post neste dia" }).click();
    } else {
      await expect(page.getByTestId("postagens-painel-do-dia")).toBeHidden();
      await chip.click();
      await expect(campo(page, "campo-titulo")).toHaveValue(titulo);
      await campo(page, "cancelar").click();
      await expect(folha(page)).toBeHidden();
      await dia(`${ano}-10-15`).getByRole("button", { name: /^Novo post: / }).click();
    }
    await expect(campo(page, "campo-dia")).toHaveValue(`${ano}-10-15`);
    await campo(page, "cancelar").click();
    // O dia das Crianças aparece no dia 12, também na grade.
    await expect(dia(`${ano}-10-12`)).toContainText("Dia das Crianças");
  });

  test("(j) a Lista e o menu: só os dias com alguma coisa, e o post nesta semana já vem com o dia", async ({ page }) => {
    const ano = anoReservado(9);
    await limparAnoReservado(ano);
    const data = `${ano}-08-18`;
    const segunda = segundaDaSemana(data);
    const id = await semearPostagem({ titulo: tituloUnico("Na semana"), data: segunda });
    await fazerLogin(page);
    // Pelo menu: no computador, a lateral; no celular, o índice do Início (nunca a barra de baixo).
    await page.locator('a[href="/gestao/postagens"]:visible').first().click();
    await expect(page.getByRole("heading", { name: "Postagens", level: 1 })).toBeVisible();
    // Sem escolha, o celular abre na Lista e o computador no Mês.
    await expect(
      page.getByRole("button", { name: noCelular() ? "Lista" : "Mês", exact: true, pressed: true }),
    ).toBeVisible();

    await abrirMes(page, `${ano}-08`);
    const semana = page.locator(`[data-testid="postagens-semana"][data-semana="${segunda}"]`);
    await expect(item(semana, id)).toBeVisible();
    await expect(semana.locator("li[data-dia]")).toHaveCount(1);
    await semana.getByRole("button", { name: "+ Post nesta semana" }).click();
    await expect(campo(page, "campo-dia")).toHaveValue(somarDias(segunda, 1));
  });

  test("(k) a legenda: contador, vermelho acima de 2.200 sem impedir de salvar, e copiar", async ({ page, context }) => {
    const ano = anoReservado(10);
    await limparAnoReservado(ano);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const titulo = tituloUnico("Legenda");
    await fazerLogin(page);
    await abrirMes(page, `${ano}-11`);
    await page.getByTestId("postagens-nova").click();
    await campo(page, "campo-titulo").fill(titulo);
    const contador = campo(page, "contador");
    await expect(contador).toHaveText("0 de 2.200 caracteres");
    await expect(campo(page, "copiar-legenda")).toBeDisabled();
    await campo(page, "campo-legenda").fill("Do torno ao forno.\n\nArrasta para o lado.");
    await expect(contador).toHaveText("40 de 2.200 caracteres");
    await expect(contador).not.toHaveClass(/text-erro/);
    await campo(page, "copiar-legenda").click();
    await expect(aviso(page, "Legenda copiada. É só colar no Instagram.")).toBeVisible();
    // No Windows a área de transferência devolve as quebras como CRLF.
    const copiado = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiado.replace(/\r\n/g, "\n")).toBe("Do torno ao forno.\n\nArrasta para o lado.");

    await campo(page, "campo-legenda").fill("x".repeat(2201));
    await expect(contador).toHaveText("2.201 de 2.200 caracteres");
    await expect(contador).toHaveClass(/text-erro/);
    await campo(page, "salvar").click();
    await expect(folha(page)).toBeHidden();
    expect((await lerPostagemPorTitulo(titulo))?.legenda).toHaveLength(2201);
  });

  test("(l) a 320 px nada rola de lado e todo botão tem 44 px, nas duas vistas, em Ideias e na folha", async ({
    page,
  }) => {
    const ano = anoReservado(11);
    await limparAnoReservado(ano);
    await page.setViewportSize({ width: 320, height: 720 });
    const comprido = `${tituloUnico("Coado na hora, servido na caneca que a gente fez")} ${"palavracomprida".repeat(2)}`;
    await semearPostagem({ titulo: comprido, data: `${ano}-01-06`, hora: "08:30", assunto: "loja", formato: "repost" });
    await semearOficina({
      titulo: tituloUnico("Oficina de modelagem e esmaltação para iniciantes"),
      data: `${ano}-01-06`,
      inicio: "14:00",
      fim: "17:00",
      vagas: 6,
      precoCentavos: 10_000,
      publico: true,
    });
    const ideia = await semearPostagem({ titulo: `${comprido} ideia` });
    await fazerLogin(page);

    const conferir = async (onde: string, raiz: Locator) => {
      const [conteudo, janela] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(conteudo, `${onde}: rolagem lateral`).toBeLessThanOrEqual(janela);
      const alvos = raiz.locator("button:visible, select:visible, input:not([type=checkbox]):visible");
      expect(await alvos.count(), onde).toBeGreaterThan(0);
      for (const alvo of await alvos.all()) {
        const caixa = await medirCaixa(alvo, onde);
        const nome = `${onde}: ${(await alvo.getAttribute("aria-label")) ?? (await alvo.innerText())}`;
        expect(caixa.height, nome).toBeGreaterThanOrEqual(43.9);
        expect(caixa.width, nome).toBeGreaterThanOrEqual(43.9);
      }
    };

    const principal = page.getByRole("main");
    for (const vista of ["mes", "lista"] as const) {
      await abrirMes(page, `${ano}-01`, vista);
      await page.locator(`[data-testid="postagens-${vista === "mes" ? "grade" : "lista"}"]`).waitFor();
      if (vista === "mes") {
        await page.locator(`[data-dia="${ano}-01-06"]`).getByRole("button").first().click();
        await expect(page.getByTestId("postagens-painel-do-dia")).toContainText(comprido);
      }
      await conferir(vista, principal);
    }
    await page.getByTestId("postagens-nova").click();
    await expect(campo(page, "campo-titulo")).toBeFocused();
    await conferir("folha", folha(page));
    await page.goto("/gestao/postagens?aba=ideias");
    // `toContainText` já casa no HTML escondido do streaming: medir só depois de a lista estar visível.
    await expect(page.getByTestId("postagens-ideias")).toBeVisible();
    await expect(page.getByTestId("postagens-ideias")).toContainText(comprido);
    await conferir("ideias", principal);
    await apagarPostagemDoBanco(ideia);
  });

  test("(m) sem sessão, a saúde das postagens responde só { status: ok }, e a tela manda para o login", async ({
    page,
    request,
  }) => {
    const saude = await request.get("/api/health/postagens", { maxRedirects: 0 });
    expect(saude.status()).toBe(200);
    expect(await saude.json()).toEqual({ status: "ok" });
    await page.goto("/gestao/postagens");
    await expect(page).toHaveURL(/\/gestao\/login/);
  });
});
