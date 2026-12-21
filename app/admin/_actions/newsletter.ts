"use server";

import { and, asc, count, eq, isNull, like } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { siteUrl } from "@/lib/env";
import { sendEmail } from "@/lib/email/send";
import { newsletterIssueEmail } from "@/lib/email/messages";
import { deleteBlob } from "@/lib/storage";
import { guarded, idSchema, loc } from "../_lib/action";

export async function removeSubscriber(id: string) {
  return guarded("newsletter:manage", async () => {
    await db.delete(schema.newsletterSubscriber).where(eq(schema.newsletterSubscriber.id, idSchema.parse(id)));
  });
}

const issue = z.object({ title: loc, pdfUrl: z.string().url("PDF em falta") });

export async function createIssue(data: z.input<typeof issue>) {
  return guarded("newsletter:manage", async () => {
    await db.insert(schema.newsletter).values(issue.parse(data));
  });
}

export async function deleteIssue(id: string) {
  return guarded("newsletter:manage", async () => {
    idSchema.parse(id);
    const [row] = await db.select().from(schema.newsletter).where(eq(schema.newsletter.id, id));
    if (!row) return;
    await db.delete(schema.newsletter).where(eq(schema.newsletter.id, id));
    await deleteBlob(row.pdfUrl);
  });
}

const CHUNK = 25;
export type SendChunk = { sent: number; skipped: number; failed: number; next: number | null; total: number };

/**
 * Envia uma edição por lotes de 25 (cada chamada fica bem abaixo do limite de tempo).
 * O cliente chama em ciclo com `cursor = next` até `next === null`.
 * Idempotente: `dedupeKey` por subscritor impede duplicados se reenviares.
 */
export async function sendIssueChunk(issueId: string, cursor: number) {
  return guarded<SendChunk>("newsletter:manage", async () => {
    idSchema.parse(issueId);
    const [nl] = await db.select().from(schema.newsletter).where(eq(schema.newsletter.id, issueId));
    if (!nl) throw new z.ZodError([{ code: "custom", path: [], message: "Edição não encontrada" }]);

    const active = isNull(schema.newsletterSubscriber.unsubscribedAt);
    const [{ total }] = await db.select({ total: count() }).from(schema.newsletterSubscriber).where(active);
    const subs = await db
      .select()
      .from(schema.newsletterSubscriber)
      .where(active)
      .orderBy(asc(schema.newsletterSubscriber.subscribedAt), asc(schema.newsletterSubscriber.id))
      .limit(CHUNK)
      .offset(cursor);

    const base = siteUrl();
    const results = await Promise.all(
      subs.map(async (s) => {
        const locale = s.locale === "en" ? "en" : "pt";
        const unsubscribeUrl = `${base}/pt/newsletter/unsubscribe?token=${s.token}`;
        const msg = newsletterIssueEmail({ locale, title: nl.title[locale], pdfUrl: nl.pdfUrl, unsubscribeUrl });
        return sendEmail({
          to: s.email,
          template: "newsletter-issue",
          subject: msg.subject,
          react: msg.react,
          dedupeKey: `newsletter:${nl.id}:${s.id}`,
          headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });
      }),
    );

    const sent = results.filter((r) => r.ok && !r.skipped).length;
    const skipped = results.filter((r) => r.ok && r.skipped).length;
    const failed = results.filter((r) => !r.ok).length;
    const processed = cursor + subs.length;
    const next = subs.length === CHUNK && processed < total ? processed : null;

    if (next === null) {
      const [{ n }] = await db
        .select({ n: count() })
        .from(schema.emailLog)
        .where(and(like(schema.emailLog.dedupeKey, `newsletter:${nl.id}:%`), eq(schema.emailLog.status, "sent")));
      await db.update(schema.newsletter).set({ sentAt: new Date(), sentCount: n }).where(eq(schema.newsletter.id, nl.id));
    }
    return { sent, skipped, failed, next, total };
  });
}
