import { and, count, isNull, lt, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { lisbonToDate, lisbonToday } from "@/lib/interviews/lisbon-time";
import { requirePage } from "../../_lib/guard";
import { getCompanies, getPartnerConfig, getUsers } from "./data";
import { PartnershipsProvider } from "./provider";
import { TabsNav } from "./tabs-nav";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function PartnershipsLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePage("partnerships:read");
  const [users, companies, tasks, overdue, needs, config] = await Promise.all([
    getUsers(),
    getCompanies(),
    db.select({ n: count() }).from(schema.partnerTask).where(isNull(schema.partnerTask.doneAt)),
    db
      .select({ n: count() })
      .from(schema.partnerTask)
      .where(and(isNull(schema.partnerTask.doneAt), lt(schema.partnerTask.dueAt, lisbonToDate(lisbonToday(), "00:00")))),
    db.select({ n: count() }).from(schema.partnerNeed).where(ne(schema.partnerNeed.status, "covered")),
    getPartnerConfig(),
  ]);
  return (
    <PartnershipsProvider
      canWrite={can(session.role, "partnerships:write")}
      meId={session.user.id}
      users={users}
      companies={companies.map((c) => ({ id: c.id, name: c.name }))}
      people={config.people}
      projects={config.projects}
    >
      <TabsNav counts={{ companies: companies.length, tasks: tasks[0]?.n ?? 0, needs: needs[0]?.n ?? 0, overdue: overdue[0]?.n ?? 0 }} />
      {children}
    </PartnershipsProvider>
  );
}
