import { Pencil } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { listLocationCounts, listLocations, listMaps } from "@/lib/inventory/queries";
import { CreateMapDialog, EnsureDefaultMapButton } from "../_components/map/map-admin";
import { shapeCounts } from "../_components/map/geometry";
import { MapView } from "../_components/map/map-view";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Planta · Inventário" };

export default async function MapPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { offersEdit, isAdmin } = await pageGuard("inventory:read");
  const [maps, locations, counts] = await Promise.all([listMaps(), listLocations(), listLocationCounts()]);
  const wanted = Number((await searchParams).m);
  const map = maps.find((m) => m.id === wanted) ?? maps[0];

  if (!map) {
    return (
      <>
        <PageHead eyebrow="Inventário" title="Planta" description="A planta da sala, para encontrar as coisas a olhar para o espaço." />
        <Empty className="surface">
          <EmptyHeader>
            <EmptyTitle>Ainda não há plantas</EmptyTitle>
            <EmptyDescription>{isAdmin ? "Podes criar a planta inicial da Sala PST (já desenhada) ou começar uma do zero." : "Pede a um admin do inventário para criar a planta."}</EmptyDescription>
          </EmptyHeader>
          {isAdmin && (
            <div className="flex flex-wrap justify-center gap-2">
              <EnsureDefaultMapButton />
              <CreateMapDialog />
            </div>
          )}
        </Empty>
      </>
    );
  }

  const unlinked = map.shapes.filter((s) => !s.link && s.kind !== "fixture").length;
  return (
    <>
      <PageHead
        eyebrow="Inventário"
        title={map.name}
        description="Toca numa forma para ver o que lá está, ou procura um artigo para o realçar."
        actions={
          isAdmin && (
            <>
              <Button asChild variant="outline" className="h-11">
                <Link href={`/inventory/map/${map.id}/edit`}>
                  <Pencil /> Editar
                </Link>
              </Button>
              <CreateMapDialog />
            </>
          )
        }
      />
      {maps.length > 1 && (
        <nav aria-label="Plantas" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1">
          {maps.map((m) => (
            <Link key={m.id} href={`/inventory/map?m=${m.id}`} aria-current={m.id === map.id ? "page" : undefined} className={cn("inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm", m.id === map.id ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted")}>
              {m.name}
            </Link>
          ))}
        </nav>
      )}
      <MapView
        key={map.id}
        mapId={map.id}
        width={map.width}
        height={map.height}
        shapes={map.shapes}
        locations={locations.map((l) => ({ id: l.id, parentId: l.parentId, name: l.name }))}
        counts={shapeCounts(map.shapes, locations, counts)}
        canWrite={offersEdit}
        isAdmin={isAdmin}
        unlinked={unlinked}
      />
    </>
  );
}
