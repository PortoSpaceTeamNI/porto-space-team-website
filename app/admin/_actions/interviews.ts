"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { fail, run, type ActionResult } from "../_lib/result";
import { addDays, lisbonToDate, weekdayOf } from "../_lib/time";

const uuid = z.uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

function refresh() {
  revalidatePath("/admin/interviews");
  revalidatePath("/admin");
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const fromMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Cria slots (um ou vários) e ignora os que já existem exatamente no mesmo início. */
async function insertSlots(departmentId: string, ranges: { start: Date; end: Date }[], userId: string) {
  if (ranges.length === 0) fail("Nenhum horário para criar.");
  if (ranges.length > 400) fail("Demasiados horários de uma só vez (máx. 400).");
  const [dept] = await db.select({ id: schema.department.id }).from(schema.department).where(eq(schema.department.id, departmentId)).limit(1);
  if (!dept) fail("Departamento não encontrado.");

  const min = ranges.reduce((a, r) => (r.start < a ? r.start : a), ranges[0].start);
  const max = ranges.reduce((a, r) => (r.start > a ? r.start : a), ranges[0].start);
  const existing = await db
    .select({ s: schema.interviewSlot.startsAt })
    .from(schema.interviewSlot)
    .where(
      and(
        eq(schema.interviewSlot.departmentId, departmentId),
        gte(schema.interviewSlot.startsAt, min),
        lte(schema.interviewSlot.startsAt, max),
      ),
    );
  const taken = new Set(existing.map((e) => e.s.getTime()));
  const fresh = ranges.filter((r) => !taken.has(r.start.getTime()));
  if (fresh.length) {
    await db.insert(schema.interviewSlot).values(
      fresh.map((r) => ({ departmentId, startsAt: r.start, endsAt: r.end, createdBy: userId })),
    );
  }
  return { created: fresh.length, skipped: ranges.length - fresh.length };
}

export async function createSlot(input: {
  departmentId: string;
  day: string;
  time: string;
  durationMin: number;
}): Promise<ActionResult<{ created: number; skipped: number }>> {
  return run(async () => {
    const me = await requirePermission("interviews:manage");
    const p = z
      .object({ departmentId: uuid, day, time, durationMin: z.number().int().min(10).max(240) })
      .parse(input);
    const start = lisbonToDate(p.day, p.time);
    if (start.getTime() < Date.now()) fail("Esse horário já passou.");
    const res = await insertSlots(p.departmentId, [{ start, end: new Date(start.getTime() + p.durationMin * 60_000) }], me.user.id);
    refresh();
    return res;
  });
}

/** Gerador em massa: intervalo de datas × janela horária × duração (× dias da semana). */
export async function createSlotsBulk(input: {
  departmentId: string;
  from: string;
  to: string;
  windowStart: string;
  windowEnd: string;
  durationMin: number;
  gapMin: number;
  weekdays: number[];
}): Promise<ActionResult<{ created: number; skipped: number }>> {
  return run(async () => {
    const me = await requirePermission("interviews:manage");
    const p = z
      .object({
        departmentId: uuid,
        from: day,
        to: day,
        windowStart: time,
        windowEnd: time,
        durationMin: z.number().int().min(10).max(240),
        gapMin: z.number().int().min(0).max(120),
        weekdays: z.array(z.number().int().min(0).max(6)).min(1),
      })
      .parse(input);
    if (p.to < p.from) fail("A data final é anterior à inicial.");
    const wStart = toMin(p.windowStart);
    const wEnd = toMin(p.windowEnd);
    if (wEnd <= wStart) fail("A hora de fim tem de ser depois da de início.");

    const ranges: { start: Date; end: Date }[] = [];
    let d = p.from;
    let guard = 0;
    while (d <= p.to && guard++ < 92) {
      if (p.weekdays.includes(weekdayOf(d))) {
        for (let m = wStart; m + p.durationMin <= wEnd; m += p.durationMin + p.gapMin) {
          const start = lisbonToDate(d, fromMin(m));
          if (start.getTime() > Date.now())
            ranges.push({ start, end: new Date(start.getTime() + p.durationMin * 60_000) });
        }
      }
      d = addDays(d, 1);
    }
    const res = await insertSlots(p.departmentId, ranges, me.user.id);
    refresh();
    return res;
  });
}

/** Apaga slots livres. Slots reservados têm de ser libertados primeiro. */
export async function deleteSlots(input: { ids: string[] }): Promise<ActionResult<{ deleted: number }>> {
  return run(async () => {
    await requirePermission("interviews:manage");
    const p = z.object({ ids: z.array(uuid).min(1).max(500) }).parse(input);
    let deleted = 0;
    for (const id of p.ids) {
      const rows = await db
        .delete(schema.interviewSlot)
        .where(and(eq(schema.interviewSlot.id, id), isNull(schema.interviewSlot.applicationId)))
        .returning({ id: schema.interviewSlot.id });
      deleted += rows.length;
    }
    refresh();
    return { deleted };
  });
}

/** Liberta uma reserva (o slot volta a ficar disponível). */
export async function releaseBooking(input: { slotId: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("interviews:manage");
    const p = z.object({ slotId: uuid }).parse(input);
    await db
      .update(schema.interviewSlot)
      .set({ applicationId: null, meetUrl: null, bookedAt: null })
      .where(eq(schema.interviewSlot.id, p.slotId));
    refresh();
    return {};
  });
}
