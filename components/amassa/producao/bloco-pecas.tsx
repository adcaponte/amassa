import type { FotosDaOrdem } from "@/lib/combinacoes/consultas";
import { chaveDoPar, codigoDaCombinacao, podeFotografarALinha } from "@/lib/combinacoes/regras";
import { hrefDoCaixa, hrefDoOrcamento } from "@/lib/financeiro/navegacao";
import type { OpcaoDoPlano, OrigemDaOrdem, PecaDaOrdem } from "@/lib/producao/consultas";
import { horasDaOrdem, horasDaPeca } from "@/lib/producao/horas";
import { textoDaLinhaDoPlano } from "@/lib/producao/plano";
import {
  TEXTO_NO_FINANCEIRO,
  TEXTO_SEM_ESTIMATIVA,
  TEXTO_TRABALHO_ESTIMADO,
  TEXTO_VEIO_DO,
  altDaFotoDeReferencia,
  textoAMais,
  textoHoras,
  textoLinhaDaPeca,
  textoOrcamentoDaOrigem,
  textoSubLinhaDaPeca,
  textoVendaDaOrigem,
} from "@/lib/producao/textos";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { FotosDaLinha } from "@/components/amassa/combinacoes/fotos-da-linha";
import { CabecalhoPecasPlanejavel } from "./cabecalho-pecas-planejavel";

export type BlocoPecasProps = {
  ordemId: string;
  // "Planejar" (quick 261211-0zn) só com a ordem aguardando o sinal ou em andamento. Quem decide é a
  // página; o servidor confere de novo, sob a trava.
  podePlanejar: boolean;
  // As peças de segurança (o antigo "fazer a mais", que saiu da vista normal e foi para o "Planejar")
  // só existem em encomenda aguardando o sinal ou ativa (D-15; na casa todas as boas vão para o estoque).
  podeDefinirAMais: boolean;
  // Os materiais que se escolhem numa linha do plano — só carregados quando dá para planejar.
  opcoesDoPlano: OpcaoDoPlano[];
  pecas: PecaDaOrdem[];
  // Ids de `orcamento_fotos` — a foto sai pela rota autenticada que já existe; nada é copiado.
  fotos: string[];
  origem: OrigemDaOrdem | null;
  // Quick 261211-1tx: o status decide se a linha aceita foto (nunca cancelada) e as fotos já guardadas
  // de cada linha, com a ficha de cada par.
  statusDaOrdem: "aguardando_sinal" | "ativa" | "concluida" | "cancelada";
  fotosDasLinhas: FotosDaOrdem;
};

const CLASSE_LINK = "text-acento font-semibold underline underline-offset-2";

// O bloco "Peças" da página da ordem (UI-SPEC §"Página da ordem → Coluna da direita"): uma linha por
// peça com as horas à direita — o ÚNICO lugar da fase com horas (PRD-05) —, a sub-linha (cor,
// personalização, exclusiva, sem ficha), as fotos de referência do orçamento (72×72, cada uma abre a
// foto inteira em nova aba por `/gestao/api/orcamentos/fotos/{id}` — a rota que já existe, com
// `exigirUsuario()`; nenhum arquivo copiado) e a linha de origem com os links para o orçamento e
// para a venda.
//
// Quick 261211-0zn: o "Planejar" no canto de cima abre o modo de edição do plano (`EditorDoPlano`); a
// vista normal é só texto — com plano, as linhas dele ("8× MA · B07 Verde lago") no lugar da cor.
export function BlocoPecas({
  ordemId,
  podePlanejar,
  podeDefinirAMais,
  opcoesDoPlano,
  pecas,
  fotos,
  origem,
  statusDaOrdem,
  fotosDasLinhas,
}: BlocoPecasProps) {
  // Horas da ficha × (pedido + a mais) — as a mais dão o mesmo trabalho (`lib/producao/horas.ts`).
  const horasPorPeca = pecas.map(horasDaPeca);
  const horasDaOrdemToda = horasDaOrdem(pecas);

  return (
    <section
      aria-labelledby="ordem-pecas-titulo"
      data-testid="ordem-pecas"
      className="bg-superficie border-borda flex flex-col gap-2 rounded-lg border p-4"
    >
      <CabecalhoPecasPlanejavel
        ordemId={ordemId}
        podePlanejar={podePlanejar}
        podeDefinirAMais={podeDefinirAMais}
        opcoes={opcoesDoPlano}
        pecas={pecas.map((peca) => ({
          id: peca.id,
          descricao: peca.descricao,
          quantidade: peca.quantidade,
          aMais: peca.aMais,
          linhas: peca.linhas.map((linha) => ({
            id: linha.id,
            quantidade: linha.quantidade,
            argilaItemId: linha.argila?.id ?? null,
            esmalteItemId: linha.esmalte?.id ?? null,
            pintada: linha.pintada,
            argila: linha.argila,
            esmalte: linha.esmalte,
          })),
        }))}
      >
      <ul className="flex flex-col">
        {pecas.map((peca, indice) => {
          const horas = horasPorPeca[indice];
          return (
            <li
              key={peca.id}
              data-testid="ordem-peca"
              data-peca-id={peca.id}
              className="border-borda flex flex-col gap-1 border-b py-4 last:border-b-0"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-corpo text-tinta flex min-w-0 flex-wrap items-center gap-2 font-semibold [overflow-wrap:anywhere]">
                  {textoLinhaDaPeca(peca.quantidade, peca.descricao)}
                  {peca.aMais > 0 ? (
                    <span
                      data-testid="ordem-a-mais-chip"
                      className="text-apoio bg-superficie-2 text-tinta-media rounded-full px-2 py-1 font-semibold whitespace-nowrap"
                    >
                      {textoAMais(peca.aMais)}
                    </span>
                  ) : null}
                </span>
                {horas !== null ? (
                  <span
                    data-testid="ordem-peca-horas"
                    className="text-apoio text-tinta-fraca shrink-0 whitespace-nowrap tabular-nums"
                  >
                    {textoHoras(horas)}
                  </span>
                ) : null}
              </div>
              {peca.linhas.length > 0 ? (
                <ul data-testid="ordem-peca-plano" className="flex flex-col">
                  {peca.linhas.map((linha) => (
                    <li
                      key={linha.id}
                      data-testid="ordem-peca-plano-linha"
                      className="text-corpo text-tinta flex min-h-[44px] items-center justify-between gap-2 tabular-nums [overflow-wrap:anywhere]"
                    >
                      <span data-testid="ordem-peca-plano-linha-texto" className="min-w-0">{textoDaLinhaDoPlano(linha)}</span>
                      {/* Quick 261211-1tx: linha com argila e esmalte (e ordem não cancelada) ganha "Fotos" —
                          a foto vai para a ficha da combinação, que nasce na primeira. */}
                      {linha.argila && linha.esmalte && podeFotografarALinha(linha, statusDaOrdem) ? (
                        <FotosDaLinha
                          ordemId={ordemId}
                          linhaId={linha.id}
                          codigo={codigoDaCombinacao(linha.argila, linha.esmalte)}
                          descricao={`${peca.descricao} · ${textoDaLinhaDoPlano(linha)}`}
                          fotos={fotosDasLinhas.porLinha[linha.id] ?? []}
                          fichaId={fotosDasLinhas.fichaPorPar[chaveDoPar(linha.argila.id, linha.esmalte.id)] ?? null}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              <span
                data-testid="ordem-peca-sub-linha"
                className="text-apoio text-tinta-fraca [overflow-wrap:anywhere]"
              >
                {textoSubLinhaDaPeca({
                  // Com plano, a cor do orçamento dá lugar às linhas (a escolha de verdade).
                  cor: peca.linhas.length > 0 ? null : peca.cor,
                  personalizacao: peca.personalizacao,
                  temFicha: peca.fichaId !== null,
                  exclusiva: peca.exclusiva === true,
                })}
              </span>
            </li>
          );
        })}
      </ul>
      </CabecalhoPecasPlanejavel>

      {fotos.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-2">
          {fotos.map((fotoId, indice) => (
            <a
              key={fotoId}
              data-testid="ordem-foto"
              href={`${rotaDeGestao("/api/orcamentos/fotos")}/${fotoId}`}
              target="_blank"
              rel="noopener"
              className="focus-visible:ring-ring block rounded-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              {/* `<img>` puro, como em `fotos-de-referencia.tsx`: a rota autenticada já serve o
                  arquivo no tamanho certo; o otimizador do `next/image` não ajudaria. Tamanho fixo
                  e `overflow-hidden`: foto que não carrega mostra o `alt` dentro da mesma borda. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${rotaDeGestao("/api/orcamentos/fotos")}/${fotoId}`}
                alt={altDaFotoDeReferencia(indice + 1, fotos.length)}
                width={72}
                height={72}
                loading="lazy"
                className="border-borda-forte text-apoio text-tinta-fraca block h-[72px] w-[72px] overflow-hidden rounded-sm border object-cover"
              />
            </a>
          ))}
        </div>
      ) : null}

      <p data-testid="ordem-origem" className="text-apoio text-tinta-fraca pt-2 [overflow-wrap:anywhere]">
        {TEXTO_TRABALHO_ESTIMADO}{" "}
        {horasDaOrdemToda === null ? (
          TEXTO_SEM_ESTIMATIVA
        ) : (
          <span className="text-tinta font-semibold tabular-nums">{textoHoras(horasDaOrdemToda)}</span>
        )}
        {origem ? (
          <>
            {" · "}
            {TEXTO_VEIO_DO}{" "}
            <a
              data-testid="ordem-origem-orcamento"
              href={hrefDoOrcamento(origem.orcamentoId)}
              className={CLASSE_LINK}
            >
              {textoOrcamentoDaOrigem(origem.orcamentoNumero)}
            </a>
            {origem.documentoNumero !== null ? (
              <>
                {" · "}
                <a
                  data-testid="ordem-origem-venda"
                  href={hrefDoCaixa({ parcelaFoco: origem.parcelaDoSinalId })}
                  className={CLASSE_LINK}
                >
                  {textoVendaDaOrigem(origem.documentoNumero)}
                </a>{" "}
                {TEXTO_NO_FINANCEIRO}
              </>
            ) : null}
          </>
        ) : null}
      </p>
    </section>
  );
}
