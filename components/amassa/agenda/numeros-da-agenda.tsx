import type { ResultadoDoMes } from "@/lib/agenda/baixa-do-evento";
import type { NumerosDoMes } from "@/lib/agenda/numeros";
import { nomeDoMes } from "@/lib/agenda/semana";
import {
  DICA_HORAS_PESSOA,
  ROTULO_QUADRO_AULAS_A_REPOR,
  ROTULO_QUADRO_PESSOAS_NO_ESPACO,
  ROTULO_QUADRO_PRESENCA,
  ROTULO_QUADRO_USO_LIVRE,
  SUB_QUADRO_AULAS_A_REPOR,
  SUB_QUADRO_PESSOAS_NO_ESPACO,
  TITULO_DIA_MAIS_USADO,
  horasNosNumeros,
  porcentoDaPresenca,
  subQuadroPresenca,
  tituloDosNumeros,
  visitasDoUsoLivre,
} from "@/lib/agenda/textos";
import {
  FRASE_NENHUM_EVENTO_COM_BAIXA,
  NOTA_EVENTOS_COM_BAIXA,
  ROTULO_CUSTOS_LANCADOS,
  ROTULO_EVENTOS,
  ROTULO_PESSOAS,
  ROTULO_RECEITA,
  ROTULO_SOBRA,
  ROTULO_TIPO_DE_EVENTO,
  ROTULO_TIPO_DE_FICHA,
  ROTULO_TOTAL,
  TITULO_EVENTOS_COM_BAIXA,
} from "@/lib/agenda/textos-fichas";
import { formatarReais } from "@/lib/financeiro/formato";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type NumerosDaAgendaProps = {
  numeros: NumerosDoMes;
  // "AAAA-MM" — o mês de hoje.
  mes: string;
  // Quick 261211-jgz (D-09, DP-11): o resultado do mês por tipo de evento, só dos eventos com baixa.
  eventosDoMes: ResultadoDoMes;
};

// A sobra negativa leva o sinal "−" (nunca só a cor).
function dinheiroComSinal(centavos: number): string {
  return centavos < 0 ? `−${formatarReais(Math.abs(centavos))}` : formatarReais(centavos);
}

const CLASSE_DA_CELULA = "text-apoio py-2 pr-3 text-right tabular-nums whitespace-nowrap";

// "Eventos com baixa" (DP-11): a única parte da aba com dinheiro. No celular, a tabela rola na horizontal dentro
// do bloco, sem quebrar a página.
function EventosComBaixa({ resultado }: { resultado: ResultadoDoMes }) {
  return (
    <section data-testid="numeros-eventos" className={cn(CLASSE_DO_BLOCO, "min-w-0")} aria-labelledby="numeros-titulo-eventos">
      <h2 id="numeros-titulo-eventos" className={CLASSE_DO_TITULO}>
        {TITULO_EVENTOS_COM_BAIXA}
      </h2>
      {resultado.linhas.length === 0 ? (
        <p data-testid="numeros-eventos-vazio" className="text-corpo text-tinta-fraca">
          {FRASE_NENHUM_EVENTO_COM_BAIXA}
        </p>
      ) : (
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse">
            <thead>
              <tr className="border-borda border-b">
                <th scope="col" className="text-apoio text-tinta-fraca py-2 pr-3 text-left font-semibold">
                  {ROTULO_TIPO_DE_EVENTO}
                </th>
                {[ROTULO_EVENTOS, ROTULO_PESSOAS, ROTULO_RECEITA, ROTULO_CUSTOS_LANCADOS, ROTULO_SOBRA].map((rotulo) => (
                  <th key={rotulo} scope="col" className="text-apoio text-tinta-fraca py-2 pr-3 text-right font-semibold">
                    {rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultado.linhas.map((linha) => (
                <tr key={linha.tipo} data-testid="numeros-eventos-linha" data-tipo={linha.tipo} className="border-borda border-b">
                  <th scope="row" className="text-apoio text-tinta py-2 pr-3 text-left font-semibold">
                    {ROTULO_TIPO_DE_FICHA[linha.tipo]}
                  </th>
                  <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{linha.eventos}</td>
                  <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{linha.pessoas}</td>
                  <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{formatarReais(linha.receitaCentavos)}</td>
                  <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{formatarReais(linha.custosCentavos)}</td>
                  <td className={cn(CLASSE_DA_CELULA, linha.sobraCentavos < 0 ? "text-erro font-semibold" : "text-tinta")}>
                    {dinheiroComSinal(linha.sobraCentavos)}
                  </td>
                </tr>
              ))}
              <tr data-testid="numeros-eventos-total" className="font-semibold">
                <th scope="row" className="text-apoio text-tinta py-2 pr-3 text-left font-semibold">
                  {ROTULO_TOTAL}
                </th>
                <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{resultado.total.eventos}</td>
                <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{resultado.total.pessoas}</td>
                <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{formatarReais(resultado.total.receitaCentavos)}</td>
                <td className={cn(CLASSE_DA_CELULA, "text-tinta")}>{formatarReais(resultado.total.custosCentavos)}</td>
                <td className={cn(CLASSE_DA_CELULA, resultado.total.sobraCentavos < 0 ? "text-erro" : "text-tinta")}>
                  {dinheiroComSinal(resultado.total.sobraCentavos)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="text-apoio text-tinta-fraca">{NOTA_EVENTOS_COM_BAIXA}</p>
    </section>
  );
}

const CLASSE_DO_BLOCO = "bg-superficie border-borda flex flex-col gap-4 rounded-lg border p-4";
const CLASSE_DO_TITULO = "text-titulo text-tinta";
// Os quadros: 2 × 2 abaixo de 640px, 4 colunas a partir de 640px (gap 8px / 16px).
const CLASSE_DA_GRADE = "grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4";

function Quadro({
  testId,
  rotulo,
  numero,
  sub,
  escuro = false,
}: {
  testId: string;
  rotulo: string;
  numero: string;
  sub: string;
  escuro?: boolean;
}) {
  return (
    <div
      data-testid={testId}
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg p-4",
        escuro ? "bg-tinta text-white" : "border-borda bg-superficie border",
      )}
    >
      <span
        data-testid={`${testId}-rotulo`}
        className={cn(
          "text-apoio font-semibold tracking-[0.06em] break-words uppercase",
          escuro ? "text-borda-forte" : "text-tinta-fraca",
        )}
      >
        {rotulo}
      </span>
      <strong
        data-testid={`${testId}-numero`}
        className={cn("text-display tabular-nums break-words", escuro ? "text-white" : "text-tinta")}
      >
        {numero}
      </strong>
      <span
        data-testid={`${testId}-sub`}
        className={cn("text-apoio break-words", escuro ? "text-borda-forte" : "text-tinta-fraca")}
      >
        {sub}
      </span>
    </div>
  );
}

// A aba Números (AGE-19; 05-UI-SPEC.md §"Aba Números", §"Números"): só leitura, do dia 1 até hoje no
// fuso do ateliê. Quatro quadros não clicáveis — o quarto, "Pessoas no espaço", escuro como o saldo do
// Caixa (`tiles-caixa.tsx`; par A16) — e as sete barras "Em que dia o espaço é mais usado", de segunda
// a domingo, com o valor ESCRITO ao lado (a barra é `aria-hidden`; par A17). *Até a quick 261211-jgz:* "Nenhum
// valor em dinheiro (§8 do briefing)." Desde ela (DP-11), os quadros e as barras continuam sem dinheiro; o bloco
// "Eventos com baixa" mostra receita, custos e sobra do mês por tipo de evento. Os números vêm prontos dos puros
// `numerosDoMes` e `resultadoPorTipoDoMes`; nenhuma conta nasce aqui.
export function NumerosDaAgenda({ numeros, mes, eventosDoMes }: NumerosDaAgendaProps) {
  const maior = Math.max(1, ...numeros.barras.map((barra) => barra.horas));
  return (
    <div data-testid="agenda-numeros" className="flex flex-col gap-6">
      <section className={CLASSE_DO_BLOCO} aria-labelledby="numeros-titulo-mes">
        <h2 id="numeros-titulo-mes" className={CLASSE_DO_TITULO}>
          {tituloDosNumeros(nomeDoMes(mes))}
        </h2>
        <div className={CLASSE_DA_GRADE}>
          <Quadro
            testId="numeros-quadro-uso"
            rotulo={ROTULO_QUADRO_USO_LIVRE}
            numero={horasNosNumeros(numeros.usoLivre.horas)}
            sub={visitasDoUsoLivre(numeros.usoLivre.visitas)}
          />
          <Quadro
            testId="numeros-quadro-presenca"
            rotulo={ROTULO_QUADRO_PRESENCA}
            numero={porcentoDaPresenca(numeros.presenca.porcento)}
            sub={subQuadroPresenca(numeros.presenca.porcento, numeros.presenca.faltas)}
          />
          <Quadro
            testId="numeros-quadro-repor"
            rotulo={ROTULO_QUADRO_AULAS_A_REPOR}
            numero={String(numeros.aRepor)}
            sub={SUB_QUADRO_AULAS_A_REPOR}
          />
          <Quadro
            testId="numeros-quadro-pessoas"
            rotulo={ROTULO_QUADRO_PESSOAS_NO_ESPACO}
            numero={String(numeros.pessoas)}
            sub={SUB_QUADRO_PESSOAS_NO_ESPACO}
            escuro
          />
        </div>
      </section>

      <section className={CLASSE_DO_BLOCO} aria-labelledby="numeros-titulo-dias">
        <h2 id="numeros-titulo-dias" className={CLASSE_DO_TITULO}>
          {TITULO_DIA_MAIS_USADO}
        </h2>
        <ul className="flex flex-col gap-2">
          {numeros.barras.map((barra) => (
            <li
              key={barra.dia}
              data-testid={`numeros-barra-${barra.dia}`}
              className="text-apoio grid grid-cols-[44px_1fr_auto] items-center gap-2"
            >
              <span className="text-tinta-media">{barra.dia}</span>
              <span aria-hidden="true" className="bg-superficie-2 h-4 overflow-hidden rounded-sm">
                <span
                  className="bg-area-espaco block h-full rounded-sm"
                  style={{ width: `${(barra.horas / maior) * 100}%` }}
                />
              </span>
              <span data-testid={`numeros-barra-${barra.dia}-valor`} className="text-tinta text-right tabular-nums">
                {horasNosNumeros(barra.horas)}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-apoio text-tinta-fraca">{DICA_HORAS_PESSOA}</p>
      </section>

      <EventosComBaixa resultado={eventosDoMes} />
    </div>
  );
}

const QUADROS = [0, 1, 2, 3] as const;
const BARRAS = [0, 1, 2, 3, 4, 5, 6] as const;

// O esqueleto da aba (05-UI-SPEC.md §Carregando): 4 quadros + 7 barras.
export function EsqueletoDosNumeros() {
  return (
    <div data-testid="numeros-carregando" aria-busy="true" className="flex flex-col gap-6">
      <div className={CLASSE_DO_BLOCO}>
        <Skeleton className="h-6 w-40" />
        <div className={CLASSE_DA_GRADE}>
          {QUADROS.map((quadro) => (
            <Skeleton key={quadro} className="h-28 rounded-lg" />
          ))}
        </div>
      </div>
      <div className={CLASSE_DO_BLOCO}>
        <Skeleton className="h-6 w-64" />
        {BARRAS.map((barra) => (
          <Skeleton key={barra} className="h-5 w-full" />
        ))}
      </div>
    </div>
  );
}
