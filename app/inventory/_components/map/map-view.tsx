"use client";

import { MapPin, Pencil, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { InvLocation, InvMapShape } from "@/db/schema";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { parseMapLink } from "@/lib/inventory/codes";
import { pathLabel } from "@/lib/inventory/tree";
import { itemUnits, locationContents, type SlimAsset, type SlimStock } from "../../_actions/browse";
import { AddStockDialog } from "../locations/add-stock";
import { ASSET_STATUS_LABEL, qtyText } from "../part-b/format";
import { ItemSearch } from "../part-b/item-search";
import { KIND_LABEL, linkedLocation, shapesHolding } from "./geometry";
import { RoomCanvas } from "./room-canvas";

type Contents = { stock: SlimStock[]; assets: SlimAsset[] };

/** Planta para consultar: tocar numa forma mostra o que está no sítio ligado; procurar um artigo realça onde está. */
export function MapView({
  mapId, width, height, shapes, locations, counts, canWrite, isAdmin, unlinked,
}: {
  mapId: number;
  width: number;
  height: number;
  shapes: InvMapShape[];
  locations: Pick<InvLocation, "id" | "parentId" | "name">[];
  counts: Record<string, number>;
  canWrite: boolean;
  isAdmin: boolean;
  unlinked: number;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [contents, setContents] = useState<Contents | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingFor, setLoadingFor] = useState<number | null>(null);
  const [found, setFound] = useState<{ name: string; itemId: number; places: { locationId: number; text: string }[]; shapeIds: Set<string> } | null>(null);
  const [searching, setSearching] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  const shape = shapes.find((s) => s.id === selectedId) ?? null;
  const locId = shape ? linkedLocation(shape) : null;

  useEffect(() => {
    if (locId == null) return;
    let live = true;
    (async () => {
      setLoadingFor(locId);
      setLoadError(null);
      try {
        const r = await locationContents({ locationId: locId });
        if (!live) return;
        if (r.ok) setContents({ stock: r.stock, assets: r.assets });
        else setLoadError(r.error);
      } catch {
        if (live) setLoadError("Não foi possível carregar o conteúdo.");
      } finally {
        if (live) setLoadingFor(null);
      }
    })();
    return () => {
      live = false;
    };
  }, [locId]);

  function select(id: string | null) {
    setSelectedId(id);
    setContents(null);
    if (id) setTimeout(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  }

  async function findItem(itemId: number, name: string) {
    setSearching(true);
    try {
      const r = await itemUnits({ itemId });
      if (!r.ok) throw new Error(r.error);
      const locIds = [...r.stock.map((s) => s.locationId), ...r.assets.map((a) => a.locationId).filter((x): x is number => x != null)];
      const places = [...new Map([...r.stock.map((s) => [s.locationId, `${s.locationPath} — ${qtyText(s.quantity, s.countState, s.unit)}`] as const), ...r.assets.filter((a) => a.locationId != null).map((a) => [a.locationId!, `${a.locationPath} — unidade A${a.id}`] as const)]).entries()].map(([locationId, text]) => ({ locationId, text }));
      setFound({ name, itemId, places, shapeIds: shapesHolding(shapes, locations, locIds, itemId) });
      setSelectedId(null);
    } catch (e) {
      setFound(null);
      setLoadError(e instanceof Error ? e.message : "Erro ao procurar.");
    } finally {
      setSearching(false);
    }
  }

  const link = shape ? parseMapLink(shape.link) : null;

  return (
    <div className="space-y-4">
      {isAdmin && unlinked > 0 && (
        <Alert>
          <MapPin />
          <AlertTitle>{unlinked} {unlinked === 1 ? "forma ainda não está ligada" : "formas ainda não estão ligadas"} a um sítio</AlertTitle>
          <AlertDescription>
            Para tocar num armário e ver o que lá está, liga cada forma a um sítio (código L…) no editor.{" "}
            <Link href={`/inventory/map/${mapId}/edit`} className="font-medium text-primary underline-offset-4 hover:underline">
              Abrir o editor
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <section className="surface space-y-2 p-3" aria-label="Onde está…?">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Search className="size-4 text-primary" /> Onde está…?
        </p>
        <ItemSearch onPick={(it) => findItem(it.id, it.name)} placeholder="Procurar um artigo para o realçar na planta…" />
        {searching && <p className="text-sm text-muted-foreground">A procurar…</p>}
        {found && (
          <div className="rounded-xl border bg-muted/40 p-3 text-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium">
                {found.name}{" "}
                <Link href={`/inventory/items/${found.itemId}`} className="text-xs text-primary hover:underline">
                  ver artigo
                </Link>
              </p>
              <Button type="button" size="icon-sm" variant="ghost" onClick={() => setFound(null)} aria-label="Limpar realce">
                <X />
              </Button>
            </div>
            {found.places.length === 0 ? (
              <p className="text-muted-foreground">Não há stock nem unidades em lado nenhum.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {found.places.map((p) => (
                  <li key={p.locationId}>
                    <Link href={`/inventory/locations/${p.locationId}`} className="flex min-h-9 items-center text-muted-foreground hover:text-foreground">
                      {p.text}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {found.places.length > 0 && found.shapeIds.size === 0 && <p className="mt-2 text-xs text-muted-foreground">Nenhuma forma desta planta está ligada a estes sítios.</p>}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <RoomCanvas
          width={width} height={height} shapes={shapes} selectedId={selectedId} highlighted={found?.shapeIds} counts={counts}
          label="Planta da sala" onSelect={select}
        />
        <div ref={panel} className="surface scroll-mt-20 p-4" aria-live="polite">
          {!shape ? (
            <p className="text-sm text-muted-foreground">Toca numa forma da planta para ver o que lá está. Usa a pinça ou os botões +/− para aproximar.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold">{shape.label || "Sem nome"}</h2>
                  <Badge variant="outline">{KIND_LABEL[shape.kind]}</Badge>
                </div>
                <Button type="button" size="icon-sm" variant="ghost" onClick={() => select(null)} aria-label="Fechar">
                  <X />
                </Button>
              </div>
              {!link && (
                <p className="text-sm text-muted-foreground">
                  Esta forma não está ligada a nenhum sítio.{" "}
                  {isAdmin && (
                    <Link href={`/inventory/map/${mapId}/edit`} className="text-primary hover:underline">
                      Ligar no editor
                    </Link>
                  )}
                </p>
              )}
              {link && link.kind !== "L" && (
                <Button asChild variant="outline" className="h-11 w-full">
                  <Link href={link.kind === "C" ? "/inventory/items" : `/inventory/${{ I: "items", S: "stock", A: "assets" }[link.kind]}/${link.id}`}>
                    Abrir {link.kind === "C" ? "artigos" : `${link.kind}${link.id}`}
                  </Link>
                </Button>
              )}
              {locId != null && (
                <>
                  <p className="text-sm text-muted-foreground">
                    <Link href={`/inventory/locations/${locId}`} className="font-medium text-foreground hover:text-primary">
                      {pathLabel(locations, locId)}
                    </Link>{" "}
                    <span className="font-mono text-xs">L{locId}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {canWrite && <AddStockDialog locationId={locId} locationLabel={pathLabel(locations, locId)} />}
                    <Button asChild variant="outline" className="h-11">
                      <Link href={`/inventory/locations/${locId}`}>Abrir sítio</Link>
                    </Button>
                  </div>
                  {loadingFor === locId && (
                    <div className="space-y-2" aria-label="A carregar">
                      <Skeleton className="h-10" />
                      <Skeleton className="h-10" />
                    </div>
                  )}
                  {loadError && <p role="alert" className="text-sm text-destructive">{loadError}</p>}
                  {contents && loadingFor !== locId && (
                    <div className="space-y-1">
                      {contents.stock.length + contents.assets.length === 0 && <p className="text-sm text-muted-foreground">Vazio.</p>}
                      <ul className="max-h-[45dvh] divide-y overflow-y-auto rounded-xl border">
                        {contents.stock.map((s) => (
                          <li key={`s${s.id}`}>
                            <Link href={`/inventory/stock/${s.id}`} className="flex min-h-12 items-center gap-2 px-3 py-1.5 hover:bg-muted/60">
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm">{s.itemName}</span>
                                {s.locationId !== locId && <span className="block truncate text-xs text-muted-foreground">{s.locationPath}</span>}
                              </span>
                              <span className="text-sm font-semibold tabular-nums">{qtyText(s.quantity, s.countState, s.unit)}</span>
                            </Link>
                          </li>
                        ))}
                        {contents.assets.map((a) => (
                          <li key={`a${a.id}`}>
                            <Link href={`/inventory/assets/${a.id}`} className="flex min-h-12 items-center gap-2 px-3 py-1.5 hover:bg-muted/60">
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm">{a.itemName}</span>
                                <span className="block truncate font-mono text-xs text-muted-foreground">A{a.id}{a.serial ? ` · ${a.serial}` : ""}</span>
                              </span>
                              <Badge variant="secondary">{ASSET_STATUS_LABEL[a.status] ?? a.status}</Badge>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          {isAdmin && (
            <Button asChild variant="ghost" className="mt-3 h-11">
              <Link href={`/inventory/map/${mapId}/edit`}>
                <Pencil /> Editar planta
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
