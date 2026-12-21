import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getAssetDetail } from "@/lib/inventory/queries";
import { requireInventory } from "../../_lib/guard";
import { AssetActions } from "../../_components/assets/asset-actions";
import { AssetStatusBadge, KindBadge } from "../../_components/badges";
import { fmtDate, fmtDateTime } from "../../_components/format";
import { MovementsList } from "../../_components/movements-list";
import { OwnerText } from "../../_components/owner-text";
import { ReservationsList } from "../../_components/reservations-list";
import { PageHeader, Section } from "../../_components/states";

export const dynamic = "force-dynamic";
export const metadata = { title: "Unidade" };

export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const assetId = Number(id);
  if (!Number.isInteger(assetId) || assetId <= 0) notFound();
  const { actor } = await requireInventory("inventory:read");
  const d = await getAssetDetail(actor, assetId);
  if (!d) notFound();
  const { asset, item, movements, reservations, loans } = d;

  return (
    <>
      <PageHeader back={{ href: `/inventory/items/${asset.itemId}`, label: item.name }} eyebrow={`A${asset.id}`} title={item.name} description={asset.serial ? `Série ${asset.serial}` : "Unidade"} />
      <div className="space-y-5">
        <Section>
          <div className="flex flex-wrap items-center gap-2">
            <AssetStatusBadge status={asset.status} />
            <KindBadge kind={item.kind} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Sítio</dt>
              <dd>
                {asset.locationId != null && asset.locationPath ? (
                  <Link href={`/inventory/locations/${asset.locationId}`} className="inline-flex items-center gap-1 hover:underline">
                    <MapPin className="size-3.5 text-primary" aria-hidden /> {asset.locationPath}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Condição</dt>
              <dd>{asset.condition || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Dono</dt>
              <dd>
                <OwnerText projectId={asset.ownerProjectId} departmentId={asset.ownerDepartmentId} />
              </dd>
            </div>
            {asset.loan && (
              <div>
                <dt className="text-xs text-muted-foreground">Emprestada a</dt>
                <dd>
                  {asset.loan.userName ?? "—"}
                  {asset.loan.dueAt ? ` · até ${fmtDate(asset.loan.dueAt)}` : ""}
                </dd>
              </div>
            )}
          </dl>
          {asset.notes && <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">{asset.notes}</p>}
          <div className="mt-4">
            <AssetActions asset={asset} size="default" />
          </div>
        </Section>
        {reservations.length > 0 && (
          <Section title="Reservas ativas">
            <ReservationsList reservations={reservations} showQty={false} />
          </Section>
        )}
        <Section title={`Empréstimos (${loans.length})`}>
          {loans.length === 0 ? (
            <p className="py-3 text-center text-sm text-muted-foreground">Nunca foi emprestada.</p>
          ) : (
            <ul className="divide-y text-sm">
              {loans.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="font-medium">{l.userName ?? "—"}</span>
                  <span className="text-xs text-muted-foreground">
                    {fmtDateTime(l.takenAt)} → {l.returnedAt ? fmtDateTime(l.returnedAt) : "em curso"}
                    {l.note ? ` · ${l.note}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Histórico">
          <MovementsList movements={movements} />
        </Section>
      </div>
    </>
  );
}
