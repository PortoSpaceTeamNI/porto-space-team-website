import Link from "next/link";
import { FileText, KanbanSquare } from "lucide-react";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { and, asc, count, desc, eq, exists, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { PageHeader } from "../../_components/page-header";
import { getRecruitmentOpen } from "@/lib/data";
import { RecruitmentSwitch } from "./recruitment-switch";
import { ApplicationsView, type AppRow } from "./applications-view";

export const metadata = { title: "Candidaturas" };

type SP = { q?: string; dept?: string; status?: string; cycle?: string; pref?: string; tab?: string };

const STATUSES = ["new", "reviewing", "interview", "accepted", "rejected"] as const;

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await getSession();
  if (!session || !can(session.role, "applications:read")) notFound();
  const sp = await searchParams;
  const archived = sp.tab === "archive";

  const conds = [archived ? isNotNull(schema.application.archivedAt) : isNull(schema.application.archivedAt)];
  const uuidRe = /^[0-9a-f-]{36}$/i;

  if (sp.q?.trim()) {
    const like = `%${sp.q.trim().replace(/[%_]/g, "\\$&")}%`;
    conds.push(
      or(
        ilike(schema.application.name, like),
        ilike(schema.application.email, like),
        ilike(schema.application.ref, like),
        ilike(schema.application.course, like),
      )!,
    );
  }
  if (sp.cycle === "none") conds.push(isNull(schema.application.cycleId));
  else if (sp.cycle && uuidRe.test(sp.cycle)) conds.push(eq(schema.application.cycleId, sp.cycle));

  const choiceConds = [eq(schema.applicationChoice.applicationId, schema.application.id)];
  if (sp.dept && uuidRe.test(sp.dept)) choiceConds.push(eq(schema.applicationChoice.departmentId, sp.dept));
  if (sp.status && (STATUSES as readonly string[]).includes(sp.status))
    choiceConds.push(eq(schema.applicationChoice.status, sp.status as (typeof STATUSES)[number]));
  if (sp.pref && /^[1-3]$/.test(sp.pref)) choiceConds.push(eq(schema.applicationChoice.preference, Number(sp.pref)));
  if (choiceConds.length > 1)
    conds.push(
      exists(db.select({ x: sql`1` }).from(schema.applicationChoice).where(and(...choiceConds))),
    );

  const [apps, departments, cycles, activeCounts] = await Promise.all([
    db
      .select()
      .from(schema.application)
      .where(and(...conds))
      .orderBy(desc(schema.application.createdAt))
      .limit(300),
    db.select().from(schema.department).orderBy(asc(schema.department.position)),
    db.select().from(schema.recruitmentCycle).orderBy(desc(schema.recruitmentCycle.createdAt)),
    db
      .select({ cycleId: schema.application.cycleId, n: count() })
      .from(schema.application)
      .where(isNull(schema.application.archivedAt))
      .groupBy(schema.application.cycleId),
  ]);

  const recruitmentOpen = await getRecruitmentOpen();
  const choices = apps.length
    ? await db
        .select()
        .from(schema.applicationChoice)
        .where(inArray(schema.applicationChoice.applicationId, apps.map((a) => a.id)))
        .orderBy(asc(schema.applicationChoice.preference))
    : [];
  const deptById = new Map(departments.map((d) => [d.id, d]));
  const cycleById = new Map(cycles.map((c) => [c.id, c]));

  const rows: AppRow[] = apps.map((a) => ({
    id: a.id,
    ref: a.ref,
    name: a.name,
    email: a.email,
    course: a.course,
    yearOfStudy: a.yearOfStudy,
    cycle: a.cycleId ? (cycleById.get(a.cycleId)?.name ?? null) : null,
    createdAt: a.createdAt.toISOString(),
    choices: choices
      .filter((c) => c.applicationId === a.id)
      .map((c) => ({
        departmentId: c.departmentId,
        code: deptById.get(c.departmentId)?.code ?? "?",
        name: deptById.get(c.departmentId)?.name.pt ?? "?",
        preference: c.preference,
        status: c.status,
      })),
  }));

  return (
    <>
      <PageHeader title="Candidaturas" description="Cada departamento avalia à parte; as escolhas aparecem por ordem de preferência."
        actions={
          <>
            <Button asChild variant="outline"><Link href="/admin/applications/board"><KanbanSquare /> Quadro por fases</Link></Button>
            <Button asChild variant="outline"><Link href="/admin/applications/departments"><FileText /> Editar departamentos e vagas</Link></Button>
            <RecruitmentSwitch open={recruitmentOpen} canWrite={can(session.role, "applications:write")} />
          </>
        }
      />
      <ApplicationsView
        rows={rows}
        departments={departments.map((d) => ({ id: d.id, label: d.name.pt }))}
        cycles={cycles.map((c) => ({
          id: c.id,
          name: c.name,
          active: c.active,
          activeApplications: activeCounts.find((x) => x.cycleId === c.id)?.n ?? 0,
        }))}
        canWrite={can(session.role, "applications:write")}
        filters={{ q: sp.q ?? "", dept: sp.dept ?? "", status: sp.status ?? "", cycle: sp.cycle ?? "", pref: sp.pref ?? "", tab: archived ? "archive" : "active" }}
      />
    </>
  );
}
