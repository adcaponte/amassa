import Link from "next/link";

import { CONTEUDO_SITE } from "@/conteudo/site";
import { BotaoWhatsapp } from "@/components/site/botao-whatsapp";
import { hrefDoPortfolioPublico } from "@/lib/portfolio/publico/rotas";

// O rodapé: a linha do ateliê, Instagram (link direto) e WhatsApp (pelo `BotaoWhatsapp`,
// mensagem "site" — a única mensagem que este plano exercita fora da abertura), e "quem somos"
// em tom menor. NENHUM link para a plataforma — nem discreto, nem em `title`, nem em comentário
// renderizado: acesso a ela é só por endereço (decisão do dono).
//
// Quick 261213-2vu (13/12/2026): `comLinkDoPortfolio` põe "Portfólio" ao lado de "Privacidade". Só o site
// completo (hoje em `/previa`) e o próprio portfólio ligam; a página de Privacidade — que a raiz em
// construção linka — não, para o portfólio da prévia não ficar a dois cliques da raiz.
export function Rodape({ comLinkDoPortfolio = false }: { comLinkDoPortfolio?: boolean } = {}) {
  // D-32 / UI-D17 (06/10/2026): a frase confirmada sempre; o texto do dono, depois dela, só quando
  // vier — slot vazio não renderiza, nenhum colchete vai ao ar.
  const textoDoDono = CONTEUDO_SITE.rodape.quemSomosTexto.trim();

  return (
    <footer
      data-testid="site-rodape"
      className="border-t border-site-borda px-4 py-8 text-center text-[13px] text-site-tinta-fraca"
    >
      <p>
        {CONTEUDO_SITE.rodape.linha} ·{" "}
        <a
          href={CONTEUDO_SITE.contato.instagramUrl}
          target="_blank"
          rel="noopener"
          className="text-site-tinta-fraca underline"
        >
          Instagram
        </a>{" "}
        · <BotaoWhatsapp mensagem="site" rotulo="WhatsApp" className="text-site-tinta-fraca underline" />
      </p>
      <p className="mt-1 opacity-70">
        {CONTEUDO_SITE.rodape.quemSomos}
        {textoDoDono.length > 0 ? ` ${textoDoDono}` : null}
      </p>
      {/* 04/10/2026: a política que o Google exige para publicar o app de backup (`app/privacidade`). */}
      <p className="mt-1">
        <Link href="/privacidade" className="text-site-tinta-fraca underline">
          Privacidade
        </Link>
        {comLinkDoPortfolio ? (
          <>
            {" · "}
            <Link
              data-testid="site-rodape-portfolio"
              href={hrefDoPortfolioPublico()}
              className="text-site-tinta-fraca underline"
            >
              {CONTEUDO_SITE.portfolio.rotuloDoLink}
            </Link>
          </>
        ) : null}
      </p>
    </footer>
  );
}
