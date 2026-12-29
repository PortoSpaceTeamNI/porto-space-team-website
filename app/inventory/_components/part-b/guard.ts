import "server-only";
import { notFound } from "next/navigation";
import type { Permission } from "@/lib/authz";
import { inventoryOffers } from "@/lib/inventory/gate";
import { ForbiddenError } from "@/lib/session";
import { requireInventory } from "../../_lib/guard";

/**
 * Guarda de página: devolve quem é e o que pode fazer; sem permissão → 404
 * (o login é tratado pela estrutura da área /inventory).
 */
export async function pageGuard(permission: Permission = "inventory:read") {
  try {
    const ctx = await requireInventory(permission);
    return {
      ...ctx,
      /** Mostrar os botões de movimento / de edição (ver `gate` em inventory-context). */
      offersWrite: inventoryOffers(ctx.who, "inventory:write"),
      offersEdit: inventoryOffers(ctx.who, "inventory:edit"),
      isAdmin: ctx.actor.isAdmin,
    };
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
}
