import { listLocationCounts, listLocations } from "@/lib/inventory/queries";
import { PageHead } from "../_components/part-b/page-head";
import { pageGuard } from "../_components/part-b/guard";
import { TreeBrowser } from "../_components/locations/tree-browser";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sítios · Inventário" };

export default async function LocationsPage() {
  const { offersEdit } = await pageGuard("inventory:read");
  const [locations, counts] = await Promise.all([listLocations(), listLocationCounts()]);
  return (
    <>
      <PageHead eyebrow="Inventário" title="Sítios" description="Onde as coisas estão guardadas. O número é o total de lotes e unidades, incluindo o que está dentro de sub-sítios." />
      <TreeBrowser
        locations={locations.map((l) => ({ id: l.id, parentId: l.parentId, name: l.name, description: l.description }))}
        counts={Object.fromEntries(counts.map((c) => [c.locationId, { stockLots: c.stockLots, assets: c.assets }]))}
        canCreate={offersEdit}
      />
    </>
  );
}
