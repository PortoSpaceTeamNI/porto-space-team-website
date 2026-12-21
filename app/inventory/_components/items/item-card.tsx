import Link from "next/link";
import { ImageOff } from "lucide-react";
import type { ItemSummary } from "@/lib/inventory/queries";
import { fmtQty } from "@/lib/inventory/quantity";
import { KindBadge, LowStockBadge } from "../badges";

/** Texto curto da disponibilidade: "3/5 disponíveis" ou "120 pcs (80 livres)". */
export function availability(it: ItemSummary): string {
  const parts: string[] = [];
  if (it.assetCount > 0) parts.push(`${it.availableCount}/${it.assetCount} unidades disponíveis`);
  if (it.totalQuantity > 0 || it.uncountedLots > 0 || it.assetCount === 0) {
    if (it.uncountedLots > 0 && it.totalQuantity === 0) parts.push("quantidade por contar");
    else {
      const free = Math.max(it.totalQuantity - it.reservedQuantity, 0);
      const base = `${it.approxLots > 0 ? "~" : ""}${fmtQty(it.totalQuantity)} ${it.unit}`;
      parts.push(it.reservedQuantity > 0 ? `${base} (${fmtQty(free)} livres)` : base);
    }
  }
  return parts.join(" · ");
}

export function ItemCard({ item }: { item: ItemSummary }) {
  return (
    <Link href={`/inventory/items/${item.id}`} className="surface flex min-h-[72px] items-center gap-3 p-3 transition-colors hover:border-primary/40 active:bg-muted/60">
      <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted">
        {item.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <ImageOff className="size-5 text-muted-foreground/60" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate font-medium">{item.name}</p>
        <p className="truncate text-xs text-muted-foreground">{item.categoryPath || "Sem categoria"}</p>
        <p className="truncate font-mono text-xs">{availability(item)}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <KindBadge kind={item.kind} />
        {item.lowStock && <LowStockBadge />}
      </div>
    </Link>
  );
}
