"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { criarAlbumDeOficina } from "@/lib/portfolio/acoes";
import type { EventoParaAlbum } from "@/lib/portfolio/consultas";
import { TITULO_MAXIMO } from "@/lib/portfolio/esquemas";
import { dataCurta, tituloSugeridoDoEvento } from "@/lib/portfolio/regras";
import {
  DESCRICAO_FOLHA_NOVO_ALBUM,
  PLACEHOLDER_TITULO_DO_ALBUM,
  ROTULO_CANCELAR,
  ROTULO_CRIANDO,
  ROTULO_CRIAR_ALBUM,
  ROTULO_DATA_DO_ALBUM,
  ROTULO_NOVO_ALBUM_DE_OFICINA,
  ROTULO_TITULO_DO_ALBUM,
  TITULO_FOLHA_NOVO_ALBUM,
} from "@/lib/portfolio/textos";
import { hrefDoAlbum } from "@/lib/portfolio/urls";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

import { EscolhaDoEvento } from "./escolha-do-evento";

// "Novo álbum de oficina" (quick 261213-2vu, D-03): a folha com Título, Data (opcional) e, opcional, a
// lista das oficinas da Agenda sem álbum — escolher uma preenche título e data (`tituloSugeridoDoEvento`),
// que o Theo ainda pode mudar. "Criar álbum" grava e abre o álbum. O álbum nasce fora do site (D-04).
export function NovoAlbumDeOficina({ eventos }: { eventos: EventoParaAlbum[] }) {
  const router = useRouter();
  const idTitulo = useId();
  const idData = useId();
  const [aberta, setAberta] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [data, setData] = useState("");
  const [eventoId, setEventoId] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function limpar() {
    setTitulo("");
    setData("");
    setEventoId(null);
    setErro(null);
  }

  function escolherEvento(id: string | null) {
    setEventoId(id);
    const evento = eventos.find((item) => item.id === id);
    if (evento) {
      setTitulo(tituloSugeridoDoEvento(evento));
      setData(evento.data);
    }
  }

  async function criar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const resposta = await criarAlbumDeOficina({ titulo, data, eventoId });
      if (!resposta.ok) {
        setErro(resposta.erro);
        return;
      }
      setAberta(false);
      limpar();
      router.push(hrefDoAlbum(resposta.dados.id));
    } catch {
      setErro("Não deu para criar o álbum. Confira a conexão e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        data-testid="portfolio-novo-album-oficina"
        onClick={() => setAberta(true)}
        className="min-h-[44px]"
      >
        <Plus aria-hidden="true" className="size-5" />
        {ROTULO_NOVO_ALBUM_DE_OFICINA}
      </Button>

      <Dialog
        open={aberta}
        onOpenChange={(novoValor) => {
          if (!novoValor && !salvando) {
            setAberta(false);
            limpar();
          }
        }}
      >
        <Folha data-testid="folha-novo-album-oficina">
          <form onSubmit={criar} className="flex min-h-0 flex-1 flex-col">
            <FolhaCabecalho
              titulo={TITULO_FOLHA_NOVO_ALBUM}
              descricao={DESCRICAO_FOLHA_NOVO_ALBUM}
              descricaoVisivel
              aoFechar={() => {
                setAberta(false);
                limpar();
              }}
              fecharDesabilitado={salvando}
            />
            <FolhaCorpo className="gap-6">
              <EscolhaDoEvento eventos={eventos} eventoId={eventoId} aoEscolher={escolherEvento} desabilitado={salvando} />

              <div className="flex flex-col gap-2">
                <label htmlFor={idTitulo} className="text-corpo text-tinta font-semibold">
                  {ROTULO_TITULO_DO_ALBUM}
                </label>
                <Input
                  id={idTitulo}
                  name="titulo"
                  data-testid="portfolio-titulo-do-album"
                  value={titulo}
                  maxLength={TITULO_MAXIMO}
                  required
                  disabled={salvando}
                  placeholder={PLACEHOLDER_TITULO_DO_ALBUM}
                  onChange={(evento) => setTitulo(evento.target.value)}
                  className="min-h-[44px] text-base md:text-base"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor={idData} className="text-corpo text-tinta font-semibold">
                  {ROTULO_DATA_DO_ALBUM}
                </label>
                <Input
                  id={idData}
                  type="date"
                  name="data"
                  data-testid="portfolio-data-do-album"
                  value={data}
                  min="2020-01-01"
                  disabled={salvando}
                  onChange={(evento) => setData(evento.target.value)}
                  className="min-h-[44px] max-w-xs text-base md:text-base"
                />
                {data ? <p className="text-apoio text-tinta-fraca">{dataCurta(data)}</p> : null}
              </div>
            </FolhaCorpo>
            <FolhaRodape erro={erro} dataTestIdErro="folha-novo-album-erro">
              <Button
                type="submit"
                data-testid="portfolio-criar-album"
                disabled={salvando}
                className="min-h-[44px]"
              >
                {salvando ? ROTULO_CRIANDO : ROTULO_CRIAR_ALBUM}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={salvando}
                onClick={() => {
                  setAberta(false);
                  limpar();
                }}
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
