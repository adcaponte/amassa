# Quick Task 261123-w5l: Site "em construção" na raiz; site completo em `/previa` - Context

**Gathered:** 2026-11-23
**Status:** Ready for planning

<domain>
## Task Boundary

Item 13 da `Claude outputs/FILA-DO-CODE.md`. Fonte: `Claude outputs/site-em-construcao/INSTRUCAO.md` (ler
inteira — §2 é a recomendação, §3 é o que tem de ser verdade no fim). Logo em
`Claude outputs/site-em-construcao/amuleto-logo.png` (794×761, preto sobre branco, sem transparência).

A raiz `/` passa a ser uma tela só (logo + aviso + WhatsApp + Instagram + rodapé mínimo com Privacidade). O site
completo de hoje vai, igual, para `/previa` (`noindex`, fora do sitemap, `Disallow` no robots, sem link). Sem
migração, sem servidor, Caddyfile intocado. **Sem push** (o Theo autoriza no chat).

</domain>

<decisions>
## Implementation Decisions (travadas)

### Nome por extenso (resposta do Theo no chat, 23/11/2026: "Considere sempre 'Amuleto Arte Café'")
- `MARCA.nome` passa de `"AMULETO ARTE E CAFÉ"` para **`"AMULETO ARTE CAFÉ"`** (sem o "e"; mantém a caixa alta que
  `MARCA.nome` já usa — é como a logo escreve). Uma linha em `conteudo/marca.ts`; tudo que lê `MARCA.nome`
  acompanha. Testes que afirmam o nome antigo literal se atualizam (procurar `ARTE E CAF` em `tests/` e `e2e/`).
- No texto do aviso, em frase corrida, o nome aparece como "Amuleto Arte Café" (forma do Theo). Se houver um campo de
  nome em caixa normal em `marca.ts`, usar; senão o texto do aviso em `conteudo/site.ts` pode montar a partir de
  `MARCA` ou trazer a frase com o nome — **sem** violar `tests/unit/marca-fonte-unica.test.ts` (ler o teste e
  respeitar o que ele proíbe; se ele proíbe o nome solto fora de `marca.ts`, acrescentar em `MARCA` um campo
  `nomeEmFrase: "Amuleto Arte Café"` e usá-lo).
- Docs que citam o nome por extenso (README, `.claude/CLAUDE.md`, `.planning/PROJECT.md`): trocar a afirmação de
  presente para "AMULETO ARTE CAFÉ" com nota datada; histórico não se reescreve.

### Texto do aviso (da INSTRUCAO §1)
> **O Amuleto Arte Café está em construção.**
> Estamos montando nosso espaço em Pirenópolis e organizando os trabalhos. Por enquanto, oferecemos apenas aulas e
> oficinas de aquarela em papel e de cerâmica.
> Para mais informações, fale com a gente pelo (62) 99481-7661.
O número exibido vem de `MARCA.whatsapp`/`rotuloTelefoneDoZap` — nunca escrito à mão. Textos num bloco
`emConstrucao` de `conteudo/site.ts`.

### Arquitetura (INSTRUCAO §2, adotada como está)
- Duas rotas numa imagem só, sem build-arg de modo. `app/previa/page.tsx` = o `app/page.tsx` de hoje, com
  `robots: { index: false, follow: false }`. `app/page.tsx` renderiza `components/site/tela-em-construcao.tsx`,
  `force-static`, sem ler o banco. Comentário no topo de `app/page.tsx` + README explicando a volta (uma linha).
- Logo: `public/site/logo-amuleto.png`, via `ImagemDoSite`/`next/image`, `alt = MARCA.nome`, ~220 px celular /
  ~300 px computador; `mix-blend-multiply` ou cartão branco (escolha do Code; conferir contraste/aparência).
- `BotaoWhatsapp` existente com a mensagem "Oi! Vim pelo site e quero saber das aulas."; link do Instagram
  (`MARCA.instagramUsuario` ou o campo equivalente que existir); rodapé `MARCA.nome · MARCA.cidade` + Privacidade.
- `metadata` da raiz: título `${MARCA.nome} — em construção · Pirenópolis`; descrição com o aviso; Open Graph com a
  logo num quadro 1200×630 de fundo branco gerado uma vez com o `sharp` do projeto (arquivo estático commitado).
- `sitemap.ts`: `/` e `/privacidade` (sem `/previa`). `robots.ts`: `Disallow: /previa`.
- `revalidarTelasDaAgenda` (`lib/agenda/acoes.ts`): revalidar `"/previa"` no lugar de `"/"` (conferir se `"/"`
  ainda precisa — a raiz não lê mais a agenda).
- Gestão › Agenda › aba "No site": uma linha de aviso "O site está em modo construção: o calendário público só
  aparece em /previa".

### Testes (INSTRUCAO §2 "Testes")
- Specs do site completo (`site-abertura`, `site-secoes`, `site-agenda`, `agenda-no-site`, `polimento-site` — conferir
  os nomes reais em `e2e/`) passam a abrir `/previa`.
- Spec nova e curta para a raiz: logo com `alt`, o `h1`, `href` do WhatsApp começando com `https://wa.me/5562`, link
  Privacidade, nenhuma seção do site completo no HTML ("Um lugar para amassar barro" ausente), sem rolagem lateral a
  320 px.
- `scripts/testar-site-sem-banco.mjs` prova as duas rotas com o Postgres derrubado.
- `arvore-de-rotas.test.ts` e `site-isolamento.test.ts` ganham a rota nova.

### Claude's Discretion
- Organização interna dos componentes; reaproveitar o que existir em `components/site/`.
- `npm run verificar` exit 0; **uma** invocação de `npm run test:e2e` com `--grep` cobrindo as specs do site tocadas
  e a nova (regra do CLAUDE.md); registrar no SUMMARY os comandos rodados de fato. Rodar também
  `test:site-sem-banco` se existir como script.
- Ambiente desta máquina: node só via fnm — prefixar comandos Bash com
  `eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null`.
  Postgres de dev: `docker compose --env-file .env.local -f docker/compose.yml -f docker/compose.dev.yml up -d postgres`.
  Antes de um e2e, `docker ps` para conferir que não há contêiner `amassa_app_e2e` velho na porta 3000. Se o `tsc`
  der TS2307 em `.next/types`, apagar `.next/types` e repetir.

</decisions>

<canonical_refs>
- `Claude outputs/site-em-construcao/INSTRUCAO.md` (fonte)
- `Claude outputs/amuleto/BRIEFING.md` §1 (o que não se renomeia)
- `.claude/CLAUDE.md`
</canonical_refs>
