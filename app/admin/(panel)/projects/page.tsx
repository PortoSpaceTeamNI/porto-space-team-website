import { asc } from "drizzle-orm";
import Link from "next/link";
import { Plus } from "lucide-react";
import { db, schema } from "@/db";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { ProjectsList } from "./list";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const session = await requirePage("projects:read");
  const canEdit = can(session.role, "projects:write");
  const rows = await db
    .select({
      id: schema.project.id,
      slug: schema.project.slug,
      name: schema.project.name,
      tagline: schema.project.tagline,
      coverUrl: schema.project.coverUrl,
      visible: schema.project.visible,
    })
    .from(schema.project)
    .orderBy(asc(schema.project.position));
  return (
    <>
      <PageHeader
        title="Projetos"
        description="Cada projeto tem a sua página no site."
        actions={
          canEdit ? (
            <Button asChild>
              <Link href="/admin/projects/new"><Plus /> Novo projeto</Link>
            </Button>
          ) : undefined
        }
      />
      <ReadOnly enabled={!canEdit}>
        <ProjectsList items={rows.map((r) => ({ ...r, tagline: r.tagline.pt }))} />
      </ReadOnly>
    </>
  );
}
