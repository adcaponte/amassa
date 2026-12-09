import { existsSync } from "node:fs";
import { migrate } from "drizzle-orm/node-postgres/migrator";

// Na máquina do desenvolvedor, DATABASE_URL vive em `.env.local` — um script solto (fora
// do runtime do Next.js) não o carrega sozinho. No servidor, a variável já vem do ambiente
// do contêiner `ferramentas`, então o arquivo não existe e este passo é ignorado.
if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

// Aplica as migrações versionadas em `db/migrations/`. Desde 09/12/2026 (quick 261209-hwm) é
// invocado pelo job `implantar` do pipeline, depois do backup e antes de subir o app, dentro da
// imagem `ferramentas` do commit — ou à mão (`npm run db:migrate`) pelo comando dos roteiros,
// quando `MIGRAR_NO_PIPELINE=false`. Roteiro 27 e `01-ARQUITETURA.md` §8. *Até 09/12/2026:
// "Invocado à mão, nunca pelo pipeline automático".*
async function main() {
  const { db, pool } = await import("./index");
  await migrate(db, { migrationsFolder: "db/migrations" });
  await pool.end();
  console.log("Migrações aplicadas com sucesso.");
}

main().catch((erro) => {
  console.error("Falha ao aplicar migrações:", erro);
  process.exit(1);
});
