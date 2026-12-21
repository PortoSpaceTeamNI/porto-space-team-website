"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { and, eq, gte, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { sendEmail } from "@/lib/email/send";
import { interviewCancelledEmail } from "@/lib/email/messages";
import { formatWhen } from "@/lib/applications-shared";
import { addDays, isDay, lisbonDayKey, lisbonToDate, mondayOf } from "@/lib/interviews/lisbon-time";
import { generateSlots, partitionConflicts, shiftSlotsByWeeks, type Range } from "@/lib/interviews/slots";
import { fail, run, type ActionResult } from "../_lib/result";

const uuid = z.uuid();
const day = z.string().refine(isDay, "Data inválida");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const durationMin = z.number().int().min(10).max(240);

function refresh() {
  revalidatePath("/admin/interviews");
  revalidatePath("/admin");
}

export type CreateResult = {
  created: number;
  /** já existiam exatamente iguais */
  duplicates: number;
  /** sobrepõem-se a horários existentes */
  conflicts: number;
  past: number;
  nonexistent: number;
};

/**
 * Cria horários num departamento. Ignora (e conta) os que já passaram, os duplicados
 * e os que se sobrepõem a horários existentes. Nunca sobrepõe: [a,b) vs [c,d) só se tocam se a<d && c<b.
 */
async function insertSlots(departmentId: string, ranges: Range[], userId: string, extra: { past?: number; nonexistent?: number } = {}): Promise<CreateResult> {
  const past = extra.past ?? 0;
  const nonexistent = extra.nonexistent ?? 0;
  const base = { created: 0, duplicates: 0, conflicts: 0, past, nonexistent };
  if (ranges.length === 0) return base;

  const [dept] = await db.select({ id: schema.department.id }).from(schema.department).where(eq(schema.department.id, departmentId)).limit(1);
  if (!dept) fail("Departamento não encontrado.");

  const min = ranges.reduce((a, r) => Math.min(a, r.start.getTime()), Infinity);
  const max = ranges.reduce((a, r) => Math.max(a, r.end.getTime()), -Infinity);
  const existing = await db
    .select({ s: schema.interviewSlot.startsAt, e: schema.interviewSlot.endsAt })
    .from(schema.interviewSlot)
    .where(
      and(
        eq(schema.interviewSlot.departmentId, departmentId),
        // qualquer horário que possa tocar a janela [min,max)
        gte(schema.interviewSlot.endsAt, new Date(min)),
        lte(schema.interviewSlot.startsAt, new Date(max)),
      ),
    );
  const { fresh, conflicts, duplicates } = partitionConflicts(
    ranges,
    existing.map((x) => ({ start: x.s, end: x.e })),
  );
  if (fresh.length) {
    await db.insert(schema.interviewSlot).values(fresh.map((r) => ({ departmentId, startsAt: r.start, endsAt: r.end, createdBy: userId })));
  }
  return { created: fresh.length, duplicates, conflicts: conflicts.length - duplicates, past, nonexistent };
}

export async function createSlot(input: {
  departmentId: string;
  day: string;
  time: string;
  durationMin: number;
}): Promise<ActionResult<CreateResult>> {
  return run(async () => {
    const me = await requirePermission("interviews:manage");
    const p = z.object({ departmentId: uuid, day, time, durationMin }).parse(input);
    const start = lisbonToDate(p.day, p.time);
    if (lisbonDayKey(start) !== p.day) fail("Essa hora não existe nesse dia (mudança de hora).");
    if (start.getTime() < Date.now()) fail("Esse horário já passou.");
    const res = await insertSlots(p.departmentId, [{ start, end: new Date(start.getTime() + p.durationMin * 60_000) }], me.user.id);
    refresh();
    return res;
  });
}

/** Gerador em massa: intervalo de datas × dias da semana × janela horária × duração × intervalo. */
export async function createSlotsBulk(input: {
  departmentId: string;
  from: string;
  to: string;
  windowStart: string;
  windowEnd: string;
  durationMin: number;
  gapMin: number;
  weekdays: number[];
}): Promise<ActionResult<CreateResult>> {
  return run(async () => {
    const me = await requirePermission("interviews:manage");
    const p = z
      .object({
        departmentId: uuid,
        from: day,
        to: day,
        windowStart: time,
        windowEnd: time,
        durationMin,
        gapMin: z.number().int().min(0).max(120),
        weekdays: z.array(z.number().int().min(0).max(6)).min(1),
      })
      .parse(input);
    const gen = generateSlots(p);
    if (!gen.ok) fail(gen.error);
    const res = await insertSlots(p.departmentId, gen.ranges, me.user.id, { past: gen.past, nonexistent: gen.nonexistent });
    refresh();
    return res;
  });
}

/** Copia os horários (todos, como livres) de uma semana para outra, mantendo dia da semana e hora local. */
export async function copyWeek(input: { departmentId: string; fromWeek: string; toWeek: string }): Promise<ActionResult<CreateResult & { source: number }>> {
  return run(async () => {
    const me = await requirePermission("interviews:manage");
    const p = z.object({ departmentId: uuid, fromWeek: day, toWeek: day }).parse(input);
    const from = mondayOf(p.fromWeek);
    const to = mondayOf(p.toWeek);
    const weeks = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (7 * 86_400_000));
    if (weeks === 0) fail("Escolhe uma semana de destino diferente.");

    // [segunda 00:00, segunda seguinte 00:00) em hora de Lisboa
    const lo = lisbonToDate(from, "00:00");
    const hi = lisbonToDate(addDays(from, 7), "00:00");
    const src = await db
      .select({ s: schema.interviewSlot.startsAt, e: schema.interviewSlot.endsAt })
      .from(schema.interviewSlot)
      .where(and(eq(schema.interviewSlot.departmentId, p.departmentId), gte(schema.interviewSlot.startsAt, lo), lte(schema.interviewSlot.startsAt, new Date(hi.getTime() - 1))));
    if (src.length === 0) fail("A semana de origem não tem horários.");

    const { shifted, nonexistent } = shiftSlotsByWeeks(src.map((x) => ({ start: x.s, end: x.e })), weeks);
    const now = Date.now();
    const future = shifted.filter((r) => r.start.getTime() > now);
    const res = await insertSlots(p.departmentId, future, me.user.id, { past: shifted.length - future.length, nonexistent });
    refresh();
    return { ...res, source: src.length };
  });
}

/** Apaga horários livres. Horários reservados têm de ser libertados primeiro (nunca são apagados aqui). */
export async function deleteSlots(input: { ids: string[] }): Promise<ActionResult<{ deleted: number }>> {
  return run(async () => {
    await requirePermission("interviews:manage");
    const p = z.object({ ids: z.array(uuid).min(1).max(500) }).parse(input);
    const rows = await db
      .delete(schema.interviewSlot)
      .where(and(inArray(schema.interviewSlot.id, p.ids), isNull(schema.interviewSlot.applicationId)))
      .returning({ id: schema.interviewSlot.id });
    refresh();
    return { deleted: rows.length };
  });
}

/** Liberta uma reserva (o horário volta a ficar disponível) e, se `notify`, avisa o candidato. */
export async function releaseBooking(input: { slotId: string; notify: boolean }): Promise<ActionResult<{ email: "sent" | "none" }>> {
  return run(async () => {
    await requirePermission("interviews:manage");
    const p = z.object({ slotId: uuid, notify: z.boolean() }).parse(input);

    const [row] = await db
      .select({ s: schema.interviewSlot, a: schema.application, d: schema.department })
      .from(schema.interviewSlot)
      .innerJoin(schema.application, eq(schema.application.id, schema.interviewSlot.applicationId))
      .innerJoin(schema.department, eq(schema.department.id, schema.interviewSlot.departmentId))
      .where(eq(schema.interviewSlot.id, p.slotId))
      .limit(1);
    if (!row) fail("Este horário não tem nenhuma reserva.");

    const released = await db
      .update(schema.interviewSlot)
      .set({ applicationId: null, meetUrl: null, bookedAt: null })
      .where(and(eq(schema.interviewSlot.id, p.slotId), eq(schema.interviewSlot.applicationId, row.a.id)))
      .returning({ id: schema.interviewSlot.id });
    if (released.length === 0) fail("A reserva já tinha sido alterada. Atualiza a página.");

    let email: "sent" | "none" = "none";
    if (p.notify) {
      const { s, a, d } = row;
      const loc = a.locale === "en" ? "en" : "pt";
      const msg = interviewCancelledEmail({
        locale: loc,
        name: a.name,
        ref: a.ref,
        department: d.name[loc] ?? d.name.pt,
        when: formatWhen(s.startsAt.toISOString(), loc),
        byTeam: true,
      });
      email = "sent";
      after(async () => {
        await sendEmail({
          to: a.email,
          template: "interview-released",
          ...msg,
          dedupeKey: `interview-released:${s.id}:${s.bookedAt?.getTime() ?? 0}`,
          applicationId: a.id,
        });
      });
    }
    refresh();
    revalidatePath(`/admin/applications/${row.a.id}`);
    return { email };
  });
}

/** Acrescenta uma nota datada às notas da candidatura (visível também na página da candidatura). */
export async function addInterviewNote(input: { slotId: string; text: string }): Promise<ActionResult> {
  return run(async () => {
    const me = await requirePermission("applications:write");
    const p = z.object({ slotId: uuid, text: z.string().trim().min(1).max(1000) }).parse(input);
    const [row] = await db
      .select({ s: schema.interviewSlot, a: schema.application, d: schema.department })
      .from(schema.interviewSlot)
      .innerJoin(schema.application, eq(schema.application.id, schema.interviewSlot.applicationId))
      .innerJoin(schema.department, eq(schema.department.id, schema.interviewSlot.departmentId))
      .where(and(eq(schema.interviewSlot.id, p.slotId), isNotNull(schema.interviewSlot.applicationId)))
      .limit(1);
    if (!row) fail("Este horário não tem nenhuma reserva.");
    const line = `[Entrevista ${row.d.code} · ${formatWhen(row.s.startsAt.toISOString(), "pt")} · ${me.user.name ?? me.user.email}] ${p.text}`;
    const notes = row.a.notes ? `${row.a.notes}\n${line}` : line;
    if (notes.length > 10_000) fail("As notas desta candidatura estão cheias.");
    await db.update(schema.application).set({ notes }).where(eq(schema.application.id, row.a.id));
    refresh();
    revalidatePath(`/admin/applications/${row.a.id}`);
    return {};
  });
}
