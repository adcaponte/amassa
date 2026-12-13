"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { editarAlbum } from "@/lib/portfolio/acoes";
import type { EventoParaAlbum } from "@/lib/portfolio/consultas";
import { DATA_MINIMA, TITULO_MAXIMO } from "@/lib/portfolio/esquemas";
import { tituloSugeridoDoEvento, type TipoDeAlbum } from "@/lib/portfolio/regras";
import {
  DESCRICAO_FOLHA_EDITAR_ALBUM,
  ROTULO_CANCELAR,
  ROTULO_DATA_DO_ALBUM,
  ROTULO_EDITAR_ALBUM,
  ROTULO_SALVANDO,
  ROTULO_SALVAR,
  ROTULO_TITULO_DO_ALBUM,
  TITULO_FOLHA_EDITAR_ALBUM,
  TOAST_ALBUM_SALVO,
} from "@/lib/portfolio/textos";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

import { EscolhaDoEvento } from "./escolha-do-evento";

// "Editar álbum" (quick 261213-2vu): o título (oficina e aula) e, na oficina, a data e o evento da Agenda —
// trocar o evento propõe o título e a data dele. Pinturas e Peças não têm este botão (nome fixo).
export function EditarAlbum({
  albumId,
  tipo,
  titulo: tituloAtual,
  data: dataAtual,
  eventoId: eventoAtual,
  eventos,
}: {
  albumId: string;
  tipo: TipoDeAlbum;
  titulo: string;
  data: string | null;
  eventoId: string | null;
  eventos: EventoParaAlbum[];
}) {
  const router = useRouter();
  const idTitulo = useId();
  const idData = useId();
  const [aberta, setAberta] = useState(false);
  const [titulo, setTitulo] = useState(tituloAtual);
  const [data, setData] = useState(dataAtual ?? "");
  const [eventoId, setEventoId] = useState<string | null>(eventoAtual);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const ehOficina = tipo === "oficina";

  function abrir() {
    setTitulo(tituloAtual);
    setData(dataAtual ?? "");
    setEventoId(eventoAtual);
    setErro(null);
    setAberta(true);
  }

  function escolherEvento(id: string | null) {
    setEventoId(id);
    const evento = eventos.find((item) => item.id === id);
    if (evento) {
      setTitulo(tituloSugeridoDoEvento(evento));
      setData(evento.data);
    }
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const resposta = await editarAlbum(
        ehOficina ? { albumId, titulo, data, eventoId } : { albumId, titulo },
      );
      if (!resposta.ok) {
        setErro(resposta.erro);
        return;
      }
      setAberta(false);
      toast.success(TOAST_ALBUM_SALVO);
      router.refresh();
    } catch {
      setErro("Não deu para salvar. Confira a conexão e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        data-testid="portfolio-editar-album"
        onClick={abrir}
        className="min-h-[44px]"
      >
        <Pencil aria-hidden="true" className="size-5" />
        {ROTULO_EDITAR_ALBUM}
      </Button>
      <Dialog
        open={aberta}
        onOpenChange={(novoValor) => {
          if (!novoValor && !salvando) setAberta(false);
        }}
      >
        <Folha data-testid="folha-editar-album">
          <form onSubmit={salvar} className="flex min-h-0 flex-1 flex-col">
            <FolhaCabecalho
              titulo={TITULO_FOLHA_EDITAR_ALBUM}
              descricao={DESCRICAO_FOLHA_EDITAR_ALBUM}
              descricaoVisivel
              aoFechar={() => setAberta(false)}
              fecharDesabilitado={salvando}
            />
            <FolhaCorpo className="gap-6">
              {ehOficina ? (
                <EscolhaDoEvento
                  eventos={eventos}
                  eventoId={eventoId}
                  aoEscolher={escolherEvento}
                  desabilitado={salvando}
                />
              ) : null}
              <div className="flex flex-col gap-2">
                <label htmlFor={idTitulo} className="text-corpo text-tinta font-semibold">
                  {ROTULO_TITULO_DO_ALBUM}
                </label>
                <Input
                  id={idTitulo}
                  value={titulo}
                  maxLength={TITULO_MAXIMO}
                  required
                  disabled={salvando}
                  onChange={(evento) => setTitulo(evento.target.value)}
                  className="min-h-[44px] text-base md:text-base"
                />
              </div>
              {ehOficina ? (
                <div className="flex flex-col gap-2">
                  <label htmlFor={idData} className="text-corpo text-tinta font-semibold">
                    {ROTULO_DATA_DO_ALBUM}
                  </label>
                  <Input
                    id={idData}
                    type="date"
                    value={data}
                    min={DATA_MINIMA}
                    disabled={salvando}
                    onChange={(evento) => setData(evento.target.value)}
                    className="min-h-[44px] max-w-xs text-base md:text-base"
                  />
                </div>
              ) : null}
            </FolhaCorpo>
            <FolhaRodape erro={erro} dataTestIdErro="folha-editar-album-erro">
              <Button type="submit" disabled={salvando} className="min-h-[44px]">
                {salvando ? ROTULO_SALVANDO : ROTULO_SALVAR}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={salvando}
                onClick={() => setAberta(false)}
                className="min-h-[44px]"
              >
                {ROTULO_CANCELAR}
              </Button>
            </FolhaRodape>
          </form>
        </Folha>
      </Dialog>
    </>
  );
}
