import "server-only";
import { and, count, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Limite diário do plano do Resend e quantos ficam sempre livres para os emails que não são newsletter. */
export const DAILY_LIMIT = 100;
export const RESERVE = 10;
export const NEWSLETTER_CAP = DAILY_LIMIT - RESERVE;

/** Texto do erro quando já não há quota (a fila da newsletter reconhece-o e pára sem perder nada). */
export const DAILY_LIMIT_ERROR = "Limite diário de emails atingido (daily limit)";

/** Emails enviados nas últimas 24 h (todos os tipos). Janela deslizante: é a leitura mais segura do limite diário. */
export async function sentLast24h() {
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.emailLog)
    .where(and(eq(schema.emailLog.status, "sent"), gt(schema.emailLog.createdAt, sql`now() - interval '24 hours'`)));
  return n;
}

/** Erro do Resend que significa «quota esgotada» (diária ou mensal), não uma falha do email. */
export const isQuotaError = (message: string) => /daily|quota|limite di/i.test(message);
/** Erro do Resend por ritmo (10 pedidos/s): espera-se e repete-se. */
export const isRateError = (message: string) => /too many requests|rate limit/i.test(message);
