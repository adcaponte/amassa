# Quick Task 261209-hwm: Migração automática no pipeline, com backup antes - Context

**Gathered:** 2026-12-09
**Status:** Ready for planning

<domain>
## Task Boundary

O Theo mudou a regra das migrações no chat em 09/12/2026 ("Boa. pode ser", respondendo à proposta abaixo).
Até hoje a regra (`.claude/CLAUDE.md`, Constraints) era: "Migrações aplicadas **à mão**, depois de um
backup, por alguém que está olhando. Nunca pelo pipeline automático." — o Theo rodava cada uma por SSH
seguindo um roteiro (o último: `docs/operacao/26-migracao-logins.md`, da quick 261209-fxm, ainda não
publicada; `git log origin/main..main` tem os commits dela).

**Regra nova (proposta aceita):**
1. O pipeline (`.github/workflows/entrega.yml`) faz um **backup do banco imediatamente antes** de aplicar
   migração pendente, guardado por **30 dias** (no servidor; avaliar mandar também ao Drive pelo mesmo
   caminho do backup diário — ver `docs/operacao/03-backup-e-restauracao.md` e `12-...`).
2. Aplica **sozinho** as migrações que só **acrescentam ou renomeiam** (CREATE, ADD COLUMN, RENAME,
   índices, constraints, grants, triggers, UPDATE de preenchimento...) e confere a saúde.
3. Se uma migração pendente **apaga** algo — `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE`,
   `ALTER ... TYPE` (pode perder dado), `DROP` de outra coisa que perca dado — o pipeline **para antes de
   migrar e antes de implantar** e espera aprovação. A aprovação é o "sim" do Theo no CHAT; depois disso o
   Code dispara a aplicação pelo GitHub (`workflow_dispatch` com uma entrada explícita, ex. `aplicar
   destrutiva = sim` + o nome do arquivo esperado), sem o Theo abrir terminal. O detector é um script
   testado (unit) que lê os `.sql` PENDENTES; na dúvida, classifica como destrutiva.

## Pontos para o planner decidir com o código à vista
- Como o `implantar` entra no servidor hoje (usuário, chave, o que roda) e se esse usuário já consegue
  `docker compose run --rm ferramentas npm run db:migrate` e um `pg_dump`. Se precisar de permissão nova
  no servidor, isso é o "ajuste de uma vez" do Theo: escrever o passo a passo num roteiro novo
  (`docs/operacao/27-...`), curto, no formato dos anteriores, com caminho de volta.
- **Ordem:** a imagem `:ferramentas` do commit já existe no GHCR depois do job `publicar`. Preferir
  **backup → migrar → implantar app** (assim migração que só acrescenta não abre janela de erro). Para a
  0032 (renomeia `fornecedores.email`→`login`), migrar antes deixa o app VELHO quebrado na ficha do
  fornecedor por alguns minutos até o implantar — avaliar e escolher a ordem que dá a menor janela;
  documentar.
- Como descobrir migrações pendentes no servidor (tabela de controle do drizzle `__drizzle_migrations` /
  journal) para o detector olhar só as pendentes.
- Falha na migração: o pipeline para, NÃO implanta o app novo, e o log diz onde está o backup e o que
  fazer. A rota de saúde (`/api/health/backup` e a `/api/health/logins` da 261209-fxm) confere depois.
- Segredos só em GitHub Secrets; nada de IP/senha em commit (repositório público).

## O que atualizar junto (regra "documento desatualizado é defeito")
- `.claude/CLAUDE.md` Constraints "Migrações": a regra nova, com a data e a citação do Theo, preservando
  a antiga em itálico datado. Idem `.planning/PROJECT.md` se repetir a regra.
- `docs/operacao/26-migracao-logins.md`: passa a dizer que o pipeline aplica a 0032 (o roteiro vira
  conferência + caminho de volta), com nota datada.
- STATE (à mão), PROXIMA-SESSAO e, fora do git, ESTADO-ATUAL, RETOMAR-AQUI, FILA-DO-CODE (item novo 15).

## Verificação
- Unit do detector (casos: só CREATE → automática; DROP COLUMN → destrutiva; DELETE → destrutiva;
  comentário com a palavra DROP → não conta; vazio → nada a fazer). `npm run verificar` exit 0.
- O workflow: `actionlint` se disponível (ou ao menos validação YAML) — não dá para rodar o job de
  verdade sem push; o SUMMARY diz o que foi provado e o que só se prova no primeiro push.
- Sem e2e necessário se nada de app mudar; se mudar, uma invocação com `--grep`.
- **Sem push.** O Theo publica junto com a 261209-fxm, depois do ajuste de servidor (se houver).

Ambiente: node via fnm —
`eval "$(/c/Users/apont/AppData/Local/Microsoft/WinGet/Packages/Schniz.fnm_Microsoft.Winget.Source_8wekyb3d8bbwe/fnm env --shell bash)"; fnm use 24.19.0 >/dev/null`.
`.env.local` não pode ser lido. Docker aberto.
</domain>
