/**
 * Carrega os dados reais do INVENTARIUS (data/import/*.csv) e a planta «Sala PST».
 * Idempotente: cada ficheiro só entra uma vez (as notas dos movimentos levam a
 * etiqueta «importado: <ficheiro>»); a planta só é criada se ainda não existir.
 *
 *   bun --env-file=.env.local --preload ./db/bun-server-only.ts db/seed-inventory.ts
 *   (ou: bun run db:seed:inventory, com as variáveis já no ambiente)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "./index";
import { loadActor } from "@/lib/inventory/context";
import { importAlreadyDone, importCsv } from "@/lib/inventory/ops-import";
import { ensureDefaultMap } from "@/lib/inventory/ops-maps";

const FILES = ["eletronica.csv", "sala-fadeup.csv"];

async function main() {
  const [owner] = await db.select().from(schema.user).where(eq(schema.user.role, "owner")).limit(1);
  if (!owner) throw new Error("Não há nenhum utilizador owner para atribuir a importação.");
  const actor = await loadActor(owner.id, true);

  for (const file of FILES) {
    const tag = `importado: ${file}`;
    if (await importAlreadyDone(tag)) {
      console.log(`↷ ${file}: já importado, ignorado`);
      continue;
    }
    const csv = readFileSync(join(process.cwd(), "data/import", file), "utf8");
    const report = await importCsv(actor, csv, { commit: true, tag });
    if (!report.valid) {
      console.error(`✗ ${file}: linhas com erros`, report.rows.filter((r) => r.errors.length));
      process.exit(1);
    }
    console.log(`✓ ${file}: ${report.rows.length} linhas →`, report.counts);
  }

  const map = await ensureDefaultMap();
  console.log(map.created ? `✓ planta «Sala PST» criada (id ${map.id})` : `↷ planta «Sala PST» já existe (id ${map.id})`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
