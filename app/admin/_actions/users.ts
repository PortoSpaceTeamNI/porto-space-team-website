"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { sendEmail } from "@/lib/email/send";
import { accessApprovedEmail, adminInviteEmail } from "@/lib/email/messages";
import { allowedEmailDomains, siteUrl } from "@/lib/env";
import { ANY_DOMAIN_ROLES, ROLE_LABELS, can } from "@/lib/authz";
import { fail, run, type ActionResult } from "../_lib/result";

/** «google» só se ganha ao entrar com o Google em /inventory: não se convida nem se atribui. */
const roleSchema = z.enum(["owner", "admin", "recruiter", "editor", "viewer", "member", "inventory", "google"]).refine((r): boolean => r !== "google", "Função inválida");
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
    if (target.role === "google") fail("Uma conta Google não pode passar a conta do site. Remove-a e envia um convite.");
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
    // Superadmin remove qualquer conta; o Admin só contas com o role «Membro»
    const me = await requirePermission("users:remove_members");
    const { userId } = z.object({ userId: idSchema }).parse(input);
    if (userId === me.user.id) fail("Não podes remover a tua própria conta.");
    const target = await getTarget(userId);
    if (!can(me.role, "users:manage") && target.role !== "member") fail("Só o Superadmin pode remover contas que não sejam de Membro.");
    if (target.role === "owner" && target.approvalStatus === "APPROVED" && (await ownerCount()) <= 1)
      fail("Não é possível remover o último owner.");
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    revalidatePath("/admin/users");
    return {};
  });
}

const INVITE_TTL_MS = 7 * 24 * 3600 * 1000;

async function sendInvite(inv: { email: string; role: z.infer<typeof roleSchema> }, inviterName: string) {
  const url = `${siteUrl()}/admin/register?email=${encodeURIComponent(inv.email)}`;
  const msg = adminInviteEmail({ inviter: inviterName, roleLabel: ROLE_LABELS[inv.role].label, url });
  return sendEmail({ to: inv.email, template: "admin-invite", ...msg });
}

/** Convida alguém para o painel. Só quem tem `users:manage` (owner). */
export async function inviteUser(input: { email: string; role: z.infer<typeof roleSchema> }): Promise<ActionResult> {
  return run(async () => {
    const session = await requirePermission("users:manage");
    const data = z.object({ email: z.string().trim().toLowerCase().email("Email inválido"), role: roleSchema }).parse(input);
    const domain = data.email.split("@")[1];
    if (!ANY_DOMAIN_ROLES.includes(data.role) && !allowedEmailDomains().includes(domain)) {
      fail(`Só é possível convidar emails @${allowedEmailDomains().join(" ou @")}.`);
    }
    const [existing] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.email, data.email)).limit(1);
    if (existing?.role === "google") fail("Esta pessoa já entrou no inventário com o Google. Remove essa conta em Definições → Acesso ao inventário e convida de novo.");
    if (existing) fail("Já existe uma conta com este email.");

    await db.delete(schema.adminInvite).where(and(eq(schema.adminInvite.email, data.email), isNull(schema.adminInvite.acceptedAt)));
    await db.insert(schema.adminInvite).values({
      email: data.email,
      role: data.role,
      invitedBy: session.user.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    });
    revalidatePath("/admin/users");
    const sent = await sendInvite(data, session.user.name);
    if (!sent.ok) fail("Convite criado, mas o email falhou: " + sent.error + " (usa «Reenviar» na lista de convites)");
    return {};
  });
}

export async function resendInvite(input: { id: string }): Promise<ActionResult> {
  return run(async () => {
    const session = await requirePermission("users:manage");
    const [inv] = await db.select().from(schema.adminInvite).where(eq(schema.adminInvite.id, idSchema.parse(input.id))).limit(1);
    if (!inv || inv.acceptedAt) fail("Convite não encontrado.");
    await db.update(schema.adminInvite).set({ expiresAt: new Date(Date.now() + INVITE_TTL_MS) }).where(eq(schema.adminInvite.id, inv.id));
    const sent = await sendInvite(inv, session.user.name);
    if (!sent.ok) fail("O email falhou: " + sent.error);
    revalidatePath("/admin/users");
    return {};
  });
}

export async function revokeInvite(input: { id: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("users:manage");
    await db.delete(schema.adminInvite).where(eq(schema.adminInvite.id, idSchema.parse(input.id)));
    revalidatePath("/admin/users");
    return {};
  });
}
