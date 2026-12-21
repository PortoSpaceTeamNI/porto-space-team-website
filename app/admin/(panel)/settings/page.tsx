import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { InventoryAccess } from "./inventory-access";
import { StatsForm } from "./stats-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requirePage("content:write");
  const canInv = can(session.role, "inventory:access");
  const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "stats")).limit(1);
  const stats = (row?.value as { founded: number; members: number; projects: number } | undefined) ?? {
    founded: 2019,
    members: 60,
    projects: 3,
  };
  const [invUsers, invInvites] = canInv
    ? await Promise.all([
        db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, verified: schema.user.emailVerified }).from(schema.user).where(eq(schema.user.role, "inventory")).orderBy(asc(schema.user.name)),
        db.select().from(schema.adminInvite).where(and(eq(schema.adminInvite.role, "inventory"), isNull(schema.adminInvite.acceptedAt), gt(schema.adminInvite.expiresAt, new Date()))),
      ])
    : [[], []];
  return (
    <>
      <PageHeader title="Definições do site" description="Números mostrados na página inicial." />
      <StatsForm initial={stats} />
      {canInv && (
        <InventoryAccess
          users={invUsers.map((u) => ({ ...u, verified: !!u.verified }))}
          invites={invInvites.map((i) => ({ id: i.id, email: i.email, expiresAt: i.expiresAt.toISOString() }))}
        />
      )}
    </>
  );
}
