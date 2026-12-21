import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, ImageOff } from "lucide-react";
import { getItemDetail } from "@/lib/inventory/queries";
import { fmtQty } from "@/lib/inventory/quantity";
import { requireInventory } from "../../_lib/guard";
import { KindBadge, LowStockBadge } from "../../_components/badges";
import { AssetsList } from "../../_components/assets/assets-list";
import { ItemToolbar } from "../../_components/items/item-toolbar";
import { MovementsList } from "../../_components/movements-list";
import { OwnerText } from "../../_components/owner-text";
import { ReservationsList } from "../../_components/reservations-list";
import { PageHeader, Section } from "../../_components/states";
import { StockList } from "../../_components/stock/stock-list";

export const dynamic = "force-dynamic";

export const metadata = { title: "Item" };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="surface p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-mono text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{children}</dd>
    </div>
  );
}

const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : null);

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) notFound();
  const { actor } = await requireInventory("inventory:read");
  const d = await getItemDetail(actor, itemId);
  if (!d) notFound();
  const { item, stock, assets, movements, reservations } = d;
  const showAssets = assets.length > 0 || item.kind === "tool" || item.kind === "flight_hw";
  const showStock = stock.length > 0 || item.kind !== "flight_hw" || !showAssets;
  const free = Math.max(item.totalQuantity - item.reservedQuantity, 0);
  const datasheet = safeUrl(item.datasheetUrl);
  const supplier = safeUrl(item.supplierUrl);

  return (
    <>
      <PageHeader
        back={{ href: "/inventory/items", label: "Itens" }}
        eyebrow={`I${item.id}`}
        title={item.name}
        description={item.categoryPath || "Sem categoria"}
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <KindBadge kind={item.kind} />
        {item.lowStock && <LowStockBadge />}
      </div>

      <div className="grid gap-5 md:grid-cols-[220px_1fr]">
        <div className="grid aspect-square w-full max-w-[220px] place-items-center overflow-hidden rounded-2xl border bg-muted">
          {item.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.photoUrl} alt={item.name} className="size-full object-cover" />
          ) : (
            <ImageOff className="size-8 text-muted-foreground/50" aria-hidden />
          )}
        </div>
        <div className="space-y-4">
          <ItemToolbar item={{ id: item.id, name: item.name, unit: item.unit, kind: item.kind }} canEditItem={d.canEdit} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {showStock && (
              <Stat
                label="Em stock"
                value={item.uncountedLots > 0 && item.totalQuantity === 0 ? "muitos" : `${item.approxLots > 0 ? "~" : ""}${fmtQty(item.totalQuantity)}`}
                hint={item.reservedQuantity > 0 ? `${fmtQty(free)} livres · ${fmtQty(item.reservedQuantity)} reservados` : item.unit}
              />
            )}
            {showAssets && <Stat label="Unidades" value={`${item.availableCount}/${item.assetCount}`} hint={item.reservedAssets > 0 ? `${item.reservedAssets} reservadas` : "disponíveis"} />}
            {item.minStock != null && <Stat label="Stock mínimo" value={fmtQty(item.minStock)} hint={item.lowStock ? "abaixo do mínimo" : "ok"} />}
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-5">
        {item.description && <p className="whitespace-pre-line text-sm">{item.description}</p>}
        <Section title="Detalhes">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <Detail label="Dono">
              <OwnerText projectId={item.ownerProjectId} departmentId={item.ownerDepartmentId} />
            </Detail>
            {item.manufacturer && <Detail label="Fabricante">{item.manufacturer}</Detail>}
            {item.mpn && <Detail label="Referência">{item.mpn}</Detail>}
            {item.package && <Detail label="Formato">{item.package}</Detail>}
            <Detail label="Unidade">{item.unit}</Detail>
            {item.hazardClass && <Detail label="Classe de perigo">{item.hazardClass}</Detail>}
            {item.storageNotes && <Detail label="Armazenamento">{item.storageNotes}</Detail>}
            {item.labelText && <Detail label="Texto da etiqueta">{item.labelText}</Detail>}
            {datasheet && (
              <Detail label="Datasheet">
                <a href={datasheet} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-primary hover:underline">
                  Abrir <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </Detail>
            )}
            {supplier && (
              <Detail label="Fornecedor">
                <a href={supplier} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-primary hover:underline">
                  Abrir <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </Detail>
            )}
          </dl>
        </Section>

        {showStock && (
          <Section title={`Stock por sítio (${stock.length})`}>
            <StockList stock={stock} reservations={reservations} />
          </Section>
        )}
        {showAssets && (
          <Section title={`Unidades (${assets.length})`}>
            <AssetsList itemId={item.id} assets={assets} reservations={reservations} />
          </Section>
        )}
        {reservations.length > 0 && (
          <Section title={`Reservas ativas (${reservations.length})`}>
            <ReservationsList reservations={reservations} />
          </Section>
        )}
        <Section title="Histórico" action={<Link href="/inventory/loans" className="text-xs text-primary hover:underline">Empréstimos</Link>}>
          <MovementsList movements={movements} />
        </Section>
      </div>
    </>
  );
}
