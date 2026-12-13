"use client";

import { useId, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { reduzirFotoNoNavegador } from "@/lib/fotos/reduzir-no-navegador";
import { enviarFotoDoPortfolio } from "@/lib/portfolio/acoes";
import { DATA_MINIMA } from "@/lib/portfolio/esquemas";
import {
  DICA_DATA_DAS_FOTOS,
  FRASE_ENVIO_CAIU,
  ROTULO_DATA_DAS_FOTOS,
  ROTULO_ESCOLHER_DA_GALERIA,
  ROTULO_TIRAR_FOTO,
  textoEnviando,
  toastFotosEnviadas,
} from "@/lib/portfolio/textos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Enviar fotos para um álbum (quick 261213-2vu, D-06), no molde de `fotos-da-linha.tsx` das combinações:
// "Tirar foto" (câmera direto, `capture`) e "Escolher da galeria" (várias de uma vez). Cada arquivo vai numa
// chamada da ação, em sequência; o servidor reduz a 1600 px e tira o metadado (o GPS nunca vai ao site).
// "Data das fotos" é hoje no ateliê, editável para fotos antigas — vale para as fotos enviadas daqui.
export function EnviarFotosDoAlbum({ albumId, hoje }: { albumId: string; hoje: string }) {
  const router = useRouter();
  const idData = useId();
  const idDica = useId();
  const [dataDasFotos, setDataDasFotos] = useState(hoje);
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
      formData.set("albumId", albumId);
      formData.set("dataDaFoto", dataDasFotos);
      // Reduzida aqui (até 2400 px): foto de câmera grande passava do teto do servidor e nem chegava (13/12/2026).
      formData.set("arquivo", await reduzirFotoNoNavegador(arquivo));
      try {
        const resposta = await enviarFotoDoPortfolio(formData);
        if (resposta.ok) salvas += 1;
        else primeiroErro ??= resposta.erro;
      } catch (erro) {
        // O envio caiu antes da ação responder: rede, ou um arquivo que o servidor recusou na porta. Não dá para
        // saber qual daqui — a frase não culpa a conexão (13/12/2026: o Theo viu "confira a conexão" com ela boa).
        console.error("Envio de foto do portfólio falhou:", erro);
        primeiroErro ??= FRASE_ENVIO_CAIU;
      }
    }
    setEnvio(null);
    if (salvas > 0) {
      toast.success(toastFotosEnviadas(salvas));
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
    <section
      data-testid="portfolio-enviar-fotos"
      className="bg-superficie border-borda flex flex-col gap-4 rounded-lg border p-4"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={idData} className="text-corpo text-tinta font-semibold">
          {ROTULO_DATA_DAS_FOTOS}
        </label>
        <Input
          id={idData}
          type="date"
          data-testid="portfolio-data-das-fotos"
          value={dataDasFotos}
          min={DATA_MINIMA}
          max={hoje}
          disabled={enviando}
          aria-describedby={idDica}
          onChange={(evento) => setDataDasFotos(evento.target.value)}
          className="min-h-[44px] max-w-xs text-base md:text-base"
        />
        <p id={idDica} className="text-apoio text-tinta-fraca">
          {DICA_DATA_DAS_FOTOS}
        </p>
      </div>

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
              data-testid="portfolio-enviar-camera"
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
              data-testid="portfolio-enviar-galeria"
              onChange={aoEscolher}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </span>
        </div>
      )}
      {erro ? (
        <p role="alert" data-testid="portfolio-enviar-erro" className="text-apoio text-erro">
          {erro}
        </p>
      ) : null}
    </section>
  );
}
