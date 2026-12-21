"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { sendEmail } from "@/lib/email/send";
import { accessApprovedEmail } from "@/lib/email/messages";
import { fail, run, type ActionResult } from "../_lib/result";

const roleSchema = z.enum(["owner", "admin", "recruiter", "editor", "viewer"]);
const idSchema = z.string().min(1);

async function ownerCount() {
  const [r] = await db
    .select({ n: count() })
    .from(schema.user)
    .where(and(eq(schema.user.role, "owner"), eq(schema.user.approvalStatus, "APPROVED")));
  return r?.n ?? 0;
}

async function getTarget(id: string) {
  const [u] = await db.select().from(schema.user).where(eq(schema.user.id, id)).limit(1);
  if (!u) fail("Utilizador não encontrado.");
  return u;
}

export async function approveUser(input: { userId: string; role: z.infer<typeof roleSchema> }): Promise<ActionResult> {
  return run(async () => {
    const me = await requirePermission("users:manage");
    const { userId, role } = z.object({ userId: idSchema, role: roleSchema }).parse(input);
    const target = await getTarget(userId);
    await db
      .update(schema.user)
      .set({ approvalStatus: "APPROVED", role, approvedBy: me.user.id, approvedAt: new Date() })
      .where(eq(schema.user.id, userId));
    const msg = accessApprovedEmail({ name: target.name });
    await sendEmail({ to: target.email, template: "access-approved", ...msg, dedupeKey: `access-approved:${userId}` });
    revalidatePath("/admin/users");
    return {};
  });
}

export async function rejectUser(input: { userId: string }): Promise<ActionResult> {
  return run(async () => {
    const me = await requirePermission("users:manage");
    const { userId } = z.object({ userId: idSchema }).parse(input);
    if (userId === me.user.id) fail("Não podes rejeitar a tua própria conta.");
    const target = await getTarget(userId);
    if (target.role === "owner" && target.approvalStatus === "APPROVED" && (await ownerCount()) <= 1)
      fail("Não é possível rejeitar o último owner.");
    await db.update(schema.user).set({ approvalStatus: "REJECTED" }).where(eq(schema.user.id, userId));
    await db.delete(schema.session).where(eq(schema.session.userId, userId));
    revalidatePath("/admin/users");
    return {};
  });
}

export async function changeRole(input: { userId: string; role: z.infer<typeof roleSchema> }): Promise<ActionResult> {
  return run(async () => {
    const me = await requirePermission("users:manage");
    const { userId, role } = z.object({ userId: idSchema, role: roleSchema }).parse(input);
    const target = await getTarget(userId);
    if (target.role === role) return {};
    if (target.role === "owner") {
      if (userId === me.user.id) fail("Não podes alterar o teu próprio role de owner.");
      if (target.approvalStatus === "APPROVED" && (await ownerCount()) <= 1) fail("Tem de existir pelo menos um owner.");
    }
    await db.update(schema.user).set({ role }).where(eq(schema.user.id, userId));
    revalidatePath("/admin/users");
    return {};
  });
}

export async function removeUser(input: { userId: string }): Promise<ActionResult> {
  return run(async () => {
    const me = await requirePermission("users:manage");
    const { userId } = z.object({ userId: idSchema }).parse(input);
    if (userId === me.user.id) fail("Não podes remover a tua própria conta.");
    const target = await getTarget(userId);
    if (target.role === "owner" && target.approvalStatus === "APPROVED" && (await ownerCount()) <= 1)
      fail("Não é possível remover o último owner.");
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    revalidatePath("/admin/users");
    return {};
  });
}
