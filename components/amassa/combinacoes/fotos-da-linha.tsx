"use client";

import { useId, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { anexarFotoDaLinha } from "@/lib/combinacoes/acoes";
import type { FotoDaLinha } from "@/lib/combinacoes/consultas";
import {
  DICA_OBSERVACAO_FOTO,
  PLACEHOLDER_OBSERVACAO_FOTO,
  ROTULO_ABRIR_FICHA,
  ROTULO_ESCOLHER_DA_GALERIA,
  ROTULO_FECHAR,
  ROTULO_OBSERVACAO_FOTO,
  ROTULO_TIRAR_FOTO,
  TEXTO_LINHA_SEM_FOTOS,
  ariaFotosDaLinha,
  textoDeOutraCombinacao,
  textoEnviando,
  tituloFolhaFotos,
  toastFotosEnviadas,
} from "@/lib/combinacoes/textos";
import { hrefDaCombinacao, urlDaFotoDeCombinacao } from "@/lib/combinacoes/urls";
import { formatarInstanteCurto } from "@/lib/financeiro/formato";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

import { ConfirmarRemoverFoto } from "./confirmar-remover-foto";

export type FotosDaLinhaProps = {
  ordemId: string;
  linhaId: string;
  // O código do par ATUAL da linha ("MAB07") e o texto da linha ("Prato raso · 8× MA · B07 Verde lago").
  codigo: string;
  descricao: string;
  fotos: FotoDaLinha[];
  // A ficha do par atual, se já existe (o link "Abrir a ficha").
  fichaId: string | null;
};

// O "Fotos" de uma linha do plano no card Peças (quick 261211-1tx): câmera + número; abre a folha com as
// fotos da linha, a observação opcional e os dois jeitos de mandar foto — "Tirar foto" (câmera direto,
// `capture`) e "Escolher da galeria" (várias de uma vez). Cada arquivo vai numa chamada da ação, em
// sequência; a primeira foto do par cria a ficha da combinação no servidor. Remover pede confirmação.
export function FotosDaLinha({ ordemId, linhaId, codigo, descricao, fotos, fichaId }: FotosDaLinhaProps) {
  const router = useRouter();
  const idObservacao = useId();
  const idDica = useId();
  const [aberta, setAberta] = useState(false);
  const [observacao, setObservacao] = useState("");
  const [envio, setEnvio] = useState<{ atual: number; total: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const enviando = envio !== null;

  async function enviar(arquivos: File[]) {
    setErro(null);
    let salvas = 0;
    let primeiroErro: string | null = null;
    for (const [indice, arquivo] of arquivos.entries()) {
      setEnvio({ atual: indice + 1, total: arquivos.length });
      const formData = new FormData();
      formData.set("ordemId", ordemId);
      formData.set("linhaId", linhaId);
      formData.set("observacao", observacao);
      formData.set("arquivo", arquivo);
      try {
        const resposta = await anexarFotoDaLinha(formData);
        if (resposta.ok) salvas += 1;
        else primeiroErro ??= resposta.erro;
      } catch {
        // Rede caiu ou o corpo passou do limite antes da ação rodar.
        primeiroErro ??= "Não deu para enviar essa foto. Confira a conexão e tente de novo.";
      }
    }
    setEnvio(null);
    if (salvas > 0) {
      toast.success(toastFotosEnviadas(salvas));
      setObservacao("");
      router.refresh();
    }
    if (primeiroErro) setErro(primeiroErro);
  }

  function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(evento.target.files ?? []);
    // Limpa sempre: permite escolher o mesmo arquivo de novo.
    evento.target.value = "";
    if (arquivos.length > 0) void enviar(arquivos);
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        data-testid="linha-fotos"
        data-linha-id={linhaId}
        aria-label={ariaFotosDaLinha(codigo, fotos.length)}
        onClick={() => setAberta(true)}
        className="text-acento min-h-[44px] min-w-[44px] shrink-0 gap-1 px-2"
      >
        <Camera aria-hidden="true" className="size-5" />
        <span data-testid="linha-fotos-contagem" className="text-apoio font-semibold tabular-nums">
          {fotos.length}
        </span>
      </Button>

      <Dialog
        open={aberta}
        onOpenChange={(novoValor) => {
          if (!novoValor && !enviando) setAberta(false);
        }}
      >
        <Folha
          data-testid="folha-fotos-da-linha"
          onOpenAutoFocus={(evento) => {
            // No celular nada recebe foco ao abrir — o teclado cobriria a folha.
            evento.preventDefault();
          }}
        >
          <FolhaCabecalho
            titulo={tituloFolhaFotos(codigo)}
            descricao={descricao}
            descricaoVisivel
            aoFechar={() => setAberta(false)}
            fecharDesabilitado={enviando}
            dataTestIdFechar="folha-fotos-fechar"
          />
          <FolhaCorpo className="gap-6">
            {fotos.length === 0 ? (
              <p className="text-apoio text-tinta-fraca">{TEXTO_LINHA_SEM_FOTOS}</p>
            ) : (
              <ul data-testid="folha-fotos-grade" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {fotos.map((foto) => (
                  <li key={foto.id} data-testid="folha-fotos-foto" className="flex flex-col gap-1">
                    <a
                      href={urlDaFotoDeCombinacao(foto.id)}
                      target="_blank"
                      rel="noopener"
                      className="focus-visible:ring-ring block rounded-md focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {/* `<img>` puro: a rota autenticada já serve a foto tratada (até 1600 px). */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={urlDaFotoDeCombinacao(foto.id)}
                        alt={foto.observacao ?? `Foto de ${foto.codigo} de ${formatarInstanteCurto(foto.criadoEm)}`}
                        loading="lazy"
                        className="border-borda bg-superficie-2 aspect-square w-full overflow-hidden rounded-md border object-cover"
                      />
                    </a>
                    <div className="flex items-start justify-between gap-1">
                      <p className="text-apoio text-tinta-fraca min-w-0 [overflow-wrap:anywhere]">
                        {formatarInstanteCurto(foto.criadoEm)}
                        {foto.codigo !== codigo ? ` · ${textoDeOutraCombinacao(foto.codigo)}` : null}
                        {foto.observacao ? (
                          <>
                            <br />
                            <span className="text-tinta">{foto.observacao}</span>
                          </>
                        ) : null}
                      </p>
                      <ConfirmarRemoverFoto fotoId={foto.id} />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {fichaId ? (
              <Link
                href={hrefDaCombinacao(fichaId)}
                data-testid="folha-fotos-abrir-ficha"
                className="text-acento inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2"
              >
                {ROTULO_ABRIR_FICHA}
              </Link>
            ) : null}

            <div className="flex flex-col gap-2">
              <label htmlFor={idObservacao} className="text-corpo text-tinta font-semibold">
                {ROTULO_OBSERVACAO_FOTO}
              </label>
              <Textarea
                id={idObservacao}
                aria-describedby={idDica}
                data-testid="folha-fotos-observacao"
                value={observacao}
                maxLength={500}
                disabled={enviando}
                placeholder={PLACEHOLDER_OBSERVACAO_FOTO}
                onChange={(evento) => setObservacao(evento.target.value)}
                className="min-h-[88px] text-base md:text-base"
              />
              <p id={idDica} className="text-apoio text-tinta-fraca">
                {DICA_OBSERVACAO_FOTO}
              </p>
            </div>
          </FolhaCorpo>
          <FolhaRodape erro={erro} dataTestIdErro="folha-fotos-erro">
            {enviando ? (
              <p role="status" className="text-corpo text-tinta flex min-h-[44px] items-center gap-2">
                <Loader2 aria-hidden="true" className="size-5 animate-spin" />
                {textoEnviando(envio.atual, envio.total)}
              </p>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                {/* Botão visual com o `<input type="file">` transparente por cima (a técnica das fotos de
                    orçamento): o sistema do celular abre a câmera (com `capture`) ou a galeria. */}
                <span className="relative inline-flex min-h-[44px] flex-1 overflow-hidden rounded-md">
                  <Button type="button" className="pointer-events-none min-h-[44px] w-full">
                    <Camera aria-hidden="true" className="size-5" />
                    {ROTULO_TIRAR_FOTO}
                  </Button>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    aria-label={ROTULO_TIRAR_FOTO}
                    data-testid="folha-fotos-camera"
                    onChange={aoEscolher}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </span>
                <span className="relative inline-flex min-h-[44px] flex-1 overflow-hidden rounded-md">
                  <Button type="button" variant="outline" className="pointer-events-none min-h-[44px] w-full">
                    <ImagePlus aria-hidden="true" className="size-5" />
                    {ROTULO_ESCOLHER_DA_GALERIA}
                  </Button>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    aria-label={ROTULO_ESCOLHER_DA_GALERIA}
                    data-testid="folha-fotos-galeria"
                    onChange={aoEscolher}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </span>
              </div>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={enviando}
              onClick={() => setAberta(false)}
              className="min-h-[44px]"
            >
              {ROTULO_FECHAR}
            </Button>
          </FolhaRodape>
        </Folha>
      </Dialog>
    </>
  );
}
