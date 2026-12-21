import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { TeamManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const session = await requirePage("team:read");
  const [members, departments] = await Promise.all([
    db.select().from(schema.teamMember).orderBy(asc(schema.teamMember.position)),
    db.select({ id: schema.department.id, slug: schema.department.slug, name: schema.department.name }).from(schema.department).orderBy(asc(schema.department.position)),
  ]);
  return (
    <>
      <PageHeader title="Equipa" description="Membros e fotografias mostrados na página Sobre." />
      <ReadOnly enabled={!can(session.role, "team:write")}>
      <TeamManager items={members} departments={departments.map((d) => ({ id: d.id, slug: d.slug, name: d.name.pt }))} />
      </ReadOnly>
    </>
  );
}
