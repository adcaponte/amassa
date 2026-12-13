import Link from "next/link";

import type { FotoPublica } from "@/lib/portfolio/publico/consultas";
import { dataCurta, urlDaFotoPublica } from "@/lib/portfolio/publico/rotas";

// Um cartão do portfólio no site (quick 261213-2vu, D-08): a capa (pela rota PÚBLICA do byte), o título e,
// opcional, a data. Usado nos quatro cartões de `/previa/portfolio` e nas listas de Oficinas e Aulas.
export function CartaoDeAlbum({
  href,
  titulo,
  data,
  capa,
  testId = "portfolio-publico-cartao",
}: {
  href: string;
  titulo: string;
  data?: string | null;
  capa: FotoPublica | null;
  testId?: string;
}) {
  return (
    <Link
      href={href}
      data-testid={testId}
      className="group flex flex-col gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-site-barro"
    >
      <span className="block aspect-[4/3] overflow-hidden rounded-xl border border-site-borda bg-site-areia">
        {capa ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={urlDaFotoPublica(capa.id)}
            alt=""
            width={capa.larguraPx ?? undefined}
            height={capa.alturaPx ?? undefined}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
          />
        ) : null}
      </span>
      <span className="font-titulo-site text-lg font-semibold text-site-tinta [overflow-wrap:anywhere]">{titulo}</span>
      {data ? <span className="text-sm text-site-tinta-media">{dataCurta(data)}</span> : null}
    </Link>
  );
}
