import { asc, desc } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { TimelineManager } from "../../../timeline/manager";
import { getContentOverrides } from "@/lib/site-content";
import { pageBySlug } from "@/lib/site-content-pages";
import { loadDefaults } from "../../../../_actions/content";
import { PageHeader } from "../../../../_components/page-header";
import { requirePage } from "../../../../_lib/guard";
import { TextsEditor, type TextField } from "./editor";

export const dynamic = "force-dynamic";

export default async function TextsPage({ params }: { params: Promise<{ page: string }> }) {
  await requirePage("content:write");
  const { page: slug } = await params;
  const page = pageBySlug(slug);
  const defaults = await loadDefaults(slug);
  if (!page || !defaults) notFound();
  const overrides = await getContentOverrides();
  const fields: TextField[] = Object.keys(defaults.pt).map((path) => ({
    path,
    pt: overrides.pt[`${page.ns}.${path}`] ?? defaults.pt[path],
    en: overrides.en[`${page.ns}.${path}`] ?? defaults.en[path] ?? "",
    ptDefault: defaults.pt[path],
    enDefault: defaults.en[path] ?? "",
  }));
  const timeline = slug === "about" ? await db.select().from(schema.timelineItem).orderBy(desc(schema.timelineItem.year), asc(schema.timelineItem.position)) : null;
  return (
    <>
      <PageHeader title={`Textos · ${page.title}`} description={`${page.description} Os campos já mostram o texto que está agora no site.`} />
      {timeline && (
        <section className="mb-10 max-w-4xl">
          <h2 className="text-lg font-semibold">Cronologia e fotos</h2>
          <p className="mb-4 text-sm text-muted-foreground">Os marcos que aparecem no Sobre, por ano. Cada marco tem as suas fotos (galeria): abre-o para as acrescentar, trocar ou remover.</p>
          <TimelineManager items={timeline} />
        </section>
      )}
      <h2 className="mb-4 max-w-4xl text-lg font-semibold">Textos da página</h2>
      <TextsEditor key={slug} page={slug} fields={fields} />
    </>
  );
}
