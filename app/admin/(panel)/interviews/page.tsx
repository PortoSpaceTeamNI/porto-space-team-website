import { notFound } from "next/navigation";
import { and, asc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { nowMs } from "../../_lib/time";
import { PageHeader } from "../../_components/page-header";
import { InterviewsView, type SlotRow } from "./interviews-view";

export const metadata = { title: "Entrevistas" };

export default async function InterviewsPage({ searchParams }: { searchParams: Promise<{ dept?: string; past?: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "interviews:manage")) notFound();
  const sp = await searchParams;

  const departments = await db.select().from(schema.department).orderBy(asc(schema.department.position));
  const current = departments.find((d) => d.id === sp.dept) ?? departments[0];

  let slots: SlotRow[] = [];
  if (current) {
    const since = new Date(nowMs() - (sp.past ? 90 : 0.5) * 24 * 3600 * 1000);
    const rows = await db
      .select({ s: schema.interviewSlot, a: schema.application })
      .from(schema.interviewSlot)
      .leftJoin(schema.application, eq(schema.application.id, schema.interviewSlot.applicationId))
      .where(and(eq(schema.interviewSlot.departmentId, current.id), gte(schema.interviewSlot.startsAt, since)))
      .orderBy(asc(schema.interviewSlot.startsAt))
      .limit(1500);
    slots = rows.map(({ s, a }) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      meetUrl: s.meetUrl,
      booking: a ? { applicationId: a.id, name: a.name, email: a.email } : null,
    }));
  }

  return (
    <>
      <PageHeader title="Entrevistas" description="Cada departamento tem a sua própria disponibilidade. Os candidatos só vêem os horários do departamento para o qual foram convidados." />
      <InterviewsView
        departments={departments.map((d) => ({ id: d.id, name: d.name.pt }))}
        currentId={current?.id ?? null}
        slots={slots}
        showPast={!!sp.past}
      />
    </>
  );
}
