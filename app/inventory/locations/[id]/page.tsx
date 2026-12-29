import { Map as MapIcon, Printer } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getLocationDetail, getLocationSubtreeContents, listLocationCounts, listLocations, type AssetRow, type StockRow } from "@/lib/inventory/queries";
import { AddStockDialog } from "../../_components/locations/add-stock";
import { CreateLocationDialog, LocationAdminActions } from "../../_components/locations/location-dialogs";
import { ASSET_STATUS_LABEL, fmtDay, qtyText } from "../../_components/part-b/format";
import { pageGuard } from "../../_components/part-b/guard";
import { PageHead } from "../../_components/part-b/page-head";

export const dynamic = "force-dynamic";

function StockList({ rows }: { rows: StockRow[] }) {
  return (
    <ul className="divide-y">
      {rows.map((s) => (
        <li key={s.id}>
          <Link href={`/inventory/stock/${s.id}`} className="flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-muted/60">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{s.itemName}</p>
              <p className="truncate text-xs text-muted-foreground">
                <span className="font-mono">S{s.id}</span>
                {s.lot ? ` · lote ${s.lot}` : ""}
                {s.expiresOn ? ` · validade ${fmtDay(s.expiresOn)}` : ""}
                {s.reserved > 0 ? ` · ${s.reserved} reservado` : ""}
              </p>
            </div>
            <span className="text-sm font-semibold tabular-nums">{qtyText(s.quantity, s.countState, s.itemUnit)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AssetList({ rows }: { rows: AssetRow[] }) {
  return (
    <ul className="divide-y">
      {rows.map((a) => (
        <li key={a.id}>
          <Link href={`/inventory/assets/${a.id}`} className="flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-muted/60">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.itemName}</p>
              <p className="truncate text-xs text-muted-foreground">
                <span className="font-mono">A{a.id}</span>
                {a.serial ? ` · n.º série ${a.serial}` : ""}
                {a.loan?.userName ? ` · com ${a.loan.userName}` : ""}
              </p>
            </div>
            <Badge variant={a.status === "available" ? "secondary" : "outline"}>{ASSET_STATUS_LABEL[a.status] ?? a.status}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function LocationPage({ params }: { params: Promise<{ id: string }> }) {
  const { offersEdit, isAdmin } = await pageGuard("inventory:read");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const detail = await getLocationDetail(id);
  if (!detail) notFound();
  const [deep, all, counts] = await Promise.all([getLocationSubtreeContents(id), listLocations(), listLocationCounts()]);
  const { location, path, children, stock, assets } = detail;
  const hereStock = new Set(stock.map((s) => s.id));
  const hereAssets = new Set(assets.map((a) => a.id));
  const deepStock = deep.stock.filter((s) => !hereStock.has(s.id));
  const deepAssets = deep.assets.filter((a) => !hereAssets.has(a.id));
  const countOf = (cid: number) => {
    const c = counts.find((x) => x.locationId === cid);
    return (c?.stockLots ?? 0) + (c?.assets ?? 0);
  };
  const fullPath = [...path, location].map((p) => p.name).join(" / ");

  return (
    <>
      <nav aria-label="Caminho" className="mb-2 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        <Link href="/inventory/locations" className="rounded-md px-1 py-1.5 hover:text-foreground">
          Sítios
        </Link>
        {path.map((p) => (
          <span key={p.id} className="flex items-center gap-1">
            <span aria-hidden>/</span>
            <Link href={`/inventory/locations/${p.id}`} className="rounded-md px-1 py-1.5 hover:text-foreground">
              {p.name}
            </Link>
          </span>
        ))}
      </nav>
      <PageHead
        eyebrow={`L${location.id}`}
        title={location.name}
        description={location.description || undefined}
        actions={
          <>
            {offersEdit && (
              <AddStockDialog locationId={location.id} locationLabel={fullPath} />
            )}
            {offersEdit && <CreateLocationDialog locations={all} defaultParentId={location.id} label="Sub-sítio" />}
            <Button asChild variant="outline" className="h-11">
              <Link href={`/inventory/print?codes=L${location.id}`}>
                <Printer /> Etiqueta
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <Link href="/inventory/map">
                <MapIcon /> Planta
              </Link>
            </Button>
            {isAdmin && <LocationAdminActions location={location} locations={all} />}
          </>
        }
      />

      <div className="space-y-6">
        {children.length > 0 && (
          <section aria-labelledby="h-kids">
            <h2 id="h-kids" className="mb-2 text-sm font-semibold">
              Sub-sítios ({children.length})
            </h2>
            <ul className="surface divide-y overflow-hidden">
              {children.map((c) => (
                <li key={c.id}>
                  <Link href={`/inventory/locations/${c.id}`} className="flex min-h-12 items-center gap-3 px-3 py-2 hover:bg-muted/60">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">L{c.id}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{countOf(c.id)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="h-stock">
          <h2 id="h-stock" className="mb-2 text-sm font-semibold">
            Aqui ({stock.length + assets.length})
          </h2>
          {stock.length + assets.length === 0 ? (
            <p className="surface p-4 text-sm text-muted-foreground">Não há nada guardado diretamente aqui{offersEdit ? ". Usa «Adicionar stock aqui»." : "."}</p>
          ) : (
            <div className="surface divide-y overflow-hidden">
              {stock.length > 0 && <StockList rows={stock} />}
              {assets.length > 0 && <AssetList rows={assets} />}
            </div>
          )}
        </section>

        {deepStock.length + deepAssets.length > 0 && (
          <section aria-labelledby="h-deep">
            <h2 id="h-deep" className="mb-2 text-sm font-semibold">
              Nos sub-sítios ({deepStock.length + deepAssets.length})
            </h2>
            <div className="surface divide-y overflow-hidden">
              {deepStock.length > 0 && <DeepStock rows={deepStock} />}
              {deepAssets.length > 0 && <AssetList rows={deepAssets} />}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function DeepStock({ rows }: { rows: StockRow[] }) {
  return (
    <ul className="divide-y">
      {rows.map((s) => (
        <li key={s.id}>
          <Link href={`/inventory/stock/${s.id}`} className="flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-muted/60">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{s.itemName}</p>
              <p className="truncate text-xs text-muted-foreground">{s.locationPath}</p>
            </div>
            <span className="text-sm font-semibold tabular-nums">{qtyText(s.quantity, s.countState, s.itemUnit)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
