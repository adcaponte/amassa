import { Suspense } from "react";

import { db } from "@/db";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import {
  abaDaAgendaDaUrl,
  buscaDaUrl,
  idDaUrl,
  mesDaUrl,
  pessoaDaUrl,
  semanaDaUrl,
  turmaDaUrl,
  usoDaUrl,
  vistaDaUrl,
  type AbaDaAgenda,
  type VistaDaAgenda,
} from "@/lib/agenda/abas";
import {
  aReceberPorCliente,
  cobrancasDaPessoa,
  creditosDoCliente,
  dadosDosNumeros,
  eventosComBaixaDoMes,
  lerAReceber,
  lerMes,
  lerSemana,
  obterEvento,
  obterTurma,
  obterUsoLivre,
  precoDaHoraDoUsoLivre,
  quantosAReceber,
  saldosDeReposicao,
  turmasDaPessoa,
  turmasPorCliente,
  ultimasVindas,
} from "@/lib/agenda/consultas";
import { listarFichasEvento } from "@/lib/agenda/consultas-fichas";
import { paraFichaDeConta, resumoDaFicha } from "@/lib/agenda/ficha-evento";
import type { FichaResumida } from "@/lib/agenda/evento-pela-ficha";
import { garantirMensalidadesDoMesNaRequisicao } from "@/lib/agenda/mensalidades-da-requisicao";
import { mesDaData } from "@/lib/agenda/mensalidade";
import { resultadoPorTipoDoMes } from "@/lib/agenda/baixa-do-evento";
import { numerosDoMes } from "@/lib/agenda/numeros";
import { agendaPublica } from "@/lib/agenda/publico/agenda";
import { lerAgendaPublica } from "@/lib/agenda/publico/consultas";
import { quantasDispensadasDaUrl } from "@/lib/agenda/receber";
import {
  agruparPorDia,
  gradeDoMes,
  mesVizinho,
  pontosDoDia,
  resumoDoDia,
  rotuloDaCelulaDoMes,
  rotuloDoDia,
  segundaDaSemana,
  tituloDaSemana,
  tituloDoMes,
} from "@/lib/agenda/semana";
import {
  ROTULO_MES_ANTERIOR,
  ROTULO_PROXIMA_SEMANA,
  ROTULO_PROXIMO_MES,
  ROTULO_SEMANA_ANTERIOR,
  TITULO_AGENDA,
  toastLancadoNaVenda,
} from "@/lib/agenda/textos";
import { obterTaxaDoCartao } from "@/lib/cadastros/consultas";
import { listarClientes, obterCliente, type ClienteDaLista } from "@/lib/clientes/consultas";
import type { EstadoDoItem } from "@/lib/estoque/custo";
import { listarSaldosDaRequisicao } from "@/lib/estoque/consultas";
import { quantosDaUrl } from "@/lib/clientes/lista";
import { obterDocumentoParaAviso } from "@/lib/financeiro/consultas";
import { agoraEmBrasilia, hojeEmBrasilia } from "@/lib/financeiro/formato";
import { somarDias } from "@/lib/producao/calendario";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { CarregadorDoSeletor } from "@/components/amassa/estoque/carregador-do-seletor";
import { ProvedorDoEstoque } from "@/components/amassa/estoque/provedor-estoque";
import { AReceber, EsqueletoDoAReceber } from "@/components/amassa/agenda/a-receber";
import { AbasDaAgenda } from "@/components/amassa/agenda/abas-da-agenda";
import { AvisoDaAgenda } from "@/components/amassa/agenda/aviso-da-agenda";
import { BarraDaAgenda } from "@/components/amassa/agenda/barra-da-agenda";
import { FolhaLancar } from "@/components/amassa/agenda/folha-lancar";
import { EsqueletoDasFichas, ListaFichas, type FichaNaLista } from "@/components/amassa/agenda/lista-fichas";
import { EsqueletoDoMes, GradeDoMes } from "@/components/amassa/agenda/grade-do-mes";
import { EsqueletoDoNoSite, MolduraNoSite } from "@/components/amassa/agenda/moldura-no-site";
import { EsqueletoDosNumeros, NumerosDaAgenda } from "@/components/amassa/agenda/numeros-da-agenda";
import {
  EsqueletoDasPessoas,
  ListaPessoas,
  type FichaDoServidor,
} from "@/components/amassa/agenda/lista-pessoas";
import {
  SemanaDaAgenda,
  type TurmaDoServidor,
  type UsoDoServidor,
} from "@/components/amassa/agenda/semana-da-agenda";

type ParametrosDaAgenda = {
  aba?: string | string[];
  busca?: string | string[];
  quantos?: string | string[];
  pessoa?: string | string[];
  vista?: string | string[];
  semana?: string | string[];
  mes?: string | string[];
  evento?: string | string[];
  turma?: string | string[];
  uso?: string | string[];
  lancar?: string | string[];
  dia?: string | string[];
  aviso?: string | string[];
  documento?: string | string[];
  dispensadas?: string | string[];
};

function urlDaAgenda(consulta: string): string {
  return rotaDeGestao(`/agenda?${consulta}`);
}

// `/gestao/agenda` — a semana (padrão) ou o mês. `exigirUsuario()` como PRIMEIRA instrução — regra
// do CLAUDE.md, verificada por `npm run verificar-acoes`. "Hoje" é decidido AQUI, no servidor
// (Brasília), e passado ao módulo puro — o cliente nunca decide o dia. A URL manda (normalizada por
// `lib/agenda/abas.ts`, parâmetro estranho cai no padrão, nunca em erro): `?vista=semana|mes`,
// `?semana=` (qualquer dia; vira a segunda dela), `?mes=AAAA-MM`, `?evento=` (a folha aberta),
// `?turma=` (a folha da turma, no lugar da folha da data — D-03, UI-D25), `?uso=` (a folha do uso
// livre — plano 09).
// `?lancar=1&dia=` (a folha "Lançar na agenda") é lido pelo cliente (`FolhaLancar`), que abre e
// fecha por `pushState`. `?aba=` escolhe a aba (05-04): "agenda" (padrão — a semana ou o mês),
// "pessoas" (`?busca=`, `?quantos=`, `?pessoa=` — a ficha aberta) ou "receber" (plano 11 — o que
// falta receber e o "Recebi agora"), "fichas" (quick 261211-fa2 — as fichas de evento, com a sobra lotada
// calculada AQUI, no servidor), "site" (plano 15 — o que vai ao ar no site, ao vivo) ou "numeros"
// (plano 14 — o mês até hoje, só leitura).
export default async function PaginaAgenda({
  searchParams,
}: {
  searchParams: Promise<ParametrosDaAgenda>;
}) {
  await exigirUsuario();
  const hoje = hojeEmBrasilia(new Date());
  const parametros = await searchParams;
  const aba = abaDaAgendaDaUrl(parametros.aba);
  const vista = vistaDaUrl(parametros.vista);

  return (
    <>
      <CabecalhoPagina titulo={TITULO_AGENDA} />
      {/* As abas 16px abaixo do cabeçalho; o conteúdo da aba 24px abaixo delas (05-UI-SPEC.md
          §"Página /gestao/agenda"). */}
      <div className="pt-4">
        {/* O contador " · {N}" de "A receber" espera o banco sem segurar as abas: enquanto conta, elas
            aparecem sem ele (UI E15·zero-one-many). */}
        <Suspense fallback={<AbasDaAgenda abaAtual={aba} />}>
          <AbasComContagem aba={aba} hoje={hoje} />
        </Suspense>
      </div>
      {aba === "site" ? (
        // "No site" (AGE-18, UI-D18): a moldura vai até 1080px, mais larga que o resto da Agenda.
        <div className="flex flex-col gap-4 px-6 pt-6 pb-6 md:px-8">
          <Suspense fallback={<EsqueletoDoNoSite />}>
            <NoSiteCarregado hoje={hoje} />
          </Suspense>
        </div>
      ) : (
      <div className="flex max-w-3xl flex-col gap-4 px-6 pt-6 pb-6 md:px-8">
        {aba === "fichas" ? (
          // Fichas (quick 261211-fa2, D-01) espera o banco atrás do esqueleto DELA (cabeçalho + 3 cartões); a
          // leitura que falha cai no `error.tsx` da página, como Números e Pessoas.
          <Suspense fallback={<EsqueletoDasFichas />}>
            <FichasCarregadas />
          </Suspense>
        ) : aba === "numeros" ? (
          // Números (AGE-19) espera o banco atrás do esqueleto DELA (4 quadros + 7 barras); a leitura que
          // falha cai no `error.tsx` da página, como Pessoas.
          <Suspense fallback={<EsqueletoDosNumeros />}>
            <NumerosCarregados hoje={hoje} />
          </Suspense>
        ) : aba === "receber" ? (
          // "A receber" (AGE-15) espera o banco atrás do esqueleto DELA (cabeçalho + sanfona + 4 linhas).
          <>
            <Suspense fallback={<EsqueletoDoAReceber />}>
              <AReceberCarregado hoje={hoje} quantasDispensadas={quantasDispensadasDaUrl(parametros.dispensadas)} />
            </Suspense>
            {/* A volta da Venda aberta pela Agenda (plano 12, UI-D26): o toast uma vez. */}
            {parametros.aviso === "lancado" && idDaUrl(parametros.documento) !== null ? (
              <Suspense fallback={null}>
                <AvisoDoLancamento documentoId={idDaUrl(parametros.documento) ?? ""} />
              </Suspense>
            ) : null}
          </>
        ) : aba === "pessoas" ? (
          // A lista de Pessoas espera o banco atrás do esqueleto DELA (busca + 6 linhas). Sem `key`
          // da busca: digitar não troca a lista pelo esqueleto nem tira o foco do campo.
          <Suspense fallback={<EsqueletoDasPessoas />}>
            <PessoasCarregadas
              busca={buscaDaUrl(parametros.busca)}
              quantos={quantosDaUrl(parametros.quantos)}
              idDaPessoa={pessoaDaUrl(parametros.pessoa)}
              idDaTurma={turmaDaUrl(parametros.turma)}
              hoje={hoje}
            />
          </Suspense>
        ) : (
          <>
            {vista === "mes" ? (
              <VistaDoMes mes={mesDaUrl(parametros.mes, hoje)} hoje={hoje} />
            ) : (
              <VistaDaSemana parametros={parametros} hoje={hoje} />
            )}
            {/* O preço da hora (a dica do uso livre) espera o banco sem segurar a semana. */}
            <Suspense fallback={null}>
              <FolhaLancarCarregada hoje={hoje} />
            </Suspense>
          </>
        )}
      </div>
      )}
    </>
  );
}

// As abas com o contador de "A receber". D-02: a mensalidade do mês nasce ANTES de contar (a mesma
// escrita idempotente da ficha e da aba — o porquê está em `garantirMensalidadesDoMes`), para o número
// da aba nunca ser menor que a lista. A conta que falha não derruba a página: as abas aparecem sem ela.
// Fase 06.5 (D-21): as quatro seções desta página que garantem o mês (abas, “A receber”, Pessoas, a
// ficha) passam por `garantirMensalidadesDoMesNaRequisicao` — a escrita roda UMA vez por requisição.
// A aba "No site" (UI-D18): a MESMA leitura pública do site, ao vivo, SEM o try/catch dele — se ela
// falhar, o erro sobe ao `error.tsx` da Agenda ("Não deu para carregar a agenda…" + "Tentar de novo"),
// nunca o estado da D-11, que diria ao gestor "nenhuma aula pública" sem ser verdade (decisão do
// backstop E19 error).
async function NoSiteCarregado({ hoje }: { hoje: string }) {
  const agenda = agendaPublica(await lerAgendaPublica(hoje), hoje);
  return <MolduraNoSite agenda={agenda} />;
}

async function AbasComContagem({ aba, hoje }: { aba: AbaDaAgenda; hoje: string }) {
  let quantos = 0;
  try {
    await garantirMensalidadesDoMesNaRequisicao(mesDaData(hoje));
    quantos = await quantosAReceber();
  } catch (erro) {
    console.error("Falha ao contar o que falta receber:", erro);
  }
  return <AbasDaAgenda abaAtual={aba} quantosAReceber={quantos} />;
}

// A aba "A receber" (AGE-15): D-02 — a mensalidade do mês de quem já era aluno nasce ANTES de ler, pela
// mesma escrita idempotente da ficha (a página já chamou `exigirUsuario()` na primeira linha). A leitura
// que falha cai no `error.tsx` da página, como a lista de Pessoas. `?dispensadas=` (plano 13): quantas a
// sanfona “Dispensadas” mostra — 20 por vez.
async function AReceberCarregado({ hoje, quantasDispensadas }: { hoje: string; quantasDispensadas: number }) {
  await garantirMensalidadesDoMesNaRequisicao(mesDaData(hoje));
  const dados = await lerAReceber({ quantasDispensadas });
  return <AReceber dados={dados} />;
}

// A aba Números (AGE-19): do dia 1 até hoje, no fuso do ateliê (`hoje` decidido acima, em Brasília). Só
// leitura — nenhuma escrita, nem a mensalidade do mês (D-02 lista as telas que a criam; Números não conta
// cobrança nenhuma). As contas são do puro `numerosDoMes`.
// Quick 261211-jgz (D-09, DP-11): em paralelo, os eventos com baixa do mês → `resultadoPorTipoDoMes` (puro).
async function NumerosCarregados({ hoje }: { hoje: string }) {
  const mes = hoje.slice(0, 7);
  const [dados, baixados] = await Promise.all([dadosDosNumeros(mes, hoje), eventosComBaixaDoMes(mes, hoje)]);
  const numeros = numerosDoMes(dados, hoje);
  return <NumerosDaAgenda numeros={numeros} mes={mes} eventosDoMes={resultadoPorTipoDoMes(baixados)} />;
}

// A aba Fichas (quick 261211-fa2): as fichas, os saldos do Estoque (a MESMA consulta em `cache` da
// requisição) e a taxa do cartão, em paralelo; a sobra lotada de cada ficha é a do puro `resumoDaFicha`
// (D-07, D-09) — a mesma conta do painel do editor. Só leitura (D-02). A página já chamou `exigirUsuario()`.
async function FichasCarregadas() {
  const [fichas, saldos, taxaCartaoPontosBase] = await Promise.all([
    listarFichasEvento(),
    listarSaldosDaRequisicao(),
    obterTaxaDoCartao(),
  ]);
  const estados = new Map<string, EstadoDoItem>(
    saldos.map((saldo) => [
      saldo.id,
      {
        saldoMilesimos: saldo.saldoMilesimos,
        valorCentavos: saldo.valorCentavos,
        ultimaEntradaComPreco: saldo.ultimaEntradaComPreco,
      },
    ]),
  );
  const naLista: FichaNaLista[] = fichas.map((ficha) => {
    const conta = paraFichaDeConta(ficha, estados);
    const resumo = resumoDaFicha(conta, taxaCartaoPontosBase);
    return {
      id: ficha.id,
      nome: ficha.nome,
      tipo: ficha.tipo,
      vagas: ficha.vagas,
      preco: conta.preco,
      sobraLotadaCentavos: resumo.lotado.sobraCentavos,
      margemLotadaPontosBase: resumo.lotado.margemPontosBase,
      materiaisSemCusto: resumo.materiaisSemCusto,
      arquivada: ficha.arquivadaEm !== null,
    };
  });
  return <ListaFichas fichas={naLista} />;
}

// A volta do “Lançar na Venda” (plano 12): `?aba=receber&aviso=lancado&documento={id}` — o número da venda
// é lido AQUI, no servidor; a frase pronta desce para `AvisoDaAgenda`, que mostra o toast uma vez e limpa a
// URL. Documento que não existe (URL adulterada) ou leitura que falha: nenhum toast, a página segue.
async function AvisoDoLancamento({ documentoId }: { documentoId: string }) {
  let texto: string | null = null;
  try {
    const documento = await obterDocumentoParaAviso(documentoId);
    texto = documento ? toastLancadoNaVenda(documento.numero) : null;
  } catch (erro) {
    console.error("Falha ao ler a venda da volta do “Lançar na Venda”:", erro);
  }
  return <AvisoDaAgenda texto={texto} />;
}

// A aba Pessoas (AGE-06): o cadastro de clientes (D-01), lido por `lib/clientes` — o mesmo de
// Cadastros → Clientes. A lista que falha cai no `error.tsx` da página (UI E12·error); a FICHA que
// falha mostra o erro dentro da folha (UI E13·error), por isso tem `try` próprio. `?turma=` ("ver turma"
// na ficha) abre a folha da turma no lugar da ficha (plano 07).
async function PessoasCarregadas({
  busca,
  quantos,
  idDaPessoa,
  idDaTurma,
  hoje,
}: {
  busca: string;
  quantos: number;
  idDaPessoa: string | null;
  idDaTurma: string | null;
  hoje: string;
}) {
  // D-02 também aqui (plano 13): a lista de Pessoas é parte de “abrir a Agenda” — a mensalidade do mês de
  // quem já era aluno nasce ANTES de contar a tag “{n} a receber” de cada pessoa, senão a conta do mês novo
  // sairia baixa até alguém abrir “A receber”, a ficha ou o Início. A mesma escrita idempotente da ficha
  // (chave única + `on conflict do nothing` — o porquê está em `garantirMensalidadesDoMes`); a página já
  // chamou `exigirUsuario()` na primeira linha.
  await garantirMensalidadesDoMesNaRequisicao(mesDaData(hoje));
  const [lista, ficha, turmaAberta] = await Promise.all([
    listarClientes({ busca, quantos }),
    lerFicha(idDaPessoa, hoje),
    lerTurma(idDaTurma, hoje),
  ]);
  const ids = lista.clientes.map((cliente) => cliente.id);
  const [turmasPorPessoa, aReporPorPessoa, aReceberPorPessoa] = await Promise.all([
    turmasPorCliente(ids),
    saldosDeReposicao(ids),
    aReceberPorCliente(ids),
  ]);
  return (
    <ListaPessoas
      pessoas={lista.clientes}
      haMais={lista.haMais}
      busca={busca}
      quantos={quantos}
      ficha={ficha}
      turmasPorPessoa={turmasPorPessoa}
      aReporPorPessoa={aReporPorPessoa}
      aReceberPorPessoa={aReceberPorPessoa}
      turmaAberta={turmaAberta}
      hoje={hoje}
    />
  );
}

async function lerFicha(id: string | null, hoje: string): Promise<FichaDoServidor> {
  if (id === null) {
    return { estado: "nenhuma" };
  }
  let pessoa: ClienteDaLista | null = null;
  try {
    pessoa = await obterCliente(id);
    if (pessoa === null) {
      return { estado: "inexistente", id };
    }
    // D-02: a mensalidade do mês nasce ao abrir a ficha, ANTES de ler as turmas e as cobranças da
    // pessoa — escrita idempotente pela chave única (o porquê está em `garantirMensalidadesDoMes`). A
    // página já chamou `exigirUsuario()` na primeira linha (T-05-32).
    await garantirMensalidadesDoMesNaRequisicao(mesDaData(hoje));
    const [vindas, turmas, creditos, aReceberCentavos] = await Promise.all([
      ultimasVindas(id, hoje),
      turmasDaPessoa(id, hoje),
      creditosDoCliente(db, id),
      cobrancasDaPessoa(id),
    ]);
    return {
      estado: "carregada",
      pessoa,
      conteudo: { vindas, turmas, mes: mesDaData(hoje), aRepor: creditos.saldo, aReceberCentavos },
    };
  } catch (erro) {
    console.error("Falha ao carregar a ficha da pessoa:", erro);
    return { estado: "erro", id, pessoa };
  }
}

// O endereço de cada vista para o alternador: a semana leva ao mês dela (o de hoje, quando ela
// contém hoje; senão o da quinta-feira — o mês que tem mais dias dela); o mês leva à semana de
// hoje, quando é o mês de hoje, ou à semana do dia 1.
function hrefsDaVista(semanaNaTela: string, mesNaTela: string): Record<VistaDaAgenda, string> {
  return {
    semana: urlDaAgenda(`semana=${semanaNaTela}`),
    mes: urlDaAgenda(`vista=mes&mes=${mesNaTela}`),
  };
}

// A folha "Lançar na agenda" com o preço da hora do uso livre (D-17: o item "Uso livre (hora)",
// achado pela chave). Sem o preço — ou sem conseguir lê-lo — a dica diz onde cadastrar.
//
// Quick 261211-guo (DP-12): as fichas ATIVAS, em paralelo com o preço da hora, resumidas para a folha ("Usar uma
// ficha" na aula avulsa e no evento contratado). Falha ao ler: `null` — a folha funciona sem ficha e avisa.
async function FolhaLancarCarregada({ hoje }: { hoje: string }) {
  const [preco, fichas] = await Promise.allSettled([precoDaHoraDoUsoLivre(), listarFichasEvento()]);
  if (preco.status === "rejected") {
    console.error("Falha ao ler o preço da hora do uso livre:", preco.reason);
  }
  if (fichas.status === "rejected") {
    console.error("Falha ao ler as fichas para a folha Lançar:", fichas.reason);
  }
  const resumidas: FichaResumida[] | null =
    fichas.status === "fulfilled"
      ? fichas.value
          .filter((ficha) => ficha.arquivadaEm === null)
          .map((ficha) => ({
            id: ficha.id,
            nome: ficha.nome,
            tipo: ficha.tipo,
            modeloPreco: ficha.modeloPreco,
            vagas: ficha.vagas,
            preco: paraFichaDeConta(ficha, new Map()).preco,
          }))
      : null;
  return (
    <FolhaLancar
      hoje={hoje}
      precoDaHoraCentavos={preco.status === "fulfilled" ? preco.value : null}
      fichas={resumidas}
    />
  );
}

// O uso livre de `?uso=` (plano 09): a leitura que falha mostra o erro DENTRO da folha.
async function lerUsoLivre(id: string | null, hoje: string): Promise<UsoDoServidor> {
  if (id === null) {
    return { estado: "nenhum" };
  }
  try {
    const uso = await obterUsoLivre(id, hoje);
    return uso === null ? { estado: "inexistente", id } : { estado: "carregado", uso };
  } catch (erro) {
    console.error("Falha ao carregar o uso livre:", erro);
    return { estado: "erro", id };
  }
}

// A turma de `?turma=`: a leitura que falha mostra o erro DENTRO da folha (UI E11·error), não a
// página de erro.
// O evento de `?evento=` (WR-04 da revisão B): a leitura que falha mostra "Não deu para carregar esta
// aula" DENTRO da folha (UI-SPEC, tabela de erros), não troca a semana inteira pelo error.tsx.
async function lerEvento(
  id: string | null,
  hoje: string,
): Promise<{ evento: Awaited<ReturnType<typeof obterEvento>>; erro: boolean }> {
  if (id === null) {
    return { evento: null, erro: false };
  }
  try {
    return { evento: await obterEvento(id, hoje), erro: false };
  } catch (erro) {
    console.error("Falha ao carregar o evento:", erro);
    return { evento: null, erro: true };
  }
}

async function lerTurma(id: string | null, hoje: string): Promise<TurmaDoServidor> {
  if (id === null) {
    return { estado: "nenhuma" };
  }
  try {
    const turma = await obterTurma(id, hoje);
    return turma === null ? { estado: "inexistente", id } : { estado: "carregada", turma };
  } catch (erro) {
    console.error("Falha ao carregar a turma:", erro);
    return { estado: "erro", id };
  }
}

async function VistaDaSemana({ parametros, hoje }: { parametros: ParametrosDaAgenda; hoje: string }) {
  const segunda = semanaDaUrl(parametros.semana, hoje);
  const idDoEvento = idDaUrl(parametros.evento);

  const [eventos, { evento: eventoAberto, erro: erroDoEvento }, turmaAberta, usoAberto] = await Promise.all([
    lerSemana(segunda, hoje),
    lerEvento(idDoEvento, hoje),
    lerTurma(turmaDaUrl(parametros.turma), hoje),
    lerUsoLivre(usoDaUrl(parametros.uso), hoje),
  ]);

  const dias = agruparPorDia(segunda, eventos).map((grupo) => ({
    data: grupo.data,
    rotulo: rotuloDoDia(grupo.data, hoje),
    ehHoje: grupo.data === hoje,
    eventos: grupo.itens,
  }));
  const contemHoje = segunda === segundaDaSemana(hoje);
  const mesDaSemana = contemHoje ? hoje.slice(0, 7) : somarDias(segunda, 3).slice(0, 7);

  return (
    <>
      <BarraDaAgenda
        vista="semana"
        titulo={tituloDaSemana(segunda)}
        rotuloAnterior={ROTULO_SEMANA_ANTERIOR}
        rotuloProximo={ROTULO_PROXIMA_SEMANA}
        hrefAnterior={urlDaAgenda(`semana=${somarDias(segunda, -7)}`)}
        hrefProximo={urlDaAgenda(`semana=${somarDias(segunda, 7)}`)}
        hrefDaVista={hrefsDaVista(segunda, mesDaSemana)}
        hrefHoje={`${urlDaAgenda(`semana=${hoje}`)}#dia-${hoje}`}
        hoje={hoje}
      />
      {/* O seletor "Qual material?" do uso livre (plano 10) lê a lista do Estoque pelo provedor da Fase 06,
          entregue pelo mesmo carregador da aba Saldos — só com um uso NO ESPAÇO aberto (fallback nulo: a
          folha aparece já, e o seletor mostra o esqueleto até a lista chegar). O provedor fica sempre, para a
          árvore da semana não trocar de forma ao abrir e fechar a folha. */}
      <ProvedorDoEstoque>
        {usoAberto.estado === "carregado" && usoAberto.uso.estado === "no_espaco" ? (
          <Suspense fallback={null}>
            <CarregadorDoSeletor />
          </Suspense>
        ) : null}
        <SemanaDaAgenda
          dias={dias}
          hoje={hoje}
          turmaAberta={turmaAberta}
          eventoAberto={eventoAberto}
          eventoInexistente={idDoEvento !== null && eventoAberto === null && !erroDoEvento}
          erroAoCarregarEvento={erroDoEvento}
          usoAberto={usoAberto}
          // UI-D7: o "Saiu às" de um uso de hoje vem com a hora de AGORA, decidida aqui, no servidor (Brasília)
          // — nunca o relógio do celular.
          agora={agoraEmBrasilia(new Date())}
          rolarAte={parametros.semana === undefined && contemHoje ? hoje : null}
        />
      </ProvedorDoEstoque>
    </>
  );
}

function VistaDoMes({ mes, hoje }: { mes: string; hoje: string }) {
  const semanaDoMes = mes === hoje.slice(0, 7) ? segundaDaSemana(hoje) : segundaDaSemana(`${mes}-01`);
  return (
    <>
      <BarraDaAgenda
        vista="mes"
        titulo={tituloDoMes(mes)}
        rotuloAnterior={ROTULO_MES_ANTERIOR}
        rotuloProximo={ROTULO_PROXIMO_MES}
        hrefAnterior={urlDaAgenda(`vista=mes&mes=${mesVizinho(mes, -1)}`)}
        hrefProximo={urlDaAgenda(`vista=mes&mes=${mesVizinho(mes, 1)}`)}
        hrefDaVista={hrefsDaVista(semanaDoMes, mes)}
        hrefHoje={urlDaAgenda(`vista=mes&mes=${hoje.slice(0, 7)}`)}
        hoje={hoje}
      />
      {/* A grade espera o banco atrás do esqueleto do MÊS (o \`loading.tsx\` da rota não sabe a
          vista e desenha a semana). */}
      <Suspense key={mes} fallback={<EsqueletoDoMes />}>
        <MesCarregado mes={mes} hoje={hoje} />
      </Suspense>
    </>
  );
}

async function MesCarregado({ mes, hoje }: { mes: string; hoje: string }) {
  const lancamentos = await lerMes(mes);
  const porDia = new Map<string, { tipo: (typeof lancamentos)[number]["tipo"] }[]>();
  for (const lancamento of lancamentos) {
    const doDia = porDia.get(lancamento.data) ?? [];
    doDia.push({ tipo: lancamento.tipo });
    porDia.set(lancamento.data, doDia);
  }
  const celulas = gradeDoMes(mes).map((celula) => {
    const doDia = porDia.get(celula.data) ?? [];
    return {
      data: celula.data,
      doMes: celula.doMes,
      ehHoje: celula.data === hoje,
      pontos: pontosDoDia(doDia),
      rotulo: rotuloDaCelulaDoMes(celula.data, resumoDoDia(doDia), hoje),
    };
  });
  const vazio = !lancamentos.some((lancamento) => lancamento.data.startsWith(mes));
  return <GradeDoMes celulas={celulas} vazio={vazio} />;
}
