import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { _db?: ReturnType<typeof create> };

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definido");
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
