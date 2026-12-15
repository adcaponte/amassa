import type { MetadataRoute } from "next";

// Fase 04.6 (D-04/GES-05): a raiz é liberada de propósito — o critério do dono é aparecer no
// Google pelo nome do ateliê (`MARCA.nome`) e Pirenópolis (SIT-08; o nome mudou em 30/10/2026) —, e `/gestao` é bloqueado. Função estática
// sem nenhum `await` de I/O: não lê sessão nem banco, então responde igual sob carga e continua
// no ar com o Postgres derrubado (D-15), a mesma garantia da raiz.
//
// Duas camadas, de propósito: este arquivo é o PEDIDO educado ao buscador (`robots.txt`); quem
// dá a ORDEM de verdade é `metadata.robots` (`index: false`) em `app/gestao/layout.tsx` — um
// buscador mal comportado pode ignorar `robots.txt`, mas não ignora uma marcação `noindex` na
// própria página.
//
// Quick 261123-w5l (23/11/2026): `/previa` entrou ao lado de `/gestao`. É o site completo GUARDADO
// enquanto a raiz mostra a tela em construção — bloqueado aqui e com `noindex` na própria página
// (`app/previa/page.tsx`), as duas camadas de sempre. Sai daqui quando o site completo voltar para a raiz.
//
// Quick 261215-0og (15/12/2026): `/indicacoes` é pública e INDEXÁVEL de propósito (briefing §1, §2) — o `allow: "/"`
// já a libera, e ela NUNCA entra no `disallow` (nem as variantes com acento, que redirecionam para ela com 308).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/gestao", "/previa"],
      },
    ],
  };
}
