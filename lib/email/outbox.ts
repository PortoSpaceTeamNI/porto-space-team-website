import "server-only";
import { Resend } from "resend";
import { asc, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import { DAILY_LIMIT, isRateError, sentLast24h } from "./quota";

let client: Resend | undefined;
const resend = () => (client ??= new Resend(env().RESEND_API_KEY));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_ATTEMPTS = 5;

export type Payload = {
  to: string;
  template: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string | null;
  headers?: Record<string, string> | null;
};

/** Envia pelo Resend (repete se for só o limite de pedidos por segundo). */
export async function deliver(p: Payload): Promise<{ id?: string; error?: string }> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await resend().emails.send({
      from: env().EMAIL_FROM,
      to: p.to.split(", "),
      subject: p.subject,
      html: p.html,
      text: p.text,
      replyTo: p.replyTo ?? env().EMAIL_REPLY_TO,
      headers: p.headers ?? undefined,
    });
    if (!error) return { id: data?.id };
    if (!isRateError(error.message) || attempt === 2) return { error: error.message };
    await sleep(1500);
  }
  return { error: "Erro desconhecido" };
}

/** Põe um email (já renderizado) na fila geral. Se já houver um pendente com a mesma chave, não duplica. */
export async function enqueueEmail(p: Payload & { dedupeKey?: string; applicationId?: string }) {
  await db
    .insert(schema.emailOutbox)
    .values({ to: p.to, template: p.template, subject: p.subject, html: p.html, text: p.text, replyTo: p.replyTo ?? null, headers: p.headers ?? null, dedupeKey: p.dedupeKey, applicationId: p.applicationId })
    .onConflictDoNothing();
}

export async function outboxPending() {
  const [{ n }] = await db.select({ n: count() }).from(schema.emailOutbox).where(eq(schema.emailOutbox.status, "pending"));
  return n;
}

export type DrainResult = { sent: number; failed: number; remaining: number; quotaLeft: number };

/**
 * Envia até `limit` emails da fila geral, do mais antigo para o mais recente, enquanto houver quota
 * (usa os 100 por dia: estes têm prioridade sobre a newsletter, que só usa 90).
 */
export async function drainOutbox(limit = 20): Promise<DrainResult> {
  let quotaLeft = Math.max(0, DAILY_LIMIT - (await sentLast24h()));
  let sent = 0;
  let failed = 0;
  const take = Math.min(limit, quotaLeft);
  if (take > 0) {
    const rows = await db
      .select()
      .from(schema.emailOutbox)
      .where(eq(schema.emailOutbox.status, "pending"))
      .orderBy(asc(schema.emailOutbox.createdAt), asc(schema.emailOutbox.id))
      .limit(take);
    for (const r of rows) {
      const res = await deliver({ to: r.to, template: r.template, subject: r.subject, html: r.html, text: r.text, replyTo: r.replyTo, headers: r.headers });
      if (!res.error) {
        await db
          .insert(schema.emailLog)
          .values({ to: r.to, template: r.template, subject: r.subject, dedupeKey: r.dedupeKey, providerId: res.id, status: "sent", applicationId: r.applicationId })
          .onConflictDoNothing();
        await db.update(schema.emailOutbox).set({ status: "sent", processedAt: new Date(), error: null }).where(eq(schema.emailOutbox.id, r.id));
        sent++;
        quotaLeft--;
      } else if (/daily|quota/i.test(res.error)) {
        break; // quota esgotada: fica pendente, sai quando houver
      } else {
        const attempts = r.attempts + 1;
        const giveUp = attempts >= MAX_ATTEMPTS;
        await db.update(schema.emailOutbox).set({ attempts, error: res.error.slice(0, 300), ...(giveUp ? { status: "failed", processedAt: new Date() } : {}) }).where(eq(schema.emailOutbox.id, r.id));
        if (giveUp) {
          failed++;
          await db.insert(schema.emailLog).values({ to: r.to, template: r.template, subject: r.subject, status: "failed", error: res.error.slice(0, 300), applicationId: r.applicationId }).catch(() => {});
        }
      }
      await sleep(250); // ~4 emails/s
    }
  }
  return { sent, failed, remaining: await outboxPending(), quotaLeft };
}
