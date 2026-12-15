#!/usr/bin/env node
// Prova, DE FORA, a promessa central do site público (D-15/SIT-02): a raiz continua no ar
// mesmo com o Postgres derrubado. Não é o relato de quem leu o código — é subir a aplicação de
// verdade, parar o contêiner do banco no meio do caminho, e pedir "/" de novo.
//
// Molde de scripts/testar-backup.mjs: etapas numeradas, veredito por etapa, guarda por nome de
// banco de scripts/testar-migracoes.mjs (barato de conferir, caro de errar). Container e porta
// PRÓPRIOS (nem 5434/test:e2e, nem 5435/migracoes, nem 5436/backup) — para este script poder
// rodar sozinho ou lado a lado com os outros sem disputar porta.
//
// NÃO é encadeado em `npm run verificar`: aquele alvo já paga o custo de Docker uma vez com
// `test:migracoes`, e somar uma build inteira do Next a cada plano encareceria tudo sem
// necessidade. Roda à mão quando a raiz muda e no portão de cada fase que mexe no site.
//
// Fase 5, plano 15: a seção `#agenda` passou a ler a agenda pública (ISR). A etapa 5 agora também
// afirma que, com o Postgres parado, a seção mostra o estado da 04.6 — a frase de aviso
// `CONTEUDO_SITE.agAviso` (o banco efêmero não tem evento público; e, se a leitura falhar, o
// try/catch de `AgendaPublica` cai no mesmo estado).
//
// Quick 261123-w5l (23/11/2026): a raiz passou a ser a tela em construção — `force-static` sem dado
// nenhum, nem a Agenda pública — e o site completo foi guardado, igual, em `/previa`. O script prova
// AS DUAS rotas: a raiz traz o marcador da tela em construção (e não o da abertura) e devolve o mesmo
// HTML com o banco de pé e parado; `/previa` herdou a prova da agenda (com o banco parado, a frase do
// estado sem agenda) e também devolve o mesmo HTML nas duas vezes.
//
// Quick 261215-0og (15/12/2026, D-03): TRÊS rotas. `/indicacoes` (estática com ISR, lida pela exceção nomeada das
// Indicações públicas) responde 200 com o marcador da página com o banco de pé e devolve o MESMO HTML com o banco
// parado (o ISR serve a última versão boa); e a raiz passa a ter o link `href="/indicacoes"` ("Nossas indicações").

import { execFileSync, execSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as esperar } from "node:timers/promises";

const NOME_CONTAINER = "amassa_postgres_teste_sem_banco";
const PORTA_HOST = 5437;
const USUARIO = "amassa_teste";
const SENHA = "efemero_de_teste_sem_valor_real";
const BANCO = "amassa_teste";
const BANCO_DE_PRODUCAO = "amassa";
const PORTA_APP = 3100;
// Quick 261030-n01 (30/10/2026): o nome do site é lido de `conteudo/marca.ts` — a fonte única da
// marca —, nunca escrito aqui. O script é .mjs e não importa .ts, então lê o arquivo como texto.
const TITULO_DO_SITE = lerNomeDaMarca();
const FRASE_SEM_AGENDA = "O calendário com as datas e vagas entra aqui em breve.";
const MARCADOR_EM_CONSTRUCAO = 'data-testid="site-em-construcao"';
const MARCADOR_DA_ABERTURA = 'data-testid="site-abertura"';
const MARCADOR_DAS_INDICACOES = 'data-testid="site-indicacoes"';
const LINK_DAS_INDICACOES = 'href="/indicacoes"';

function lerNomeDaMarca() {
  const fonte = readFileSync(new URL("../conteudo/marca.ts", import.meta.url), "utf-8");
  const casou = /\bnome:\s*"([^"]+)"/.exec(fonte);
  if (!casou) {
    throw new Error(
      'Não achei o campo nome: "..." em conteudo/marca.ts — confira se o objeto MARCA ainda tem nome como string literal entre aspas duplas.',
    );
  }
  return casou[1];
}

function afirmar(condicao, mensagem) {
  if (!condicao) {
    throw new Error(mensagem);
  }
}

function tentarRodarDocker(args) {
  try {
    execFileSync("docker", args, { stdio: "ignore" });
  } catch {
    // Sem problema — usado só para limpeza best-effort.
  }
}

// Achado (validação manual desta tarefa): `processoDoApp.kill()` sozinho não derruba a
// aplicação no Windows. `spawn(..., { shell: true })` cria uma árvore de processos (cmd.exe ->
// npm-cli.js -> next) e `.kill()" só sinaliza o processo imediato (o cmd.exe) — o `next start`
// de verdade sobrevive, órfão, com a porta ainda aberta. `taskkill /T /F` mata a árvore inteira;
// fora do Windows, `.kill()` já basta (não há árvore de shell no meio).
function encerrarArvoreDeProcessos(processo) {
  if (!processo || processo.pid == null) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/pid", String(processo.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {
      // Já pode ter terminado sozinho.
    }
  } else {
    processo.kill();
  }
}

// npm/npx são scripts .cmd no Windows — precisam do shell para rodar.
function rodarNpm(comando, args, opcoes = {}) {
  execSync(`${comando} ${args.join(" ")}`, { stdio: "inherit", ...opcoes });
}

function statusDeSaude() {
  try {
    return execFileSync("docker", ["inspect", "-f", "{{.State.Health.Status}}", NOME_CONTAINER])
      .toString()
      .trim();
  } catch {
    return "";
  }
}

async function esperarSaudavel(tentativasMax = 30) {
  for (let tentativa = 1; tentativa <= tentativasMax; tentativa++) {
    if (statusDeSaude() === "healthy") return;
    await esperar(1000);
  }
  throw new Error("Postgres de teste não ficou saudável a tempo.");
}

async function subirBancoDeTeste() {
  console.log("Subindo o Postgres de teste (efêmero, porta só desta execução)...");
  tentarRodarDocker(["compose", "-f", "docker/compose.teste.yml", "down", "--remove-orphans"]);
  execFileSync(
    "docker",
    [
      "compose",
      "-f",
      "docker/compose.teste.yml",
      "run",
      "-d",
      "--rm",
      "--name",
      NOME_CONTAINER,
      "-p",
      `127.0.0.1:${PORTA_HOST}:5432`,
      "postgres_teste",
    ],
    { stdio: "inherit" },
  );
  await esperarSaudavel();
  process.env.DATABASE_URL_TESTE = `postgresql://${USUARIO}:${SENHA}@127.0.0.1:${PORTA_HOST}/${BANCO}`;
  console.log("Banco de teste no ar.");

  // A mesma guarda de disciplina de scripts/testar-migracoes.mjs: barato de conferir, caro de
  // errar. Este script PARA o contêiner do Postgres de propósito (Etapa 4) — nunca pode ser o
  // banco de produção.
  const bancoConectado = new URL(process.env.DATABASE_URL_TESTE).pathname.slice(1);
  afirmar(
    bancoConectado !== BANCO_DE_PRODUCAO,
    `Recusado: o banco conectado ("${bancoConectado}") tem o nome do banco de PRODUÇÃO. Este ` +
      "script para o contêiner do Postgres de propósito e só pode rodar contra o banco efêmero.",
  );
}

async function esperarUrlResponder(url, tentativasMax = 60) {
  for (let tentativa = 1; tentativa <= tentativasMax; tentativa++) {
    try {
      const resposta = await fetch(url);
      if (resposta.status < 500) return; // qualquer resposta HTTP já prova que o servidor subiu.
    } catch {
      // Ainda subindo — tenta de novo.
    }
    await esperar(500);
  }
  throw new Error(`O servidor não respondeu em ${url} a tempo.`);
}

async function main() {
  let processoDoApp = null;
  let codigoDeSaida = 1;

  try {
    await subirBancoDeTeste();

    console.log("Etapa 1/6: aplicando migrações no banco de teste...");
    rodarNpm("npm", ["run", "db:migrate"], {
      env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_TESTE },
    });

    console.log("Etapa 2/6: next build, apontado para o banco efêmero...");
    rodarNpm("npm", ["run", "build"], {
      env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_TESTE },
    });

    console.log(`Subindo a aplicação em http://127.0.0.1:${PORTA_APP}...`);
    // npm é `.cmd` no Windows — precisa de shell para rodar (mesma disciplina de `rodarNpm`
    // acima). Passar o comando como STRING ÚNICA (não array de args) com `shell: true` é o que
    // o próprio Node recomenda para evitar o aviso de depreciação DEP0190 (array de args com
    // `shell: true` concatena sem escapar); como os argumentos aqui são todos literais fixos
    // deste script, não há entrada externa para escapar.
    processoDoApp = spawn(`npm run start -- -p ${PORTA_APP}`, {
      env: {
        ...process.env,
        DATABASE_URL: process.env.DATABASE_URL_TESTE,
        PORT: String(PORTA_APP),
        // Valores de teste descartáveis, no mesmo espírito de docker/compose.teste.yml —
        // nunca o AUTH_SECRET real. AUTH_TRUST_HOST é obrigatório atrás de proxy reverso.
        AUTH_SECRET: "segredo-de-teste-efemero-sem-valor-real",
        AUTH_TRUST_HOST: "true",
      },
      stdio: "inherit",
      shell: true,
    });

    const urlRaiz = `http://127.0.0.1:${PORTA_APP}/`;
    await esperarUrlResponder(urlRaiz);

    const urlPrevia = `http://127.0.0.1:${PORTA_APP}/previa`;
    const urlIndicacoes = `http://127.0.0.1:${PORTA_APP}/indicacoes`;

    console.log(
      "Etapa 3/6: pedindo /, /previa e /indicacoes com o Postgres de pé — espera 200 com o nome do site...",
    );
    const respostaRaizComBanco = await fetch(urlRaiz);
    afirmar(
      respostaRaizComBanco.status === 200,
      `Etapa 3 (/): esperava 200, veio ${respostaRaizComBanco.status}.`,
    );
    const raizComBanco = await respostaRaizComBanco.text();
    afirmar(
      raizComBanco.includes(TITULO_DO_SITE),
      `Etapa 3 (/): o corpo da resposta não contém o nome do site ("${TITULO_DO_SITE}").`,
    );
    afirmar(
      raizComBanco.includes(MARCADOR_EM_CONSTRUCAO),
      `Etapa 3 (/): a raiz deveria ser a tela em construção (${MARCADOR_EM_CONSTRUCAO}) e não é.`,
    );
    afirmar(
      !raizComBanco.includes(MARCADOR_DA_ABERTURA),
      `Etapa 3 (/): a raiz traz a abertura do site completo (${MARCADOR_DA_ABERTURA}) — ela deveria ` +
        "mostrar só a tela em construção.",
    );
    afirmar(
      raizComBanco.includes(LINK_DAS_INDICACOES),
      `Etapa 3 (/): a tela em construção deveria ter o link "Nossas indicações" (${LINK_DAS_INDICACOES}) e não tem.`,
    );

    const respostaPreviaComBanco = await fetch(urlPrevia);
    afirmar(
      respostaPreviaComBanco.status === 200,
      `Etapa 3 (/previa): esperava 200, veio ${respostaPreviaComBanco.status}.`,
    );
    const previaComBanco = await respostaPreviaComBanco.text();
    afirmar(
      previaComBanco.includes(TITULO_DO_SITE),
      `Etapa 3 (/previa): o corpo da resposta não contém o nome do site ("${TITULO_DO_SITE}").`,
    );
    afirmar(
      previaComBanco.includes(MARCADOR_DA_ABERTURA),
      `Etapa 3 (/previa): o site completo deveria trazer a abertura (${MARCADOR_DA_ABERTURA}) e não traz.`,
    );

    const respostaIndicacoesComBanco = await fetch(urlIndicacoes);
    afirmar(
      respostaIndicacoesComBanco.status === 200,
      `Etapa 3 (/indicacoes): esperava 200, veio ${respostaIndicacoesComBanco.status}.`,
    );
    const indicacoesComBanco = await respostaIndicacoesComBanco.text();
    afirmar(
      indicacoesComBanco.includes(MARCADOR_DAS_INDICACOES),
      `Etapa 3 (/indicacoes): a página deveria trazer o marcador ${MARCADOR_DAS_INDICACOES} e não traz.`,
    );

    console.log("Etapa 4/6: derrubando o contêiner do Postgres...");
    execFileSync("docker", ["stop", NOME_CONTAINER], { stdio: "inherit" });

    console.log(
      "Etapa 5/6: pedindo /, /previa e /indicacoes de novo, com o Postgres PARADO — a prova de D-15/SIT-02...",
    );
    const respostaRaizSemBanco = await fetch(urlRaiz);
    afirmar(
      respostaRaizSemBanco.status === 200,
      `Etapa 5 (/): esperava 200 com o Postgres parado, veio ${respostaRaizSemBanco.status} — a raiz ` +
        "não deveria depender do banco para responder.",
    );
    const raizSemBanco = await respostaRaizSemBanco.text();
    afirmar(
      raizSemBanco === raizComBanco,
      "Etapa 5 (/): o HTML mudou entre as duas respostas — a raiz é estática (force-static, sem dado) " +
        "e deveria devolver exatamente o mesmo HTML, sem recalcular nada por visita.",
    );

    const respostaPreviaSemBanco = await fetch(urlPrevia);
    afirmar(
      respostaPreviaSemBanco.status === 200,
      `Etapa 5 (/previa): esperava 200 com o Postgres parado, veio ${respostaPreviaSemBanco.status} — o ` +
        "site completo não deveria depender do banco para responder.",
    );
    const previaSemBanco = await respostaPreviaSemBanco.text();
    afirmar(
      previaSemBanco.includes(FRASE_SEM_AGENDA),
      "Etapa 5 (/previa): com o Postgres parado, a seção de aulas deveria mostrar o estado da 04.6 " +
        `("${FRASE_SEM_AGENDA}") — a queda de AgendaPublica não aconteceu.`,
    );
    afirmar(
      previaSemBanco === previaComBanco,
      "Etapa 5 (/previa): o HTML mudou entre as duas respostas — a página é estática (force-static) e " +
        "deveria devolver exatamente o mesmo HTML, sem recalcular nada por visita.",
    );

    const respostaIndicacoesSemBanco = await fetch(urlIndicacoes);
    afirmar(
      respostaIndicacoesSemBanco.status === 200,
      `Etapa 5 (/indicacoes): esperava 200 com o Postgres parado, veio ${respostaIndicacoesSemBanco.status} — ` +
        "a página das indicações não deveria depender do banco para responder (D-03).",
    );
    const indicacoesSemBanco = await respostaIndicacoesSemBanco.text();
    afirmar(
      indicacoesSemBanco === indicacoesComBanco,
      "Etapa 5 (/indicacoes): o HTML mudou entre as duas respostas — a página é estática com ISR e deveria " +
        "devolver a última versão boa, igual, com o banco parado.",
    );

    console.log(
      "Etapa 6/6: pedindo /gestao/financeiro — a plataforma pode falhar sem banco, mas não " +
        "pode contaminar a raiz nem devolver 200 com a tela do módulo...",
    );
    const respostaPlataforma = await fetch(`http://127.0.0.1:${PORTA_APP}/gestao/financeiro`, {
      redirect: "follow",
    });
    const acabouNoLogin = respostaPlataforma.url.includes("/gestao/login");
    afirmar(
      respostaPlataforma.status !== 200 || acabouNoLogin,
      `Etapa 6: /gestao/financeiro respondeu 200 fora da tela de login (${respostaPlataforma.url}) ` +
        "— sem banco, a plataforma só pode devolver a fronteira de erro ou redirecionar para o " +
        "login, nunca servir conteúdo de módulo.",
    );

    console.log("Todas as etapas passaram.");
    codigoDeSaida = 0;
  } catch (erro) {
    console.error("test:site-sem-banco falhou:", erro.message);
    codigoDeSaida = 1;
  } finally {
    encerrarArvoreDeProcessos(processoDoApp);
    // Sobe o Postgres de volta antes de derrubar o contêiner de teste — mesmo em falha, este
    // bloco sempre roda. Nada sobrevive além daqui: o próximo comando começa de um estado limpo.
    console.log("Subindo o Postgres de volta e derrubando o contêiner de teste...");
    tentarRodarDocker(["start", NOME_CONTAINER]);
    tentarRodarDocker(["compose", "-f", "docker/compose.teste.yml", "down", "--remove-orphans"]);
  }

  process.exit(codigoDeSaida);
}

main();
