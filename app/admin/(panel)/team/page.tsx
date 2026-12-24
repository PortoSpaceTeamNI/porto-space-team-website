import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { TeamManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const session = await requirePage("team:read");
  const [members, departments, yearsRow] = await Promise.all([
    db.select().from(schema.teamMember).orderBy(asc(schema.teamMember.position)),
    db.select({ id: schema.department.id, slug: schema.department.slug, name: schema.department.name }).from(schema.department).orderBy(asc(schema.department.position)),
    db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "team_years")).limit(1),
  ]);
  const extraYears = Array.isArray(yearsRow[0]?.value) ? (yearsRow[0].value as string[]) : [];
  return (
    <>
      <PageHeader title="Equipa" description="Membros por ano letivo, com foto, LinkedIn e ficha de associado." />
      <ReadOnly enabled={!can(session.role, "team:write")}>
      <TeamManager items={members} extraYears={extraYears} departments={departments.map((d) => ({ id: d.id, slug: d.slug, name: d.name.pt }))} />
      </ReadOnly>
    </>
  );
}
