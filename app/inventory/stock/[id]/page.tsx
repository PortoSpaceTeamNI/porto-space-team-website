import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getStockDetail } from "@/lib/inventory/queries";
import { fmtQty } from "@/lib/inventory/quantity";
import { requireInventory } from "../../_lib/guard";
import { CountStateBadge, KindBadge, qtyText } from "../../_components/badges";
import { fmtDate } from "../../_components/format";
import { MovementsList } from "../../_components/movements-list";
import { OwnerText } from "../../_components/owner-text";
import { ReservationsList } from "../../_components/reservations-list";
import { PageHeader, Section } from "../../_components/states";
import { StockActions } from "../../_components/stock/stock-actions";
import { StockDetailsActions } from "../../_components/stock/stock-details";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lote" };

export default async function StockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const stockId = Number(id);
  if (!Number.isInteger(stockId) || stockId <= 0) notFound();
  const { actor } = await requireInventory("inventory:read");
  const d = await getStockDetail(actor, stockId);
  if (!d) notFound();
  const { stock, item, location, movements, reservations } = d;

  return (
    <>
      <PageHeader back={{ href: `/inventory/items/${stock.itemId}`, label: item.name }} eyebrow={`S${stock.id}`} title={item.name} description={`Lote em ${stock.locationPath}`} />
      <div className="space-y-5">
        <Section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-4xl font-semibold tabular-nums">{qtyText(stock.quantity, stock.countState)}</p>
              <p className="text-sm text-muted-foreground">
                {stock.itemUnit}
                {stock.reserved > 0 && stock.countState !== "uncounted" ? ` · ${fmtQty(stock.free)} livres, ${fmtQty(stock.reserved)} reservados` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <KindBadge kind={item.kind} />
              <CountStateBadge state={stock.countState} />
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Sítio</dt>
              <dd>
                {location ? (
                  <Link href={`/inventory/locations/${location.id}`} className="inline-flex items-center gap-1 hover:underline">
                    <MapPin className="size-3.5 text-primary" aria-hidden /> {stock.locationPath}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Lote</dt>
              <dd>{stock.lot || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Validade</dt>
              <dd>{stock.expiresOn ? fmtDate(stock.expiresOn + "T12:00:00Z") : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Dono</dt>
              <dd>
                <OwnerText projectId={stock.ownerProjectId} departmentId={stock.ownerDepartmentId} />
              </dd>
            </div>
          </dl>
          <div className="mt-4 space-y-3">
            <StockActions stock={stock} reservations={reservations} size="default" />
            <StockDetailsActions stock={stock} canEditStock={d.canEdit} />
          </div>
        </Section>
        {reservations.length > 0 && (
          <Section title="Reservas ativas">
            <ReservationsList reservations={reservations} />
          </Section>
        )}
        <Section title="Histórico deste lote">
          <MovementsList movements={movements} />
        </Section>
      </div>
    </>
  );
}
