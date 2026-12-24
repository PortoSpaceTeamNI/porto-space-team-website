import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { newsletterBudget } from "@/lib/newsletter-queue";
import { NewsletterManager } from "./manager";

export const dynamic = "force-dynamic";
// as server actions de envio (lotes em série) correm sob o limite desta página
export const maxDuration = 60;

export default async function NewsletterPage() {
  const session = await requirePage("newsletter:read");
  const [subs, issues, yearsRow] = await Promise.all([
    db.select().from(schema.newsletterSubscriber).orderBy(desc(schema.newsletterSubscriber.subscribedAt)),
    db.select().from(schema.newsletter).orderBy(desc(schema.newsletter.createdAt)),
    db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "newsletter_years")).limit(1),
  ]);
  // quem já recebeu cada edição (por subscritor), a partir do registo de emails enviados
  const sentLog = await db
    .select({ key: schema.emailLog.dedupeKey })
    .from(schema.emailLog)
    .where(and(eq(schema.emailLog.template, "newsletter-issue"), eq(schema.emailLog.status, "sent")));
  const receivedBy: Record<string, string[]> = {};
  for (const { key } of sentLog) {
    const [, issueId, subId] = (key ?? "").split(":");
    if (issueId && subId) (receivedBy[issueId] ??= []).push(subId);
  }
  const queueRows = await db
    .select({ issueId: schema.newsletterQueue.newsletterId })
    .from(schema.newsletterQueue)
    .where(eq(schema.newsletterQueue.status, "pending"));
  const queued: Record<string, number> = {};
  for (const { issueId } of queueRows) queued[issueId] = (queued[issueId] ?? 0) + 1;
  const budgetToday = await newsletterBudget();
  const extraYears = Array.isArray(yearsRow[0]?.value) ? (yearsRow[0].value as string[]) : [];
  return (
    <>
      <PageHeader title="Newsletter" description="Subscritores e edições. Cada edição é enviada na língua do subscritor." />
      <ReadOnly enabled={!can(session.role, "newsletter:manage")}>
      <NewsletterManager
        extraYears={extraYears}
        receivedBy={receivedBy}
        queued={queued}
        budgetToday={budgetToday}
        subscribers={subs.map((s) => ({
          id: s.id,
          email: s.email,
          name: s.name,
          locale: s.locale,
          source: s.source,
          confirmed: !!s.confirmedAt,
          subscribedAt: s.subscribedAt.toISOString(),
          active: !s.unsubscribedAt,
        }))}
        issues={issues.map((i) => ({
          id: i.id,
          number: i.number,
          title: i.title,
          pdfUrl: i.pdfUrl,
          previewUrl: i.previewUrl,
          months: i.months,
          createdAt: i.createdAt.toISOString(),
          sentAt: i.sentAt?.toISOString() ?? null,
          sentCount: i.sentCount,
        }))}
      />
      </ReadOnly>
    </>
  );
}
