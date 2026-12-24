"use server";

import { revalidatePath } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { sendEmail } from "@/lib/email/send";
import { drainOutbox } from "@/lib/email/outbox";
import { drainNewsletterQueue } from "@/lib/newsletter-queue";
import { accessApprovedEmail, applicationReceivedEmail, applicationRemovedEmail } from "@/lib/email/messages";
import { fail, run, type ActionResult } from "../_lib/result";
import { sendStatusEmail } from "../_lib/application-emails";
import type { StatusKind } from "@/lib/email/messages";

/**
 * Reenvia um email a partir do registo. Só é possível quando o conteúdo se consegue
 * regenerar a partir de dados atuais (candidaturas e acesso aprovado).
 */
export async function resendEmail(input: { logId: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("emails:read");
    await requirePermission("applications:write");
    const { logId } = z.object({ logId: z.uuid() }).parse(input);
    const [log] = await db.select().from(schema.emailLog).where(eq(schema.emailLog.id, logId)).limit(1);
    if (!log) fail("Registo não encontrado.");

    if (log.template === "access-approved") {
      await requirePermission("users:manage");
      const [u] = await db.select().from(schema.user).where(eq(schema.user.email, log.to)).limit(1);
      if (!u) fail("Utilizador já não existe.");
      const msg = accessApprovedEmail({ name: u.name });
      const res = await sendEmail({ to: u.email, template: "access-approved", ...msg });
      if (!res.ok) fail(`Falhou novamente: ${res.error}`);
      revalidatePath("/admin/emails");
      return {};
    }

    if (!log.applicationId) fail("Este tipo de email não pode ser regenerado (a candidatura já não existe ou não é de candidaturas).");
    const [app] = await db.select().from(schema.application).where(eq(schema.application.id, log.applicationId)).limit(1);
    if (!app) fail("Candidatura já não existe.");
    const choices = await db
      .select({ c: schema.applicationChoice, d: schema.department })
      .from(schema.applicationChoice)
      .innerJoin(schema.department, eq(schema.department.id, schema.applicationChoice.departmentId))
      .where(eq(schema.applicationChoice.applicationId, app.id))
      .orderBy(asc(schema.applicationChoice.preference));
    const locale = app.locale === "en" ? "en" : "pt";

    if (/received/.test(log.template)) {
      const msg = applicationReceivedEmail({ locale, name: app.name, ref: app.ref, departments: choices.map((c) => c.d.name[locale]) });
      const res = await sendEmail({ to: app.email, template: log.template, ...msg, applicationId: app.id });
      if (!res.ok) fail(`Falhou novamente: ${res.error}`);
    } else if (log.template === "application-removed") {
      const msg = applicationRemovedEmail({ locale, name: app.name, ref: app.ref });
      const res = await sendEmail({ to: app.email, template: log.template, ...msg, applicationId: app.id });
      if (!res.ok) fail(`Falhou novamente: ${res.error}`);
    } else if (log.template.startsWith("status-")) {
      const status = log.template.slice(7) as StatusKind;
      if (!["reviewing", "interview", "accepted", "rejected"].includes(status)) fail("Template desconhecido.");
      // departamento: o que aparece no assunto, senão o primeiro com esse estado
      const match =
        choices.find((c) => log.subject.includes(c.d.name[locale]) && c.c.status === status) ??
        choices.find((c) => c.c.status === status) ??
        choices.find((c) => log.subject.includes(c.d.name[locale])) ??
        choices[0];
      if (!match) fail("Não foi possível determinar o departamento.");
      const res = await sendStatusEmail(app, match.d.id, status, { force: log.status === "sent" });
      if (!res.ok) fail(`Falhou novamente: ${res.error}`);
    } else {
      fail("Este tipo de email não pode ser reenviado a partir do registo.");
    }
    revalidatePath("/admin/emails");
    return {};
  });
}

/**
 * «Enviar agora»: despacha o que estava em fila por causa do limite diário, se já houver quota.
 * Primeiro os emails do site (candidaturas, verificações…), depois as newsletters.
 */
export async function sendQueuedEmails(): Promise<ActionResult<{ sent: number; remaining: number; quotaLeft: number }>> {
  return run(async () => {
    await requirePermission("emails:read");
    const o = await drainOutbox(20);
    const n = await drainNewsletterQueue(Math.max(0, 20 - o.sent));
    revalidatePath("/admin/emails");
    return { sent: o.sent + n.sent, remaining: o.remaining + n.remaining, quotaLeft: Math.min(o.quotaLeft, n.budgetLeft) };
  });
}
