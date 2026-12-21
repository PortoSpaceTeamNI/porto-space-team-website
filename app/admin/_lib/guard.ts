import "server-only";
import { notFound } from "next/navigation";
import { can, type Permission } from "@/lib/authz";
import { getSession } from "@/lib/session";

/** Para páginas do painel: 404 se não houver sessão aprovada ou permissão (o layout só garante sessão). */
export async function requirePage(permission: Permission) {
  const session = await getSession();
  if (!session || !can(session.role, permission)) notFound();
  return session;
}
