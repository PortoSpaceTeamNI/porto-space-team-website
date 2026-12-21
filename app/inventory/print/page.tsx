import { listLocations } from "@/lib/inventory/queries";
import { initialLabels } from "../_components/labels/captions";
import { PrintStudio } from "../_components/labels/print-studio";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";

export const dynamic = "force-dynamic";
export const metadata = { title: "Etiquetas · Inventário" };

export default async function PrintPage({ searchParams }: { searchParams: Promise<{ codes?: string }> }) {
  await pageGuard("inventory:read");
  const [locations, initial] = await Promise.all([listLocations(), searchParams.then((s) => initialLabels(s.codes))]);
  return (
    <>
      <PageHead eyebrow="Inventário" title="Etiquetas" description="QR para artigos, sítios, lotes e unidades, em fita de 12 ou 24 mm ou numa folha A4." />
      <PrintStudio locations={locations.map((l) => ({ id: l.id, parentId: l.parentId, name: l.name }))} initial={initial} />
    </>
  );
}
