import "server-only";
import { notFound } from "next/navigation";
import { can, type Permission } from "@/lib/authz";
import { ForbiddenError, getSession } from "@/lib/session";
import { requireInventory } from "../../_lib/guard";

/**
 * Guarda de página: devolve quem é e o que pode fazer; sem permissão → 404
 * (o login é tratado pela estrutura da área /inventory).
 */
export async function pageGuard(permission: Permission = "inventory:read") {
  try {
    const ctx = await requireInventory(permission);
    const session = await getSession();
    return {
      ...ctx,
      role: session?.role ?? null,
      canWrite: !!session && can(session.role, "inventory:write"),
      isAdmin: ctx.actor.isAdmin,
    };
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
}
