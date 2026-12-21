import { sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Rate limit simples em Postgres (janela fixa). Serverless-safe. */
export async function rateLimit(key: string, max: number, windowMs: number) {
  const resetAt = new Date(Date.now() + windowMs);
  const [row] = await db
    .insert(schema.rateLimit)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: schema.rateLimit.key,
      set: {
        count: sql`case when ${schema.rateLimit.resetAt} < now() then 1 else ${schema.rateLimit.count} + 1 end`,
        resetAt: sql`case when ${schema.rateLimit.resetAt} < now() then ${resetAt.toISOString()}::timestamptz else ${schema.rateLimit.resetAt} end`,
      },
    })
    .returning();
  return {
    ok: row.count <= max,
    retryAfterSec: Math.max(1, Math.ceil((row.resetAt.getTime() - Date.now()) / 1000)),
  };
}

export function clientIp(h: Headers) {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
