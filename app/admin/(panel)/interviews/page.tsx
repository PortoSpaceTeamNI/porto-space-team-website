import { notFound } from "next/navigation";
import { and, asc, eq, gte, isNotNull, lt, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { addDays, isDay, lisbonToDate, lisbonToday, mondayOf } from "@/lib/interviews/lisbon-time";
import { nowMs } from "../../_lib/time";
import { PageHeader } from "../../_components/page-header";
import { InterviewsView } from "./interviews-view";
import type { SlotRow } from "./shared";

export const metadata = { title: "Entrevistas" };

const DAY = 86_400_000;

export default async function InterviewsPage({ searchParams }: { searchParams: Promise<{ dept?: string; week?: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "interviews:manage")) notFound();
  const sp = await searchParams;

  const departments = await db.select().from(schema.department).orderBy(asc(schema.department.position));
  const dept = departments.find((d) => d.id === sp.dept)?.id ?? "all";
  const week = mondayOf(sp.week && isDay(sp.week) ? sp.week : lisbonToday());
  const now = nowMs();

  const deptFilter = dept === "all" ? undefined : eq(schema.interviewSlot.departmentId, dept);
  // janela do planeador: semana anterior (para copiar/pré-visualizar) até 90 dias à frente
  const lo = lisbonToDate(addDays(week, -7), "00:00");
  const hi = lisbonToDate(addDays(week, 90), "00:00");
  // agenda: entrevistas reservadas desde há 30 dias até daqui a 120 dias
  const agendaLo = new Date(now - 30 * DAY);
  const agendaHi = new Date(now + 120 * DAY);

  const select = { s: schema.interviewSlot, a: schema.application };
  const [planner, agenda] = await Promise.all([
    db
      .select(select)
      .from(schema.interviewSlot)
      .leftJoin(schema.application, eq(schema.application.id, schema.interviewSlot.applicationId))
      .where(and(deptFilter, gte(schema.interviewSlot.startsAt, lo), lt(schema.interviewSlot.startsAt, hi)))
      .orderBy(asc(schema.interviewSlot.startsAt))
      .limit(3000),
    db
      .select(select)
      .from(schema.interviewSlot)
      .innerJoin(schema.application, eq(schema.application.id, schema.interviewSlot.applicationId))
      .where(and(deptFilter, isNotNull(schema.interviewSlot.applicationId), gte(schema.interviewSlot.startsAt, agendaLo), lte(schema.interviewSlot.startsAt, agendaHi)))
      .orderBy(asc(schema.interviewSlot.startsAt))
      .limit(1000),
  ]);

  const toRow = ({ s, a }: (typeof planner)[number]): SlotRow => ({
    id: s.id,
    departmentId: s.departmentId,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
    meetUrl: s.meetUrl,
    booking: a ? { applicationId: a.id, name: a.name, email: a.email } : null,
  });

  return (
    <>
      <PageHeader
        title="Entrevistas"
        description="Planeia a disponibilidade de cada departamento e acompanha as entrevistas marcadas. Os candidatos só vêem horários do departamento para o qual foram convidados. Horas em Lisboa."
      />
      <InterviewsView
        departments={departments.map((d) => ({ id: d.id, name: d.name.pt, code: d.code }))}
        dept={dept}
        week={week}
        slots={planner.map(toRow)}
        agenda={agenda.map(toRow)}
      />
    </>
  );
}
