import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ChoiceStatus } from "@/db/schema";
import { sendEmail, type SendEmailResult } from "@/lib/email/send";
import { statusUpdateEmail, type StatusKind } from "@/lib/email/messages";

export type App = typeof schema.application.$inferSelect;

export function isStatusKind(s: ChoiceStatus): s is StatusKind {
  return s !== "new";
}

export function statusDedupeKey(status: StatusKind, applicationId: string, departmentId: string) {
  return status === "reviewing" ? `reviewing:${applicationId}` : `${status}:${applicationId}:${departmentId}`;
}

/** Envia (ou reenvia) o email de mudança de estado de um departamento. */
export async function sendStatusEmail(
  app: App,
  departmentId: string,
  status: StatusKind,
  opts: { force?: boolean } = {},
): Promise<SendEmailResult> {
  const [dept] = await db.select().from(schema.department).where(eq(schema.department.id, departmentId)).limit(1);
  const locale = app.locale === "en" ? "en" : "pt";
  const msg = statusUpdateEmail({
    locale,
    name: app.name,
    ref: app.ref,
    status,
    department: status === "reviewing" ? undefined : dept?.name[locale],
  });
  return sendEmail({
    to: app.email,
    template: `status-${status}`,
    ...msg,
    applicationId: app.id,
    dedupeKey: opts.force ? undefined : statusDedupeKey(status, app.id, departmentId),
  });
}
