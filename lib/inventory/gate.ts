import { can, type Permission } from "@/lib/authz";
import type { Role } from "@/db/schema";

/** Uma função com conta, ou `viewer`: leu o QR da sala (sem conta, só vê). */
export type InventoryWho = Role | "viewer";

/** Pode mesmo fazer (o servidor usa isto; a UI também). */
export const inventoryCan = (who: InventoryWho, p: Permission): boolean => (who === "viewer" ? p === "inventory:read" : can(who, p));

/**
 * O botão aparece mesmo sem poder: quem leu o QR é convidado a entrar, e quem entrou com o
 * Google fica a saber que para remover precisa de uma conta do site.
 */
export function inventoryOffers(who: InventoryWho, p: Permission): boolean {
  if (inventoryCan(who, p)) return true;
  if (who === "viewer") return p === "inventory:write" || p === "inventory:edit" || p === "inventory:remove";
  return who === "google" && p === "inventory:remove";
}

/** "Ana Maria Costa Silva" → "Ana Silva": o que as contas Google veem das outras pessoas. */
export function firstAndLast(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 2 ? `${parts[0]} ${parts[parts.length - 1]}` : parts.join(" ");
}

export const LOGIN_NEEDED = "Para fazer isto tens de entrar: com a conta do site ou com o Google.";
export const SITE_ACCOUNT_NEEDED =
  "Para remover tens de entrar com uma conta do site. Com o Google podes adicionar e editar, mas não abater nem apagar.";

/** Porque é que não pode (null = pode). */
export function inventoryDenied(who: InventoryWho, p: Permission): string | null {
  if (inventoryCan(who, p)) return null;
  if (who === "viewer") return LOGIN_NEEDED;
  if (who === "google" && p === "inventory:remove") return SITE_ACCOUNT_NEEDED;
  return "Sem permissão";
}
