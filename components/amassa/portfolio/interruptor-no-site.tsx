"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";

import { definirAlbumNoSite } from "@/lib/portfolio/acoes";
import {
  EXPLICACAO_DESLIGADO,
  EXPLICACAO_LIGADO,
  EXPLICACAO_LIGADO_VAZIO,
  ROTULO_MOSTRAR_NO_SITE,
  ROTULO_VER_NO_SITE,
  TOAST_DESLIGADO,
  TOAST_LIGADO,
} from "@/lib/portfolio/textos";
import { Switch } from "@/components/ui/switch";

// "Mostrar no site" de um álbum (quick 261213-2vu, D-04). Todo álbum nasce desligado. Junto do interruptor
// só a explicação do ESTADO — nenhum texto de aviso (o Theo retirou em 13/12/2026). Ligado e com foto, o
// link "Ver no site" abre a página pública do álbum em outra aba.
export function InterruptorNoSite({
  albumId,
  noSite,
  temFoto,
  hrefPublico,
}: {
  albumId: string;
  noSite: boolean;
  temFoto: boolean;
  hrefPublico: string;
}) {
  const router = useRouter();
  const idRotulo = useId();
  const idExplicacao = useId();
  const [ligado, setLigado] = useState(noSite);
  const [salvando, setSalvando] = useState(false);

  async function alternar(novo: boolean) {
    setSalvando(true);
    setLigado(novo);
    try {
      const resposta = await definirAlbumNoSite({ albumId, noSite: novo });
      if (!resposta.ok) {
        setLigado(!novo);
        toast.error(resposta.erro);
        return;
      }
      toast.success(novo ? TOAST_LIGADO : TOAST_DESLIGADO);
      router.refresh();
    } catch {
      setLigado(!novo);
      toast.error("Não deu para salvar. Confira a conexão e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  const explicacao = !ligado ? EXPLICACAO_DESLIGADO : temFoto ? EXPLICACAO_LIGADO : EXPLICACAO_LIGADO_VAZIO;

  return (
    <section
      data-testid="portfolio-no-site"
      className="bg-superficie border-borda flex flex-col gap-2 rounded-lg border p-4"
    >
      <div className="flex min-h-[44px] items-center justify-between gap-4">
        {/* O rótulo ocupa a linha de 44 px e também liga/desliga (label de um botão): alvo de toque confortável. */}
        <label
          id={idRotulo}
          htmlFor={`${idRotulo}-switch`}
          className="text-corpo text-tinta flex min-h-[44px] flex-1 cursor-pointer items-center font-semibold"
        >
          {ROTULO_MOSTRAR_NO_SITE}
        </label>
        <Switch
          id={`${idRotulo}-switch`}
          data-testid="portfolio-interruptor-no-site"
          aria-labelledby={idRotulo}
          aria-describedby={idExplicacao}
          checked={ligado}
          disabled={salvando}
          onCheckedChange={(valor) => void alternar(valor)}
        />
      </div>
      <p id={idExplicacao} data-testid="portfolio-no-site-explicacao" className="text-apoio text-tinta-fraca">
        {explicacao}
      </p>
      {ligado && temFoto ? (
        <a
          href={hrefPublico}
          target="_blank"
          rel="noopener"
          data-testid="portfolio-ver-no-site"
          className="text-acento inline-flex min-h-[44px] items-center gap-1 font-semibold underline underline-offset-2"
        >
          {ROTULO_VER_NO_SITE}
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
      ) : null}
    </section>
  );
}
