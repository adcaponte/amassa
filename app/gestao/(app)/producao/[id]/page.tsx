import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";

import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { fotosDaOrdem } from "@/lib/combinacoes/consultas";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { diasEntre, formatarDiaMes } from "@/lib/producao/calendario";
import { derivarPeca } from "@/lib/producao/conclusao";
import {
  dadosDaConclusao,
  listarOpcoesDoPlano,
  materialDaOrdem,
  obterOrdem,
} from "@/lib/producao/consultas";
import {
  etapasOrdenadas,
  leituraDaOrdem,
  levouDias,
  seloDaOrdem,
} from "@/lib/producao/leitura";
import { rotuloDoItem } from "@/lib/producao/plano";
import {
  DICA_ETAPA_INTEIRA,
  ROTULO_DO_MATERIAL,
  ROTULO_IMPRIMIR_FOLHA,
  ROTULO_VOLTAR_PRODUCAO,
  SELO_CONCLUIDA,
  TEXTO_PREVISAO_DE_CONCLUSAO,
  TITULO_ETAPAS,
  textoPrevisao,
  textoResultadoDaPeca,
  textoSubtituloDaOrdem,
} from "@/lib/producao/textos";
import { totalDeFeitas } from "@/lib/producao/transicoes";
import { rotaDeGestao } from "@/lib/rotas/gestao";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CabecalhoPagina } from "@/components/amassa/cabecalho-pagina";
import { AcoesDaOrdem } from "@/components/amassa/producao/acoes-da-ordem";
import { CarregadorDoSeletor } from "@/components/amassa/estoque/carregador-do-seletor";
import { ProvedorDoEstoque } from "@/components/amassa/estoque/provedor-estoque";
import { AvisoVendaCancelada } from "@/components/amassa/producao/aviso-venda-cancelada";
import { ROTULO_UNIDADE } from "@/lib/cadastros/catalogo";
import { quandoTexto } from "@/lib/estoque/historico";
import { textoDeMilesimos } from "@/lib/estoque/saldo";
import { BlocoMaterial } from "@/components/amassa/producao/bloco-material";
import { BlocoPecas } from "@/components/amassa/producao/bloco-pecas";
import { CaixaAguardando } from "@/components/amassa/producao/caixa-aguardando";
import { ChipDoSelo } from "@/components/amassa/producao/cartao-ordem";
import { ConfirmarCancelarOrdem } from "@/components/amassa/producao/confirmar-cancelar-ordem";
import { ResultadoDaOrdem } from "@/components/amassa/producao/resultado-da-ordem";
import { TrilhaEtapas } from "@/components/amassa/producao/trilha-etapas";

// `/gestao/producao/[id]` — a ordem (Fase 06.1). `exigirUsuario()` como PRIMEIRA instrução — regra
// do CLAUDE.md. `params` é `Promise` no Next.js 15. Ordem inexistente (ou id malformado — os dois
// respondem igual) → `notFound()`, o 404 do grupo protegido.
//
// Até aqui: o cabeçalho (nome com quebra livre, nunca truncado — `CabecalhoPagina`); o bloco
// "Etapas" com o sub-título (UI-D17), a caixa "Aguardando o sinal" (plano 03), a trilha com o −/+
// das etapas futuras e o parcial da atual (plano 05), as ações — "Desfazer a última" e "Terminei",
// numa fileira no fim do bloco (UI-D3, trocado pelo dono em 30/09/2026) — e a previsão de
// conclusão (plano 05); o bloco "Peças" (plano
// 04); "Cancelar ordem" num bloco próprio, o resultado da cancelada e o aviso de venda cancelada
// no Caixa (plano 06, D-07); o bloco "Material usado" com a baixa pela ordem (plano 10 — a lista do
// seletor "Qual material?" chega pelo MESMO carregador do Estoque, num `Suspense` que não segura a
// página). Plano 11: na etapa Entrega o "Terminei" vira "Entreguei" / "Guardar no estoque", que abre
// a folha de conclusão; a concluída mostra o resultado (caixa `sucesso`) e o selo "concluída".
export default async function PaginaOrdem({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario();
  const { id } = await params;

  const [ordem, material] = await Promise.all([obterOrdem(id), materialDaOrdem(id)]);
  if (!ordem || !material) {
    notFound();
  }

  // "Hoje" decidido no SERVIDOR (Brasília) — o cliente nunca decide o dia.
  const hoje = hojeEmBrasilia(new Date());
  const leitura = leituraDaOrdem(ordem, hoje);
  const selo = seloDaOrdem(leitura);
  const etapas = etapasOrdenadas(ordem);
  const levou = levouDias(ordem);
  const total = totalDeFeitas(ordem.pecas);
  const ativa = leitura.tipo === "em-andamento";
  const etapaParaTerminar =
    leitura.tipo === "em-andamento" && leitura.indice < etapas.length - 1 ? leitura.etapa : null;
  // O parcial da etapa atual — com o total, decide se o "Terminei" já pode (D-02, Fase 06.5).
  const passaramNaAtual = leitura.tipo === "em-andamento" ? etapas[leitura.indice].passaram : null;
  // A etapa atual é a última (Entrega): "Entreguei" / "Guardar no estoque" abre a conclusão (plano
  // 11). As peças com a ficha, o item e o custo pela ficha (e, com peça exclusiva, as categorias de
  // venda do passo D-12, plano 12) são lidos só então — e de novo, sob a trava, pela ação.
  const naUltimaEtapa = leitura.tipo === "em-andamento" && leitura.indice === etapas.length - 1;
  const dadosParaConcluir = naUltimaEtapa ? await dadosDaConclusao(ordem.id, hoje) : null;
  const feitas = etapas.filter((etapa) => etapa.feitaEm !== null);
  const ultimaFeita = feitas.at(-1);
  const folga = leitura.tipo === "em-andamento" ? textoPrevisao(leitura.folgaDias) : null;
  // Aguardando ou ativa: a ordem ainda se cancela (PRD-18). Concluída e cancelada não têm ações.
  const emAberto = ordem.status === "aguardando_sinal" || ordem.status === "ativa";
  // D-07: a venda desta ordem LIBERADA foi cancelada no Caixa — derivado na leitura, a ordem não
  // mudou. O aviso traz o "Cancelar ordem" dentro, e o bloco de baixo some.
  const avisoVisivel = ordem.status === "ativa" && ordem.vendaCancelada && ordem.vendaNumero !== null;
  const cancelarNoBloco = emAberto && !avisoVisivel;
  // Quick 261211-0zn: "Planejar" só com a ordem aguardando ou ativa — a lista de materiais do plano só
  // é lida então.
  const opcoesDoPlano = emAberto ? await listarOpcoesDoPlano() : [];
  // Quick 261211-1tx: as fotos já guardadas de cada linha do plano e a ficha de cada par argila + esmalte
  // (o "Fotos" de cada linha). Cancelada não mostra o botão, mas as fotos continuam nas fichas.
  const fotosDasLinhas = await fotosDaOrdem(
    ordem.id,
    ordem.pecas.flatMap((peca) =>
      peca.linhas.flatMap((linha) =>
        linha.argila && linha.esmalte ? [{ argilaId: linha.argila.id, esmalteId: linha.esmalte.id }] : [],
      ),
    ),
  );

  const blocoMaterial = (
    <BlocoMaterial
      ordemId={ordem.id}
      emAberto={emAberto}
      previsto={material.previsto}
      algumaPecaComFicha={material.algumaPecaComFicha}
      ultimoItem={material.ultimoItem}
      linhas={material.linhas.map((linha) => ({
        chave: linha.chave,
        material: linha.material,
        itemId: linha.itemId,
        // Genérica: "Argila"/"Esmalte"; de um item: "MA · Marfim" (o código e o nome, lidos ao vivo).
        rotulo:
          linha.itemId === null && linha.material !== null
            ? ROTULO_DO_MATERIAL[linha.material]
            : linha.item
              ? rotuloDoItem(linha.item)
              : "—",
        unidade: linha.item?.unidade ?? null,
        previstoMg: linha.previstoMg,
        baixadoMg: linha.baixadoMg,
        baixadoMilesimos: linha.baixadoMilesimos,
        foraDaConta: linha.foraDaConta,
        situacao: linha.situacao,
      }))}
      baixas={material.baixas.map((baixa) => ({
        id: baixa.id,
        rotulo: rotuloDoItem(baixa),
        quantidade: `${textoDeMilesimos(Math.abs(baixa.quantidadeMilesimos))} ${ROTULO_UNIDADE[baixa.unidade]}`,
        quando: quandoTexto(baixa.criadoEm, new Date()),
        quem: baixa.registradoPorNome,
      }))}
    />
  );

  return (
    <>
      <CabecalhoPagina
        titulo={ordem.nome}
        voltar={{ href: rotaDeGestao("/producao"), rotulo: ROTULO_VOLTAR_PRODUCAO }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {ordem.status === "concluida" ? (
            <span
              data-testid="producao-selo"
              data-selo="concluida"
              className="text-apoio bg-sucesso-fundo text-sucesso inline-flex rounded-full px-2 py-1 font-semibold whitespace-nowrap"
            >
              {SELO_CONCLUIDA}
            </span>
          ) : (
            <ChipDoSelo selo={selo} />
          )}
          {/* A folha A4 de bancada (plano 13, PRD-19) — sem preço nem custo. */}
          <Button
            asChild
            variant="outline"
            className="text-corpo h-auto min-h-[44px] px-4 font-semibold"
          >
            <Link
              href={rotaDeGestao(`/producao/${ordem.id}/imprimir`)}
              data-testid="ordem-imprimir-folha"
            >
              <Printer aria-hidden="true" className="size-4" />
              {ROTULO_IMPRIMIR_FOLHA}
            </Link>
          </Button>
        </div>
      </CabecalhoPagina>

      <div className="grid grid-cols-1 items-start gap-6 px-6 py-6 md:px-8 lg:grid-cols-[1.15fr_1fr]">
        <section
          aria-labelledby="ordem-etapas-titulo"
          className="bg-superficie border-borda flex flex-col gap-4 rounded-lg border p-4"
        >
          <div className="flex flex-col gap-1">
            <h2 id="ordem-etapas-titulo" className="text-titulo text-tinta">
              {TITULO_ETAPAS}
            </h2>
            <p data-testid="ordem-subtitulo" className="text-apoio text-tinta-fraca">
              {textoSubtituloDaOrdem({
                clienteNome: ordem.clienteNome,
                ehDaCasa: ordem.tipo === "casa",
                numero: ordem.numero,
                caminho: ordem.caminho,
                inicioDiaMes: ordem.inicio ? formatarDiaMes(ordem.inicio) : null,
                entregaDiaMes: ordem.entregaPrometida
                  ? formatarDiaMes(ordem.entregaPrometida)
                  : null,
              })}
            </p>
          </div>

          {ordem.vendaCancelada &&
          ordem.vendaNumero !== null &&
          (ordem.status === "ativa" || ordem.status === "cancelada") ? (
            // Montado também depois de cancelada (caixa escondida), no mesmo lugar: a recusa de um
            // segundo "Cancelar ordem" continua visível no diálogo (ver `AvisoVendaCancelada`).
            <AvisoVendaCancelada
              ordemId={ordem.id}
              nome={ordem.nome}
              vendaNumero={ordem.vendaNumero}
              baixasFeitas={ordem.baixasFeitas}
              visivel={avisoVisivel}
            />
          ) : null}

          {ordem.status === "aguardando_sinal" ||
          ordem.status === "ativa" ||
          ordem.status === "cancelada" ? (
            // Montada nos três estados, no mesmo lugar: a recusa de um segundo "Liberar" continua
            // visível depois que a tela recarrega a ordem já liberada — ou já cancelada, junto com a
            // venda no Caixa (D-07) — (ver `CaixaAguardando`).
            <CaixaAguardando
              ordemId={ordem.id}
              aguardando={ordem.status === "aguardando_sinal"}
              sinal={
                ordem.status === "aguardando_sinal" && ordem.sinal
                  ? {
                      avista: ordem.sinal.plano === "avista",
                      parcelaId: ordem.sinal.parcelaId,
                      recebidoEmDiaMes: ordem.sinal.recebidoEm
                        ? formatarDiaMes(ordem.sinal.recebidoEm)
                        : null,
                    }
                  : null
              }
            />
          ) : null}

          <TrilhaEtapas
            ordemId={ordem.id}
            tipo={ordem.tipo}
            status={ordem.status}
            etapas={etapas}
            leitura={leitura}
            levou={levou}
            totalDeFeitas={total}
          />

          {/* Montadas em TODO estado, no mesmo lugar (revisão 06.1, WR-104 — o molde de
              `CaixaAguardando`): fora da ordem ativa não há fileira nem botão, mas a frase de uma
              recusa ("já tinha sido marcada", a ordem concluída ou cancelada noutro celular)
              continua na tela depois da recarga que tira a ordem do andamento. */}
          <AcoesDaOrdem
            ordemId={ordem.id}
            ativa={ativa}
            tipo={ordem.tipo}
            etapaParaTerminar={etapaParaTerminar}
            totalDeFeitas={total}
            passaramNaAtual={passaramNaAtual}
            conclusao={
              dadosParaConcluir ? { ...dadosParaConcluir, vendaNumero: ordem.vendaNumero } : null
            }
            ultimaFeita={
              ultimaFeita?.feitaEm
                ? { etapa: ultimaFeita.etapa, feitaEmDiaMes: formatarDiaMes(ultimaFeita.feitaEm) }
                : null
            }
          />

          {leitura.tipo === "em-andamento" ? (
            <div className="flex flex-col gap-1">
              <p data-testid="ordem-previsao" className="text-apoio text-tinta-media">
                {TEXTO_PREVISAO_DE_CONCLUSAO}{" "}
                <span className="font-semibold">{formatarDiaMes(leitura.previsaoDeConclusao)}</span>
                {folga ? (
                  <>
                    {" · "}
                    <span
                      data-testid="ordem-previsao-folga"
                      className={cn("font-semibold", folga.tipo === "atraso" && "text-erro")}
                    >
                      {folga.texto}
                    </span>
                  </>
                ) : null}
              </p>
              <p className="text-apoio text-tinta-fraca">{DICA_ETAPA_INTEIRA}</p>
            </div>
          ) : null}

          {ordem.status === "concluida" && ordem.concluidaEm ? (
            // No lugar das ações e da previsão: o resultado da concluída (caixa `sucesso`). As
            // contas saem do MESMO módulo puro, sobre o que a conclusão gravou.
            <ResultadoDaOrdem
              resultado={{
                tipo: "concluida",
                linhas: ordem.pecas.map((peca) => {
                  const perdidas = peca.perdidas ?? 0;
                  const derivada = derivarPeca({
                    tipo: ordem.tipo,
                    pedido: peca.quantidade,
                    aMais: peca.aMais,
                    perdidas,
                  });
                  return textoResultadoDaPeca({
                    descricao: peca.descricao,
                    tipo: ordem.tipo,
                    entregues: derivada.ok ? derivada.entregues : 0,
                    paraEstoque: peca.paraEstoque ?? 0,
                    semDestino: peca.semDestino ?? 0,
                    perdidas,
                    feitas: peca.quantidade + peca.aMais,
                  });
                }),
                diasDoInicioAoFim: ordem.inicio ? diasEntre(ordem.inicio, ordem.concluidaEm) : 0,
                entregaParcial: ordem.entregaParcial,
              }}
            />
          ) : null}

          {ordem.status === "cancelada" && ordem.canceladaEm ? (
            // No lugar das ações e da previsão: a caixa neutra da cancelada (nada fica editável).
            <ResultadoDaOrdem
              resultado={{
                tipo: "cancelada",
                canceladaEmDiaMes: formatarDiaMes(hojeEmBrasilia(ordem.canceladaEm)),
                canceladaPorNome: ordem.canceladaPorNome,
                pelaVendaNumero: ordem.canceladaPelaVenda ? ordem.vendaNumero : null,
              }}
            />
          ) : null}
        </section>

        <div className="flex flex-col gap-6">
          <BlocoPecas
            ordemId={ordem.id}
            podePlanejar={emAberto}
            opcoesDoPlano={opcoesDoPlano}
            podeDefinirAMais={
              ordem.tipo === "encomenda" &&
              (ordem.status === "aguardando_sinal" || ordem.status === "ativa")
            }
            pecas={ordem.pecas}
            fotos={ordem.fotos}
            origem={ordem.origem}
            statusDaOrdem={ordem.status}
            fotosDasLinhas={fotosDasLinhas}
          />

          {emAberto ? (
            // O seletor "Qual material?" da folha de baixa lê a lista do Estoque pelo provedor da
            // Fase 06, entregue pelo mesmo carregador da aba Saldos (fallback nulo: o bloco aparece
            // já, e o seletor mostra o esqueleto até a lista chegar).
            <ProvedorDoEstoque>
              <Suspense fallback={null}>
                <CarregadorDoSeletor />
              </Suspense>
              {blocoMaterial}
            </ProvedorDoEstoque>
          ) : (
            blocoMaterial
          )}

          {emAberto || ordem.status === "cancelada" ? (
            // O bloco com "Cancelar ordem" (aguardando ou ativa), só o botão, à esquerda — escondido
            // enquanto o aviso de venda cancelada mostra o dele (nunca dois botões iguais). Montado
            // também na cancelada, escondido: a recusa de um segundo "Cancelar" (outro celular)
            // continua visível no diálogo depois que a tela recarrega a ordem já cancelada.
            <div
              data-testid="ordem-bloco-cancelar"
              className={cn(
                "bg-superficie border-borda flex rounded-lg border p-4",
                !cancelarNoBloco && "hidden",
              )}
            >
              <ConfirmarCancelarOrdem
                ordemId={ordem.id}
                nome={ordem.nome}
                baixasFeitas={ordem.baixasFeitas}
                vendaNumero={ordem.vendaNumero}
                vendaCancelada={ordem.vendaCancelada}
                podeCancelar={cancelarNoBloco}
              />
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
