import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { Role } from "@/db/schema";
import { getSession } from "@/lib/session";
import { firstAndLast, type InventoryWho } from "./gate";
import { guestKeyValid, VIEW_COOKIE } from "./guest";

/**
 * Quem está a ver o inventário: uma conta com sessão, ou alguém que leu o QR da sala
 * (sem conta, só para ver). `null` = nem uma coisa nem outra.
 */
export type InventoryAccess =
  | { kind: "account"; user: { id: string; name: string; email: string }; role: Role }
  | { kind: "viewer"; role: null };

export const getInventoryAccess = cache(async (): Promise<InventoryAccess | null> => {
  const s = await getSession();
  if (s) return { kind: "account", user: { id: s.user.id, name: s.user.name, email: s.user.email }, role: s.role };
  const key = (await cookies()).get(VIEW_COOKIE)?.value;
  // a chave é confirmada em cada pedido: desligar ou trocar o QR corta logo o acesso
  return key && (await guestKeyValid(key)) ? { kind: "viewer", role: null } : null;
});

export const whoOf = (a: InventoryAccess): InventoryWho => (a.kind === "viewer" ? "viewer" : a.role);

type Person = { userId: string | null; userName: string | null };

/**
 * Quem não é da equipa não vê os nomes completos: pelo QR (sem conta) não vê nome nenhum, e uma conta
 * Google (aberta a qualquer pessoa) vê o primeiro e o último nome. Fora de um pedido (testes, scripts) não esconde nada.
 */
export async function peopleMask(): Promise<<T extends Person>(row: T) => T> {
  let access: InventoryAccess | null = null;
  try {
    access = await getInventoryAccess();
  } catch (e) {
    // erros de controlo do Next (rota dinâmica) têm de passar; o resto é «não há pedido»
    if (typeof e === "object" && e && "digest" in e) throw e;
  }
  if (!access || (access.kind === "account" && access.role !== "google")) return (row) => row;
  if (access.kind === "account") return (row) => ({ ...row, userName: row.userName && firstAndLast(row.userName) });
  return (row) => ({ ...row, userId: null, userName: row.userId || row.userName ? "Alguém" : null });
}
