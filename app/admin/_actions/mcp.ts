"use server";

import { revalidatePath } from "next/cache";
import { eq, isNull, and } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { createToken } from "@/lib/mcp/tokens";
import { fail, run, type ActionResult } from "../_lib/result";

const path = "/admin/settings";

export async function setMcpEnabled(enabled: boolean): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("mcp:manage");
    const value = { enabled: z.boolean().parse(enabled) };
    await db.insert(schema.siteSetting).values({ key: "mcp", value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    revalidatePath(path);
    return {};
  });
}

/** Cria um token para quem está a pedir. Devolve-o uma única vez. */
export async function createMcpToken(input: { name: string }): Promise<ActionResult<{ token: string }>> {
  return run(async () => {
    const session = await requirePermission("mcp:manage");
    const { name } = z.object({ name: z.string().trim().min(1, "Dá um nome ao token").max(60) }).parse(input);
    const token = await createToken(session.user.id, name);
    revalidatePath(path);
    return { token };
  });
}

export async function revokeMcpToken(input: { id: string }): Promise<ActionResult> {
  return run(async () => {
    const session = await requirePermission("mcp:manage");
    const id = z.string().min(1).parse(input.id);
    const [t] = await db.select().from(schema.mcpToken).where(eq(schema.mcpToken.id, id)).limit(1);
    if (!t) fail("Token não encontrado.");
    // cada admin revoga os seus; o Superadmin revoga qualquer um
    if (t.userId !== session.user.id && session.role !== "owner") fail("Só podes revogar os teus tokens.");
    await db.update(schema.mcpToken).set({ revokedAt: new Date() }).where(and(eq(schema.mcpToken.id, id), isNull(schema.mcpToken.revokedAt)));
    revalidatePath(path);
    return {};
  });
}
