import Link from "next/link";
import { asc } from "drizzle-orm";
import { Type } from "lucide-react";
import { db, schema } from "@/db";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { DepartmentsManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function DepartmentsPage() {
  const session = await requirePage("departments:read");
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
        description="Aqui editas o que aparece no site público (aparece de imediato, sem redeploy). As vagas abertas e o texto que o candidato lê ao escolher o departamento editam-se em Candidaturas → Editar departamentos e vagas."
        actions={
          <Button asChild variant="outline"><Link href="/admin/settings/texts/home"><Type /> Títulos dos grupos (INVICTUS / ICARUS)</Link></Button>
        }
      />
      <ReadOnly enabled={!can(session.role, "departments:write")}>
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
      </ReadOnly>
    </>
  );
}
