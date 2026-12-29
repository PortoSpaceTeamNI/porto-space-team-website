import { notFound } from "next/navigation";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { PageHeader } from "../../_components/page-header";
import { UsersList, type UserRow } from "./users-list";
import { Invites, type InviteRow } from "./invites";

export const metadata = { title: "Utilizadores" };

export default async function UsersPage() {
  const session = await getSession();
  if (!session || !can(session.role, "users:remove_members")) notFound();
  const full = can(session.role, "users:manage"); // Admin: vê toda a gente, mas só remove contas de Membro

  const rows = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      role: schema.user.role,
      approvalStatus: schema.user.approvalStatus,
      emailVerified: schema.user.emailVerified,
      createdAt: schema.user.createdAt,
      department: schema.department.name,
    })
    .from(schema.user)
    .leftJoin(schema.department, eq(schema.department.id, schema.user.departmentId))
    .orderBy(asc(schema.user.createdAt));

  const users: UserRow[] = rows.filter((r) => !r.email.endsWith("@convidado.invalid") && r.role !== "google").map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    approvalStatus: r.approvalStatus,
    emailVerified: r.emailVerified,
    createdAt: r.createdAt.toISOString(),
    department: r.department?.pt ?? null,
  }));

  const inviteRows = !full ? [] : await db
    .select()
    .from(schema.adminInvite)
    .where(and(isNull(schema.adminInvite.acceptedAt), gt(schema.adminInvite.expiresAt, new Date())))
    .orderBy(asc(schema.adminInvite.createdAt));
  const invites: InviteRow[] = inviteRows.map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expiresAt.toISOString() }));

  return (
    <>
      <PageHeader title="Utilizadores" description={full ? "Aprova pedidos de acesso e define o que cada pessoa pode fazer no painel." : "Quem tem conta no site e com que função. Podes remover contas de Membro; o resto é com o Superadmin."} />
      <div className="space-y-10">
        {full && <Invites invites={invites} />}
        <UsersList users={users} meId={session.user.id} full={full} />
      </div>
    </>
  );
}
