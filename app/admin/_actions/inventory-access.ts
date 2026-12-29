"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { INVENTORY_ONLY_ROLES } from "@/lib/authz";
import { requirePermission } from "@/lib/session";
import { sendEmail } from "@/lib/email/send";
import { inventoryInviteEmail } from "@/lib/email/messages";
import { siteUrl } from "@/lib/env";
import { fail, run, type ActionResult } from "../_lib/result";

/**
 * Acesso só-inventário (role «inventory»): contas que abrem /inventory (qualquer email),
 * sem acesso ao painel. Gerido por Superadmin e Admin (permissão `inventory:access`).
 */

const GOOGLE_EXISTS = "Esta pessoa já entrou no inventário com o Google. Remove essa conta em Definições → Acesso ao inventário e convida de novo.";
const INVITE_TTL_MS = 7 * 24 * 3600 * 1000;
const path = "/admin/settings";

async function send(email: string, inviter: string) {
  const msg = inventoryInviteEmail({ inviter, url: `${siteUrl()}/inventory/register?email=${encodeURIComponent(email)}` });
  return sendEmail({ to: email, template: "admin-invite", ...msg });
}

export async function inviteInventoryUser(input: { email: string }): Promise<ActionResult> {
  return run(async () => {
    const session = await requirePermission("inventory:access");
    const { email } = z.object({ email: z.string().trim().toLowerCase().email("Email inválido") }).parse(input);
    const [existing] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.email, email)).limit(1);
    if (existing) fail(existing.role === "google" ? GOOGLE_EXISTS : "Já existe uma conta com este email. Se for da equipa, já pode entrar em /inventory.");
    await db.delete(schema.adminInvite).where(and(eq(schema.adminInvite.email, email), isNull(schema.adminInvite.acceptedAt)));
    await db.insert(schema.adminInvite).values({
      email,
      role: "inventory",
      invitedBy: session.user.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    });
    revalidatePath(path);
    const sent = await send(email, session.user.name);
    if (!sent.ok) fail("Convite criado, mas o email falhou: " + sent.error + " (usa «Reenviar»).");
    return {};
  });
}

async function inventoryInvite(id: string) {
  const [inv] = await db.select().from(schema.adminInvite).where(eq(schema.adminInvite.id, z.string().min(1).parse(id))).limit(1);
  if (!inv || inv.acceptedAt || inv.role !== "inventory") fail("Convite não encontrado.");
  return inv;
}

export async function resendInventoryInvite(input: { id: string }): Promise<ActionResult> {
  return run(async () => {
    const session = await requirePermission("inventory:access");
    const inv = await inventoryInvite(input.id);
    await db.update(schema.adminInvite).set({ expiresAt: new Date(Date.now() + INVITE_TTL_MS) }).where(eq(schema.adminInvite.id, inv.id));
    const sent = await send(inv.email, session.user.name);
    if (!sent.ok) fail("O email falhou: " + sent.error);
    revalidatePath(path);
    return {};
  });
}

export async function revokeInventoryInvite(input: { id: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("inventory:access");
    const inv = await inventoryInvite(input.id);
    await db.delete(schema.adminInvite).where(eq(schema.adminInvite.id, inv.id));
    revalidatePath(path);
    return {};
  });
}

/** Remove uma conta só-inventário ou Google (nunca contas do painel). O histórico mantém o nome e o email. */
export async function removeInventoryUser(input: { userId: string }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("inventory:access");
    const { userId } = z.object({ userId: z.string().min(1) }).parse(input);
    const [u] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.id, userId)).limit(1);
    if (!u || !INVENTORY_ONLY_ROLES.includes(u.role)) fail("Só é possível remover aqui contas «Só inventário» ou Google.");
    await db.delete(schema.session).where(eq(schema.session.userId, userId));
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    revalidatePath(path);
    return {};
  });
}
