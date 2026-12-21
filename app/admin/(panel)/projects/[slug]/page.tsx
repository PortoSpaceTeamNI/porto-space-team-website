import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getProjectSections } from "@/lib/data";
import { SectionsEditor } from "./sections-editor";
import { ProjectEditor, type ProjectDraft } from "./editor";

export const dynamic = "force-dynamic";

export default async function ProjectEditorPage({ params }: { params: Promise<{ slug: string }> }) {
  await requirePage("projects:write");
  const { slug } = await params;
  let initial: ProjectDraft | null = null;
  if (slug !== "new") {
    const [p] = await db.select().from(schema.project).where(eq(schema.project.slug, slug)).limit(1);
    if (!p) notFound();
    initial = {
      id: p.id,
      slug: p.slug,
      name: p.name,
      tagline: p.tagline,
      description: p.description,
      coverUrl: p.coverUrl,
      logoUrl: p.logoUrl,
      stats: p.stats,
      gallery: p.gallery,
      visible: p.visible,
    };
  }
  return (
    <>
      <PageHeader title={initial ? `Editar ${initial.name}` : "Novo projeto"} />
      <ProjectEditor key={initial?.id ?? "new"} initial={initial} />
      {initial && <SectionsEditor key={`s-${initial.slug}`} slug={initial.slug} initial={(await getProjectSections())[initial.slug] ?? null} />}
    </>
  );
}
