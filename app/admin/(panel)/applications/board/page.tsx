import Link from "next/link";
import { List } from "lucide-react";
import { notFound } from "next/navigation";
import { and, asc, desc, gt, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { getSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { PageHeader } from "../../../_components/page-header";
import { Board, type BoardApp } from "./board";

export const metadata = { title: "Candidaturas · Quadro" };
export const dynamic = "force-dynamic";

export default async function BoardPage() {
  const session = await getSession();
  if (!session || !can(session.role, "applications:read")) notFound();

  const [apps, departments, cycles, freeSlots] = await Promise.all([
    db.select().from(schema.application).where(isNull(schema.application.archivedAt)).orderBy(desc(schema.application.createdAt)).limit(500),
    db.select().from(schema.department).orderBy(asc(schema.department.position)),
    db.select().from(schema.recruitmentCycle).orderBy(desc(schema.recruitmentCycle.createdAt)),
    db
      .select({ departmentId: schema.interviewSlot.departmentId })
      .from(schema.interviewSlot)
      .where(and(isNull(schema.interviewSlot.applicationId), gt(schema.interviewSlot.startsAt, new Date()))),
  ]);
  const ids = apps.map((a) => a.id);
  const [choices, booked] = ids.length
    ? await Promise.all([
        db.select().from(schema.applicationChoice).where(inArray(schema.applicationChoice.applicationId, ids)).orderBy(asc(schema.applicationChoice.preference)),
        db
          .select({ applicationId: schema.interviewSlot.applicationId, departmentId: schema.interviewSlot.departmentId, startsAt: schema.interviewSlot.startsAt })
          .from(schema.interviewSlot)
          .where(and(isNotNull(schema.interviewSlot.applicationId), inArray(schema.interviewSlot.applicationId, ids))),
      ])
    : [[], []];

  const dept = new Map(departments.map((d) => [d.id, d]));
  const cycle = new Map(cycles.map((c) => [c.id, c.name]));
  const free: Record<string, number> = {};
  for (const s of freeSlots) free[s.departmentId] = (free[s.departmentId] ?? 0) + 1;

  const rows: BoardApp[] = apps.map((a) => ({
    id: a.id,
    name: a.name,
    course: a.course,
    yearOfStudy: a.yearOfStudy,
    cycleId: a.cycleId,
    createdAt: a.createdAt.toISOString(),
    choices: choices
      .filter((c) => c.applicationId === a.id)
      .map((c) => ({
        departmentId: c.departmentId,
        code: dept.get(c.departmentId)?.code ?? "?",
        name: dept.get(c.departmentId)?.name.pt ?? "?",
        preference: c.preference,
        status: c.status,
        interviewAt: booked.find((b) => b.applicationId === a.id && b.departmentId === c.departmentId)?.startsAt.toISOString() ?? null,
      })),
  }));

  return (
    <>
      <PageHeader
        title="Candidaturas · Quadro"
        description="As candidaturas por fase. Arrasta um cartão (ou usa «Mover») para mudar de fase; se o candidato escolheu vários departamentos, escolhes qual antes de enviar."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/applications"><List /> Ver lista</Link>
          </Button>
        }
      />
      <Board
        apps={rows}
        departments={departments.map((d) => ({ id: d.id, label: d.name.pt }))}
        cycles={cycles.map((c) => ({ id: c.id, name: cycle.get(c.id) ?? c.name, active: c.active }))}
        freeSlots={free}
        canWrite={can(session.role, "applications:write")}
      />
    </>
  );
}
