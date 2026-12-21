import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { can, type Permission } from "@/lib/authz";
import { loadMemberAccess } from "@/lib/member-access";
import type { Role } from "@/db/schema";

/** Sessão "emprestada" ao MCP: as ações do admin correm em nome do dono do token (com as permissões dele). */
type ActingSession = { user: { id: string; name: string; email: string; role: Role; approvalStatus: "APPROVED" }; role: Role };
export const actingAs = new AsyncLocalStorage<ActingSession>();

/** Sessão atual (memoizada por pedido). Null se não autenticado/aprovado. */
export const getSession = cache(async () => {
  const acting = actingAs.getStore();
  if (acting) {
    await loadMemberAccess();
    return acting as unknown as NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>> & { role: Role };
  }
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
