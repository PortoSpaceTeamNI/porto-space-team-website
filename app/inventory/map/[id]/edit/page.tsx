import { notFound } from "next/navigation";
import { getMap, listLocations } from "@/lib/inventory/queries";
import { DeleteMapButton } from "../../../_components/map/map-admin";
import { MapEditor } from "../../../_components/map/map-editor";
import { pageGuard } from "../../../_components/part-b/guard";
import { PageHead } from "../../../_components/part-b/page-head";

export const dynamic = "force-dynamic";
export const metadata = { title: "Editar planta · Inventário" };

export default async function EditMapPage({ params }: { params: Promise<{ id: string }> }) {
  await pageGuard("inventory:admin");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const [map, locations] = await Promise.all([getMap(id), listLocations()]);
  if (!map) notFound();
  return (
    <>
      <PageHead eyebrow="Inventário · Planta" title={`Editar «${map.name}»`} description="Desenha as formas e liga cada uma ao sítio correspondente." actions={<DeleteMapButton mapId={map.id} name={map.name} />} />
      <MapEditor
        key={map.id}
        map={{ id: map.id, name: map.name, width: map.width, height: map.height, shapes: map.shapes, version: map.version, locationId: map.locationId }}
        locations={locations.map((l) => ({ id: l.id, parentId: l.parentId, name: l.name }))}
      />
    </>
  );
}
