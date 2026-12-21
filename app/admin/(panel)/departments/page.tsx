import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { DepartmentsManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function DepartmentsPage() {
  await requirePage("content:write");
  const [departments, counts] = await Promise.all([
    db.select().from(schema.department).orderBy(asc(schema.department.position)),
    db
      .select({ departmentId: schema.applicationChoice.departmentId })
      .from(schema.applicationChoice),
  ]);
  const usage: Record<string, number> = {};
  for (const c of counts) usage[c.departmentId] = (usage[c.departmentId] ?? 0) + 1;

  return (
    <>
      <PageHeader
        title="Departamentos"
        description="As alterações aparecem no site público de imediato, sem redeploy."
      />
      <DepartmentsManager
        items={departments.map((d) => ({
          id: d.id,
          slug: d.slug,
          code: d.code,
          name: d.name,
          description: d.description,
          skills: d.skills,
          open: d.open,
          visible: d.visible,
          applications: usage[d.id] ?? 0,
        }))}
      />
    </>
  );
}
