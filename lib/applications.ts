import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { type ApplicationView, type SlotDTO } from "@/lib/applications-shared";
import { MIN_BOOK_LEAD_MS, canChangeBooking, isBookable, overlaps } from "@/lib/interviews/rules";

export {
  MAX_CHOICES,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  CHANGE_CUTOFF_MS,
  TIMEZONE,
  formatWhen,
} from "@/lib/applications-shared";

type Locale = "pt" | "en";
const loc = (v: { pt: string; en: string }, l: Locale) => v[l] ?? v.pt;

/** `APP-<base36 time>-<8 hex>` */
export function generateRef(): string {
  return `APP-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

/** Sala Jitsi única e difícil de adivinhar. */
export function generateMeetUrl(departmentSlug: string): string {
  const slug = departmentSlug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "dept";
  return `https://meet.jit.si/pst-${slug}-${randomBytes(6).toString("hex")}`;
}

export async function getActiveCycle() {
  const [cycle] = await db.select().from(schema.recruitmentCycle).where(eq(schema.recruitmentCycle.active, true)).limit(1);
  return cycle ?? null;
}

/** Candidatura por ref + email (case-insensitive). Ambos são obrigatórios: impede enumerar refs. */
export async function findApplication(ref: string, email: string) {
  const [row] = await db
    .select()
    .from(schema.application)
    .where(
      and(
        eq(schema.application.ref, ref.trim().toUpperCase()),
        sql`lower(${schema.application.email}) = ${email.trim().toLowerCase()}`,
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Vista completa para o candidato: escolhas por ordem de preferência, slots livres e reservas. */
export async function getApplicationView(ref: string, email: string, locale: Locale): Promise<ApplicationView | null> {
  const app = await findApplication(ref, email);
  if (!app) return null;

  const choices = await db
    .select({
      departmentId: schema.applicationChoice.departmentId,
      preference: schema.applicationChoice.preference,
      status: schema.applicationChoice.status,
      slug: schema.department.slug,
      code: schema.department.code,
      name: schema.department.name,
    })
    .from(schema.applicationChoice)
    .innerJoin(schema.department, eq(schema.department.id, schema.applicationChoice.departmentId))
    .where(eq(schema.applicationChoice.applicationId, app.id))
    .orderBy(asc(schema.applicationChoice.preference));

  const interviewDepts = choices.filter((c) => c.status === "interview").map((c) => c.departmentId);

  const [booked, free] = await Promise.all([
    db.select().from(schema.interviewSlot).where(eq(schema.interviewSlot.applicationId, app.id)),
    interviewDepts.length
      ? db
          .select()
          .from(schema.interviewSlot)
          .where(
            and(
              inArray(schema.interviewSlot.departmentId, interviewDepts),
              isNull(schema.interviewSlot.applicationId),
              gt(schema.interviewSlot.startsAt, new Date(Date.now() + MIN_BOOK_LEAD_MS)),
            ),
          )
          .orderBy(asc(schema.interviewSlot.startsAt))
          .limit(500)
      : Promise.resolve([]),
  ]);

  const now = Date.now();
  return {
    ref: app.ref,
    email: app.email,
    name: app.name,
    createdAt: app.createdAt.toISOString(),
    archived: !!app.archivedAt,
    choices: choices.map((c) => {
      const b = booked.find((s) => s.departmentId === c.departmentId);
      const slots: SlotDTO[] = free
        .filter((s) => s.departmentId === c.departmentId)
        .map((s) => ({ id: s.id, startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString() }));
      return {
        departmentId: c.departmentId,
        slug: c.slug,
        code: c.code,
        name: loc(c.name, locale),
        preference: c.preference,
        status: c.status,
        slots,
        booking: b
          ? {
              slotId: b.id,
              startsAt: b.startsAt.toISOString(),
              endsAt: b.endsAt.toISOString(),
              meetUrl: b.meetUrl,
              canChange: canChangeBooking(b.startsAt, now),
              ended: b.endsAt.getTime() <= now,
            }
          : null,
      };
    }),
  };
}

export type BookResult =
  | { ok: true; slot: typeof schema.interviewSlot.$inferSelect; replacedSlotId?: string }
  | { ok: false; code: "notFound" | "notInterview" | "slotTaken" | "tooLate" | "alreadyBooked" | "archived" | "overlap" };

/**
 * Reserva atómica de um slot. Se já existir reserva neste departamento e ainda for
 * alterável (≥24h), é libertada e substituída (restaurada se o novo slot falhar).
 */
export async function bookInterviewSlot(opts: {
  applicationId: string;
  departmentId: string;
  departmentSlug: string;
  slotId: string;
}): Promise<BookResult> {
  const { applicationId, departmentId, slotId } = opts;

  const [appRow] = await db
    .select({ archivedAt: schema.application.archivedAt })
    .from(schema.application)
    .where(eq(schema.application.id, applicationId))
    .limit(1);
  if (!appRow) return { ok: false, code: "notFound" };
  if (appRow.archivedAt) return { ok: false, code: "archived" };

  const [choice] = await db
    .select({ status: schema.applicationChoice.status })
    .from(schema.applicationChoice)
    .where(and(eq(schema.applicationChoice.applicationId, applicationId), eq(schema.applicationChoice.departmentId, departmentId)))
    .limit(1);
  if (!choice) return { ok: false, code: "notFound" };
  if (choice.status !== "interview") return { ok: false, code: "notInterview" };

  // o horário tem de existir, ser deste departamento, estar livre e dar antecedência mínima
  const [target] = await db
    .select()
    .from(schema.interviewSlot)
    .where(and(eq(schema.interviewSlot.id, slotId), eq(schema.interviewSlot.departmentId, departmentId)))
    .limit(1);
  if (!target) return { ok: false, code: "notFound" };
  if (target.applicationId || !isBookable(target.startsAt)) return { ok: false, code: "slotTaken" };

  const mine = await db.select().from(schema.interviewSlot).where(eq(schema.interviewSlot.applicationId, applicationId));
  const existing = mine.find((s) => s.departmentId === departmentId);
  if (existing) {
    if (existing.id === slotId) return { ok: false, code: "alreadyBooked" };
    if (!canChangeBooking(existing.startsAt)) return { ok: false, code: "tooLate" };
  }
  // a mesma pessoa não pode ter duas entrevistas ao mesmo tempo (noutro departamento)
  const clash = mine.some(
    (s) =>
      s.departmentId !== departmentId &&
      overlaps(target.startsAt.getTime(), target.endsAt.getTime(), s.startsAt.getTime(), s.endsAt.getTime()),
  );
  if (clash) return { ok: false, code: "overlap" };
  if (existing) await releaseSlot(existing.id, applicationId);

  const attempt = async () =>
    db
      .update(schema.interviewSlot)
      .set({ applicationId, meetUrl: generateMeetUrl(opts.departmentSlug), bookedAt: new Date() })
      .where(
        and(
          eq(schema.interviewSlot.id, slotId),
          eq(schema.interviewSlot.departmentId, departmentId),
          isNull(schema.interviewSlot.applicationId),
          gt(schema.interviewSlot.startsAt, new Date(Date.now() + MIN_BOOK_LEAD_MS)),
        ),
      )
      .returning();

  let rows: Awaited<ReturnType<typeof attempt>> = [];
  try {
    rows = await attempt();
  } catch (e) {
    // violação do índice único (application_id, department_id): reserva em simultâneo
    if (!isUniqueViolation(e)) throw e;
    await restore(existing, applicationId);
    return { ok: false, code: "alreadyBooked" };
  }
  if (!rows[0]) {
    await restore(existing, applicationId);
    return { ok: false, code: "slotTaken" };
  }
  return { ok: true, slot: rows[0], replacedSlotId: existing?.id };
}

export type CancelResult = { ok: true; slot: typeof schema.interviewSlot.$inferSelect } | { ok: false; code: "notFound" | "tooLate" };

/** Cancela uma reserva (libertando o slot) até 24h antes. */
export async function cancelInterviewSlot(opts: { applicationId: string; departmentId: string }): Promise<CancelResult> {
  const [slot] = await db
    .select()
    .from(schema.interviewSlot)
    .where(and(eq(schema.interviewSlot.applicationId, opts.applicationId), eq(schema.interviewSlot.departmentId, opts.departmentId)))
    .limit(1);
  if (!slot) return { ok: false, code: "notFound" };
  if (!canChangeBooking(slot.startsAt)) return { ok: false, code: "tooLate" };
  await releaseSlot(slot.id, opts.applicationId);
  return { ok: true, slot };
}

/** Liberta TODAS as reservas futuras de uma candidatura (opcionalmente só de um departamento). */
export async function releaseFutureBookings(applicationIds: string[], departmentId?: string) {
  if (applicationIds.length === 0) return 0;
  const rows = await db
    .update(schema.interviewSlot)
    .set({ applicationId: null, meetUrl: null, bookedAt: null })
    .where(
      and(
        inArray(schema.interviewSlot.applicationId, applicationIds),
        gt(schema.interviewSlot.startsAt, new Date()),
        departmentId ? eq(schema.interviewSlot.departmentId, departmentId) : undefined,
      ),
    )
    .returning({ id: schema.interviewSlot.id });
  return rows.length;
}

async function releaseSlot(slotId: string, applicationId: string) {
  await db
    .update(schema.interviewSlot)
    .set({ applicationId: null, meetUrl: null, bookedAt: null })
    .where(and(eq(schema.interviewSlot.id, slotId), eq(schema.interviewSlot.applicationId, applicationId)));
}

async function restore(prev: typeof schema.interviewSlot.$inferSelect | undefined, applicationId: string) {
  if (!prev) return;
  await db
    .update(schema.interviewSlot)
    .set({ applicationId, meetUrl: prev.meetUrl, bookedAt: prev.bookedAt })
    .where(and(eq(schema.interviewSlot.id, prev.id), isNull(schema.interviewSlot.applicationId)))
    .catch(() => {});
}

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}
