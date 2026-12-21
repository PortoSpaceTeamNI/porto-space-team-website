import { notFound } from "next/navigation";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { PageHeader } from "../../_components/page-header";
import { EmailsView, type EmailRow } from "./emails-view";

export const metadata = { title: "Emails" };

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "emails:read")) notFound();
  const sp = await searchParams;

  const conds = [];
  if (sp.status === "sent" || sp.status === "failed") conds.push(eq(schema.emailLog.status, sp.status));
  if (sp.q?.trim()) {
    const like = `%${sp.q.trim().replace(/[%_]/g, "\\$&")}%`;
    conds.push(or(ilike(schema.emailLog.to, like), ilike(schema.emailLog.subject, like))!);
  }
  const rows = await db
    .select()
    .from(schema.emailLog)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.emailLog.createdAt))
    .limit(300);

  const emails: EmailRow[] = rows.map((e) => ({
    id: e.id,
    to: e.to,
    subject: e.subject,
    template: e.template,
    status: e.status,
    error: e.error,
    createdAt: e.createdAt.toISOString(),
    resendable:
      e.template === "access-approved" ||
      (!!e.applicationId && (/received/.test(e.template) || e.template === "application-removed" || e.template.startsWith("status-"))),
  }));

  return (
    <>
      <PageHeader title="Emails" description="Registo de todos os emails enviados pelo site, com o erro quando falham." />
      <EmailsView rows={emails} status={sp.status ?? ""} q={sp.q ?? ""} canResend={can(session.role, "applications:write")} />
    </>
  );
}
