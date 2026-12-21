import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { _db?: ReturnType<typeof create> };

function create() {
  // NEON_DATABASE_URL (integração Neon com prefixo) tem prioridade: em previews,
  // DATABASE_URL ainda pode apontar para a base de dados antiga (Mongo).
  const url = process.env.PST_DATABASE_URL ?? process.env.NEON_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("NEON_DATABASE_URL/DATABASE_URL não definido");
  return drizzle(neon(url), { schema });
}

/** Cliente Drizzle (HTTP, serverless-friendly). Criado à primeira utilização. */
export const db = new Proxy({} as ReturnType<typeof create>, {
  get(_t, prop) {
    globalForDb._db ??= create();
    return Reflect.get(globalForDb._db, prop);
  },
});

export { schema };
