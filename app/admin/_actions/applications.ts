"use server";

import { revalidatePath } from "next/cache";
import { del } from "@vercel/blob";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { releaseFutureBookings } from "@/lib/applications";
import { sendEmail } from "@/lib/email/send";
import { applicationRemovedEmail } from "@/lib/email/messages";
import { env } from "@/lib/env";
import { fail, run, type ActionResult } from "../_lib/result";
import { isStatusKind, sendStatusEmail } from "../_lib/application-emails";

const uuid = z.uuid();
const statusSchema = z.enum(["new", "reviewing", "interview", "accepted", "rejected"]);

function refresh(id?: string) {
  revalidatePath("/admin/applications");
  revalidatePath("/admin");
  if (id) revalidatePath(`/admin/applications/${id}`);
}

export type EmailOutcome = "sent" | "skipped" | "failed" | "none";

/** Altera o estado de UM departamento numa candidatura e (opcionalmente) notifica o candidato. */
export async function setChoiceStatus(input: {
  applicationId: string;
  departmentId: string;
  status: z.infer<typeof statusSchema>;
  notify: boolean;
}): Promise<ActionResult<{ email: EmailOutcome; emailError?: string }>> {
  return run(async () => {
    await requirePermission("applications:write");
    const p = z
      .object({ applicationId: uuid, departmentId: uuid, status: statusSchema, notify: z.boolean() })
      .parse(input);

    const [app] = await db.select().from(schema.application).where(eq(schema.application.id, p.applicationId)).limit(1);
    if (!app) fail("Candidatura não encontrada.");

    const updated = await db
      .update(schema.applicationChoice)
      .set({ status: p.status })
      .where(
        and(
          eq(schema.applicationChoice.applicationId, p.applicationId),
          eq(schema.applicationChoice.departmentId, p.departmentId),
        ),
      )
      .returning({ d: schema.applicationChoice.departmentId });
    if (updated.length === 0) fail("O candidato não escolheu este departamento.");
    // uma reserva futura só faz sentido enquanto o estado for "entrevista": liberta o horário
    if (p.status !== "interview") await releaseFutureBookings([p.applicationId], p.departmentId);
    refresh(p.applicationId);

    if (!p.notify || !isStatusKind(p.status)) return { email: "none" as EmailOutcome };
    const res = await sendStatusEmail(app, p.departmentId, p.status);
    if (!res.ok) return { email: "failed" as EmailOutcome, emailError: res.error };
    return { email: (res.skipped ? "skipped" : "sent") as EmailOutcome };
  });
}

export async function saveNotes(input: { applicationId: string; notes: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("applications:write");
    const p = z.object({ applicationId: uuid, notes: z.string().max(10_000) }).parse(input);
    await db
      .update(schema.application)
      .set({ notes: p.notes.trim() || null })
      .where(eq(schema.application.id, p.applicationId));
    refresh(p.applicationId);
    return {};
  });
}

export async function archiveApplications(input: { ids: string[]; archived: boolean }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("applications:write");
    const p = z.object({ ids: z.array(uuid).min(1).max(500), archived: z.boolean() }).parse(input);
    await db
      .update(schema.application)
      .set({ archivedAt: p.archived ? new Date() : null })
      .where(inArray(schema.application.id, p.ids));
    if (p.archived) await releaseFutureBookings(p.ids); // candidaturas arquivadas não ocupam horários
    refresh();
    for (const id of p.ids.slice(0, 20)) revalidatePath(`/admin/applications/${id}`);
    return {};
  });
}

/** Arquiva todas as candidaturas (ativas) de um ciclo. */
export async function archiveCycle(input: { cycleId: string }): Promise<ActionResult<{ count: number }>> {
  return run(async () => {
    await requirePermission("applications:write");
    const p = z.object({ cycleId: uuid }).parse(input);
    const rows = await db
      .update(schema.application)
      .set({ archivedAt: new Date() })
      .where(and(eq(schema.application.cycleId, p.cycleId), isNull(schema.application.archivedAt)))
      .returning({ id: schema.application.id });
    await releaseFutureBookings(rows.map((r) => r.id));
    refresh();
    return { count: rows.length };
  });
}

async function deletePrivateBlob(path: string | null) {
  if (!path) return;
  try {
    await del(path, { token: env().BLOB_PRIVATE_READ_WRITE_TOKEN ?? env().BLOB_READ_WRITE_TOKEN });
  } catch (e) {
    console.error("[admin] falha ao apagar blob", path, e);
  }
}

/** Elimina candidaturas. Só envia email "removida" se `notify` for verdadeiro. */
export async function deleteApplication(input: { applicationId: string; notify: boolean }): Promise<ActionResult<{ email: EmailOutcome }>> {
  return run(async () => {
    await requirePermission("applications:delete");
    const p = z.object({ applicationId: uuid, notify: z.boolean() }).parse(input);
    const [app] = await db.select().from(schema.application).where(eq(schema.application.id, p.applicationId)).limit(1);
    if (!app) fail("Candidatura não encontrada.");

    // libertar entrevistas reservadas (a FK só limparia o applicationId; aqui limpamos também a sala/hora)
    await db
      .update(schema.interviewSlot)
      .set({ applicationId: null, meetUrl: null, bookedAt: null })
      .where(eq(schema.interviewSlot.applicationId, app.id));
    const answerFiles = await db
      .select({ path: schema.applicationAnswer.filePath })
      .from(schema.applicationAnswer)
      .where(eq(schema.applicationAnswer.applicationId, app.id));
    await db.delete(schema.application).where(eq(schema.application.id, app.id));
    await Promise.all([
      deletePrivateBlob(app.cvPath),
      deletePrivateBlob(app.letterPath),
      ...answerFiles.map((a) => deletePrivateBlob(a.path)),
    ]);

    // o email só sai depois de a candidatura estar mesmo apagada (nunca avisamos de algo que falhou)
    let email: EmailOutcome = "none";
    if (p.notify) {
      const locale = app.locale === "en" ? "en" : "pt";
      const msg = applicationRemovedEmail({ locale, name: app.name, ref: app.ref });
      const res = await sendEmail({ to: app.email, template: "application-removed", ...msg, dedupeKey: `removed:${app.id}` });
      email = res.ok ? "sent" : "failed";
    }
    refresh();
    return { email };
  });
}

/* ------------------------------ Ciclos ------------------------------ */

export async function createCycle(input: { name: string; active: boolean }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("applications:write");
    const p = z.object({ name: z.string().trim().min(2).max(60), active: z.boolean() }).parse(input);
    const [row] = await db.insert(schema.recruitmentCycle).values({ name: p.name, active: false }).returning();
    if (p.active) await setActive(row.id);
    refresh();
    return {};
  });
}

/** Um único UPDATE (atómico, sem transações no Neon-http): ativa `id` e desativa todos os outros. */
async function setActive(id: string) {
  const [exists] = await db.select({ id: schema.recruitmentCycle.id }).from(schema.recruitmentCycle).where(eq(schema.recruitmentCycle.id, id)).limit(1);
  if (!exists) fail("Ciclo não encontrado.");
  await db.update(schema.recruitmentCycle).set({ active: sql`(${schema.recruitmentCycle.id} = ${id})` });
}

export async function setActiveCycle(input: { cycleId: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("applications:write");
    const p = z.object({ cycleId: uuid }).parse(input);
    await setActive(p.cycleId);
    refresh();
    return {};
  });
}

export async function renameCycle(input: { cycleId: string; name: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("applications:write");
    const p = z.object({ cycleId: uuid, name: z.string().trim().min(2).max(60) }).parse(input);
    await db.update(schema.recruitmentCycle).set({ name: p.name }).where(eq(schema.recruitmentCycle.id, p.cycleId));
    refresh();
    return {};
  });
}
