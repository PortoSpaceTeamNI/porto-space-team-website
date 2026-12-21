"use server";

import { and, asc, count, eq, isNull, like, sql } from "drizzle-orm";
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

const issue = z.object({
  title: loc,
  // só PDFs carregados para o nosso Blob público (evita links arbitrários em emails enviados a todos os subscritores)
  pdfUrl: z
    .string()
    .url("PDF em falta")
    .refine((u) => {
      try {
        const x = new URL(u);
        return x.protocol === "https:" && x.hostname.endsWith(".public.blob.vercel-storage.com");
      } catch {
        return false;
      }
    }, "PDF inválido: carrega o ficheiro pelo painel"),
});

/** Cria a edição com o próximo número (#X). Repete se houver corrida entre dois admins. */
export async function createIssue(data: z.input<typeof issue>) {
  return guarded<{ id: string; number: number }>("newsletter:manage", async () => {
    const values = issue.parse(data);
    for (let attempt = 0; attempt < 3; attempt++) {
      const [{ max }] = await db
        .select({ max: sql<number>`coalesce(max(${schema.newsletter.number}), 0)::int` })
        .from(schema.newsletter);
      try {
        const [row] = await db
          .insert(schema.newsletter)
          .values({ ...values, number: max + 1 })
          .returning({ id: schema.newsletter.id, number: schema.newsletter.number });
        return row;
      } catch (e) {
        if (attempt === 2) throw e;
      }
    }
    throw new Error("Não foi possível numerar a edição");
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

const CHUNK = 20;
export type SendChunk = { sent: number; skipped: number; failed: number; next: number | null; total: number };

/**
 * Envia uma edição por lotes de 20 (cada chamada fica bem abaixo do limite de tempo).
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
    // em série: o Resend limita o ritmo de pedidos por segundo; em paralelo os lotes davam 429
    const results: Awaited<ReturnType<typeof sendEmail>>[] = [];
    for (const s of subs) {
      const locale = s.locale === "en" ? "en" : "pt";
      const unsubscribeUrl = `${base}/${locale}/newsletter/unsubscribe?token=${encodeURIComponent(s.token)}`;
      // one-click (RFC 8058): o URL do cabeçalho tem de aceitar POST → route handler
      const oneClickUrl = `${base}/api/newsletter/unsubscribe?token=${encodeURIComponent(s.token)}`;
      const msg = newsletterIssueEmail({ locale, number: nl.number, title: nl.title[locale], pdfUrl: nl.pdfUrl, unsubscribeUrl });
      results.push(
        await sendEmail({
          to: s.email,
          template: "newsletter-issue",
          subject: msg.subject,
          react: msg.react,
          dedupeKey: `newsletter:${nl.id}:${s.id}`,
          headers: {
            "List-Unsubscribe": `<${oneClickUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      );
    }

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
