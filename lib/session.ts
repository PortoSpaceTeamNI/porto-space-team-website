import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { can, type Permission } from "@/lib/authz";
import { loadMemberAccess } from "@/lib/member-access";
import type { Role } from "@/db/schema";

/** Sessão atual (memoizada por pedido). Null se não autenticado/aprovado. */
export const getSession = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.approvalStatus !== "APPROVED") return null;
  await loadMemberAccess();
  return { ...session, role: session.user.role as Role };
});

export class ForbiddenError extends Error {
  constructor(message = "Sem permissão") {
    super(message);
  }
}

/** Para server actions: lança se não tiver a permissão. */
export async function requirePermission(permission: Permission) {
  const session = await getSession();
  if (!session) throw new ForbiddenError("Sessão inválida");
  if (!can(session.role, permission)) throw new ForbiddenError();
  return session;
}
