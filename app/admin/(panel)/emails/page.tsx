import { notFound } from "next/navigation";
import { and, asc, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { PageHeader } from "../../_components/page-header";
import { newsletterIssueEmail } from "@/lib/email/messages";
import { NEWSLETTER_CAP, newsletterBudget } from "@/lib/newsletter-queue";
import { EmailsView, type EmailRow } from "./emails-view";

export const metadata = { title: "Emails" };

const showScheduled = (status?: string) => !status || status === "scheduled";

/** Agendados: emails em fila por causa do limite diário do Resend (do site e newsletters). Previsão das newsletters: hoje se couber, senão ~1 dia por cada 90. */
async function loadScheduled(enabled: boolean, q?: string): Promise<EmailRow[]> {
  if (!enabled) return [];
  const needle0 = q?.trim().toLowerCase();
  // fila geral (candidaturas, verificações, avisos…): tem prioridade sobre as newsletters
  const outbox: EmailRow[] = (
    await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.status, "pending")).orderBy(asc(schema.emailOutbox.createdAt))
  )
    .map((o) => ({
      id: o.id,
      to: o.to,
      subject: o.subject,
      template: o.template,
      status: "scheduled" as const,
      error: o.error,
      createdAt: o.createdAt.toISOString(),
      plannedFor: "assim que houver quota",
      resendable: false,
    }))
    .filter((e) => !needle0 || e.to.toLowerCase().includes(needle0) || e.subject.toLowerCase().includes(needle0));
  const queue = await db
    .select({ q: schema.newsletterQueue, s: schema.newsletterSubscriber, n: schema.newsletter })
    .from(schema.newsletterQueue)
    .innerJoin(schema.newsletterSubscriber, eq(schema.newsletterQueue.subscriberId, schema.newsletterSubscriber.id))
    .innerJoin(schema.newsletter, eq(schema.newsletterQueue.newsletterId, schema.newsletter.id))
    .where(and(eq(schema.newsletterQueue.status, "pending"), isNull(schema.newsletter.archivedAt)))
    .orderBy(asc(schema.newsletterQueue.createdAt), asc(schema.newsletterQueue.id));
  const budget = await newsletterBudget();
  const now = Date.now();
  const needle = q?.trim().toLowerCase();
  const news = queue
    .map(({ q: row, s, n }, pos) => {
      const locale = s.locale === "en" ? "en" : "pt";
      const day = pos < budget ? 0 : 1 + Math.floor((pos - budget) / NEWSLETTER_CAP);
      const when = new Date(now + day * 86_400_000);
      return {
        id: row.id,
        to: s.email,
        subject: newsletterIssueEmail({ locale, title: n.title[locale], pdfUrl: n.pdfUrl }).subject,
        template: "newsletter-issue",
        status: "scheduled" as const,
        error: null,
        createdAt: row.createdAt.toISOString(),
        plannedFor: day === 0 ? "hoje" : day === 1 ? "amanhã" : `≈ ${when.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon" })}`,
        resendable: false,
      };
    })
    .filter((e) => !needle || e.to.toLowerCase().includes(needle) || e.subject.toLowerCase().includes(needle));
  return [...outbox, ...news];
}

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "emails:read")) notFound();
  const sp = await searchParams;

  const conds = [];
  const onlyScheduled = sp.status === "scheduled";
  if (sp.status === "sent" || sp.status === "failed") conds.push(eq(schema.emailLog.status, sp.status));
  if (sp.q?.trim()) {
    const like = `%${sp.q.trim().replace(/[%_]/g, "\\$&")}%`;
    conds.push(or(ilike(schema.emailLog.to, like), ilike(schema.emailLog.subject, like))!);
  }
  const rows = onlyScheduled
    ? []
    : await db
        .select()
        .from(schema.emailLog)
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(schema.emailLog.createdAt))
        .limit(300);

  const scheduled = await loadScheduled(showScheduled(sp.status), sp.q);

  const emails: EmailRow[] = [...scheduled, ...rows.map((e) => ({
    id: e.id,
    to: e.to,
    subject: e.subject,
    template: e.template,
    status: e.status as "sent" | "failed",
    error: e.error,
    createdAt: e.createdAt.toISOString(),
    resendable:
      e.template === "access-approved" ||
      (!!e.applicationId && (/received/.test(e.template) || e.template === "application-removed" || e.template.startsWith("status-"))),
  }))];

  return (
    <>
      <PageHeader title="Emails" description="Registo de todos os emails enviados pelo site, com o erro quando falham." />
      <EmailsView rows={emails} scheduledCount={scheduled.length} status={sp.status ?? ""} q={sp.q ?? ""} canResend={can(session.role, "applications:write")} />
    </>
  );
}
