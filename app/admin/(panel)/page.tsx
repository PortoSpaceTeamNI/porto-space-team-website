import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, count, eq, gte, isNull, lte } from "drizzle-orm";
import { AlertTriangle, CalendarClock, Inbox, Mail } from "lucide-react";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { nowMs } from "../_lib/time";
import { PageHeader } from "../_components/page-header";
import { STATUS_LABEL, dateTimeFmt } from "../_lib/labels";

export const metadata = { title: "Painel" };
export const dynamic = "force-dynamic";

function Stat({ label, value, icon: Icon, href, tone }: { label: string; value: number; icon: typeof Inbox; href: string; tone?: "warn" }) {
  return (
    <Link href={href} className="group">
      <Card className="gap-2 p-5 transition-colors group-hover:border-primary/40">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          {label}
          <Icon className={`size-4 ${tone === "warn" && value > 0 ? "text-destructive" : ""}`} />
        </div>
        <div className="text-3xl font-semibold tabular-nums tracking-tight">{value}</div>
      </Card>
    </Link>
  );
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/admin/sign-in");
  const role = session.role;
  const week = new Date(nowMs() - 7 * 24 * 3600 * 1000);

  const [newApps, byDept, unread, upcoming, failed] = await Promise.all([
    can(role, "applications:read")
      ? db
          .selectDistinct({ id: schema.applicationChoice.applicationId })
          .from(schema.applicationChoice)
          .innerJoin(schema.application, eq(schema.application.id, schema.applicationChoice.applicationId))
          .where(and(eq(schema.applicationChoice.status, "new"), isNull(schema.application.archivedAt)))
          .then((r) => r.length)
      : 0,
    can(role, "applications:read")
      ? db
          .select({
            name: schema.department.name,
            status: schema.applicationChoice.status,
            n: count(),
          })
          .from(schema.applicationChoice)
          .innerJoin(schema.application, eq(schema.application.id, schema.applicationChoice.applicationId))
          .innerJoin(schema.department, eq(schema.department.id, schema.applicationChoice.departmentId))
          .where(isNull(schema.application.archivedAt))
          .groupBy(schema.department.name, schema.department.position, schema.applicationChoice.status)
          .orderBy(asc(schema.department.position))
      : [],
    can(role, "contacts:read")
      ? db
          .select({ n: count() })
          .from(schema.contact)
          .where(and(eq(schema.contact.status, "new"), isNull(schema.contact.archivedAt)))
          .then((r) => r[0]?.n ?? 0)
      : 0,
    can(role, "interviews:manage") || can(role, "applications:read")
      ? db
          .select({ s: schema.interviewSlot, a: schema.application, d: schema.department })
          .from(schema.interviewSlot)
          .innerJoin(schema.application, eq(schema.application.id, schema.interviewSlot.applicationId))
          .innerJoin(schema.department, eq(schema.department.id, schema.interviewSlot.departmentId))
          .where(and(gte(schema.interviewSlot.startsAt, new Date()), lte(schema.interviewSlot.startsAt, new Date(nowMs() + 14 * 86400_000))))
          .orderBy(asc(schema.interviewSlot.startsAt))
          .limit(50)
      : [],
    can(role, "emails:read")
      ? db
          .select({ n: count() })
          .from(schema.emailLog)
          .where(and(eq(schema.emailLog.status, "failed"), gte(schema.emailLog.createdAt, week)))
          .then((r) => r[0]?.n ?? 0)
      : 0,
  ]);

  // departamento → estado → contagem
  const deptMap = new Map<string, Record<string, number>>();
  for (const r of byDept) {
    const k = r.name.pt;
    deptMap.set(k, { ...(deptMap.get(k) ?? {}), [r.status]: r.n });
  }

  return (
    <>
      <PageHeader title={`Olá, ${session.user.name.split(" ")[0]}`} description="Resumo do que precisa de atenção." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {can(role, "applications:read") && <Stat label="Candidaturas novas" value={newApps} icon={Inbox} href="/admin/applications?status=new" />}
        {can(role, "contacts:read") && <Stat label="Contactos por ler" value={unread} icon={Mail} href="/admin/contacts" />}
        {(can(role, "interviews:manage") || can(role, "applications:read")) && (
          <Stat label="Entrevistas (14 dias)" value={upcoming.length} icon={CalendarClock} href="/admin/interviews" />
        )}
        {can(role, "emails:read") && <Stat label="Emails falhados (7 dias)" value={failed} icon={AlertTriangle} href="/admin/emails?status=failed" tone="warn" />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {can(role, "applications:read") && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Candidaturas por departamento</CardTitle>
            </CardHeader>
            <CardContent>
              {deptMap.size === 0 ? (
                <p className="text-sm text-muted-foreground">Sem candidaturas ativas.</p>
              ) : (
                <div className="space-y-3">
                  {[...deptMap.entries()].map(([name, counts]) => {
                    const total = Object.values(counts).reduce((a, b) => a + b, 0);
                    return (
                      <div key={name}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="font-medium">{name}</span>
                          <span className="tabular-nums text-muted-foreground">{total}</span>
                        </div>
                        <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                          {(["new", "reviewing", "interview", "accepted", "rejected"] as const).map(
                            (s) => counts[s] && <span key={s}>{counts[s]} {STATUS_LABEL[s].toLowerCase()}</span>,
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {(can(role, "interviews:manage") || can(role, "applications:read")) && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Próximas entrevistas</CardTitle>
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem entrevistas marcadas nos próximos 14 dias.</p>
              ) : (
                <ul className="divide-y">
                  {upcoming.slice(0, 8).map(({ s, a, d }) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <Link href={`/admin/applications/${a.id}`} className="min-w-0 truncate font-medium hover:underline">
                        {a.name}
                      </Link>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {d.code} · {dateTimeFmt(s.startsAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
