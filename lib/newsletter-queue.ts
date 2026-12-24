import "server-only";
import { and, asc, count, eq, gt, inArray, isNotNull, isNull, like, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { siteUrl } from "@/lib/env";
import { sendEmail } from "@/lib/email/send";
import { newsletterIssueEmail } from "@/lib/email/messages";

/** Limite diário do plano do Resend e quantos ficam sempre livres para os outros emails (candidaturas, notificações…). */
export const DAILY_LIMIT = 100;
export const RESERVE = 10;
export const NEWSLETTER_CAP = DAILY_LIMIT - RESERVE;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Emails enviados nas últimas 24 h (todos os tipos). Janela deslizante: é a leitura mais segura do limite diário. */
export async function sentLast24h() {
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.emailLog)
    .where(and(eq(schema.emailLog.status, "sent"), gt(schema.emailLog.createdAt, sql`now() - interval '24 hours'`)));
  return n;
}

/** Quantos emails de newsletter ainda podem sair agora (nunca passa de 90 por dia). */
export async function newsletterBudget() {
  return Math.max(0, NEWSLETTER_CAP - (await sentLast24h()));
}

export async function pendingCount(issueId?: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.newsletterQueue)
    .where(and(eq(schema.newsletterQueue.status, "pending"), issueId ? eq(schema.newsletterQueue.newsletterId, issueId) : undefined));
  return n;
}

/**
 * Põe na fila os destinatários de uma edição.
 * - `force` (resendTag): envia mesmo a quem já recebeu. Sem isso, ignora quem já recebeu.
 * - `subscriberIds`: só estes (têm de estar ativos e confirmados).
 * Quem já está pendente para esta edição não é duplicado.
 */
export async function enqueueIssue(issueId: string, opts: { subscriberIds?: string[]; resendTag?: string }) {
  const eligible = await db
    .select({ id: schema.newsletterSubscriber.id })
    .from(schema.newsletterSubscriber)
    .where(
      and(
        isNull(schema.newsletterSubscriber.unsubscribedAt),
        isNotNull(schema.newsletterSubscriber.confirmedAt),
        opts.subscriberIds ? inArray(schema.newsletterSubscriber.id, opts.subscriberIds) : undefined,
      ),
    )
    .orderBy(asc(schema.newsletterSubscriber.subscribedAt), asc(schema.newsletterSubscriber.id));

  const log = await db
    .select({ key: schema.emailLog.dedupeKey })
    .from(schema.emailLog)
    .where(and(like(schema.emailLog.dedupeKey, `newsletter:${issueId}:%`), eq(schema.emailLog.status, "sent")));
  const received = new Set(log.map((l) => (l.key ?? "").split(":")[2]));

  const pending = await db
    .select({ id: schema.newsletterQueue.subscriberId })
    .from(schema.newsletterQueue)
    .where(and(eq(schema.newsletterQueue.newsletterId, issueId), eq(schema.newsletterQueue.status, "pending")));
  const queued = new Set(pending.map((p) => p.id));

  const toAdd = eligible.filter((s) => !queued.has(s.id) && (opts.resendTag || !received.has(s.id)));
  for (let i = 0; i < toAdd.length; i += 200) {
    await db
      .insert(schema.newsletterQueue)
      .values(toAdd.slice(i, i + 200).map((s) => ({ newsletterId: issueId, subscriberId: s.id, resendTag: opts.resendTag ?? null })))
      .onConflictDoNothing();
  }
  return { queued: toAdd.length };
}

export type BatchResult = { sent: number; failed: number; remaining: number; budgetLeft: number; quotaHit: boolean };

/**
 * Envia até `limit` emails da fila, respeitando o orçamento diário (90). Pára se o Resend disser que o limite diário acabou.
 * `issueId` limita a uma edição (senão processa a fila toda, por ordem de chegada).
 */
export async function processQueueBatch(limit = 20, issueId?: string): Promise<BatchResult> {
  const budget = await newsletterBudget();
  const take = Math.min(limit, budget);
  let sent = 0;
  let failed = 0;
  let quotaHit = false;

  if (take > 0) {
    const rows = await db
      .select({ q: schema.newsletterQueue, s: schema.newsletterSubscriber, n: schema.newsletter })
      .from(schema.newsletterQueue)
      .innerJoin(schema.newsletterSubscriber, eq(schema.newsletterQueue.subscriberId, schema.newsletterSubscriber.id))
      .innerJoin(schema.newsletter, eq(schema.newsletterQueue.newsletterId, schema.newsletter.id))
      .where(and(eq(schema.newsletterQueue.status, "pending"), issueId ? eq(schema.newsletterQueue.newsletterId, issueId) : undefined))
      .orderBy(asc(schema.newsletterQueue.createdAt), asc(schema.newsletterQueue.id))
      .limit(take);

    const base = siteUrl();
    const touched = new Set<string>();
    for (const { q, s, n } of rows) {
      touched.add(n.id);
      if (s.unsubscribedAt) {
        await db.update(schema.newsletterQueue).set({ status: "failed", error: "Cancelou a subscrição", processedAt: new Date() }).where(eq(schema.newsletterQueue.id, q.id));
        continue;
      }
      // rede de segurança: sem reenvio forçado, nunca envia a quem já recebeu esta edição (com ou sem etiqueta)
      if (!q.resendTag) {
        const [already] = await db
          .select({ id: schema.emailLog.id })
          .from(schema.emailLog)
          .where(and(like(schema.emailLog.dedupeKey, `newsletter:${n.id}:${s.id}%`), eq(schema.emailLog.status, "sent")))
          .limit(1);
        if (already) {
          await db.update(schema.newsletterQueue).set({ status: "sent", error: "Já tinha recebido", processedAt: new Date() }).where(eq(schema.newsletterQueue.id, q.id));
          continue;
        }
      }
      const locale = s.locale === "en" ? "en" : "pt";
      const unsubscribeUrl = `${base}/${locale}/newsletter/unsubscribe?token=${encodeURIComponent(s.token)}`;
      const oneClickUrl = `${base}/api/newsletter/unsubscribe?token=${encodeURIComponent(s.token)}`;
      const msg = newsletterIssueEmail({ locale, number: n.number, title: n.title[locale], pdfUrl: n.pdfUrl, unsubscribeUrl });
      const mail = () =>
        sendEmail({
          to: s.email,
          template: "newsletter-issue",
          subject: msg.subject,
          react: msg.react,
          dedupeKey: `newsletter:${n.id}:${s.id}${q.resendTag ? `:${q.resendTag}` : ""}`,
          headers: { "List-Unsubscribe": `<${oneClickUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        });
      let r = await mail();
      // Resend aceita 10 pedidos/s: se der 429 espera e repete (até 3 vezes)
      for (let t = 0; t < 3 && !r.ok && /too many requests|rate limit/i.test(r.error ?? ""); t++) {
        await sleep(1500);
        r = await mail();
      }
      if (r.ok) {
        sent += r.skipped ? 0 : 1;
        await db.update(schema.newsletterQueue).set({ status: "sent", processedAt: new Date() }).where(eq(schema.newsletterQueue.id, q.id));
      } else if (/daily|quota/i.test(r.error ?? "")) {
        // limite diário do Resend: deixa pendente e pára; segue noutro dia
        quotaHit = true;
        break;
      } else {
        failed++;
        await db.update(schema.newsletterQueue).set({ status: "failed", error: (r.error ?? "").slice(0, 300), processedAt: new Date() }).where(eq(schema.newsletterQueue.id, q.id));
      }
      await sleep(250); // ~4 emails/s
    }

    // atualiza o total de pessoas que receberam cada edição (distintas: um reenvio não conta duas vezes)
    for (const id of touched) {
      const [{ c }] = await db
        .select({ c: sql<number>`count(distinct ${schema.emailLog.to})::int` })
        .from(schema.emailLog)
        .where(and(like(schema.emailLog.dedupeKey, `newsletter:${id}:%`), eq(schema.emailLog.status, "sent")));
      await db.update(schema.newsletter).set({ sentCount: c }).where(eq(schema.newsletter.id, id));
    }
  }

  return { sent, failed, remaining: await pendingCount(issueId), budgetLeft: await newsletterBudget(), quotaHit };
}
