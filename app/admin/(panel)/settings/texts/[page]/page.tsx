import { notFound } from "next/navigation";
import { getContentOverrides } from "@/lib/site-content";
import { flatten, pageBySlug } from "@/lib/site-content-pages";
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
  void flatten;
  return (
    <>
      <PageHeader title={`Textos · ${page.title}`} description={`${page.description} Os campos já mostram o texto que está agora no site.`} />
      <TextsEditor key={slug} page={slug} fields={fields} />
    </>
  );
}
