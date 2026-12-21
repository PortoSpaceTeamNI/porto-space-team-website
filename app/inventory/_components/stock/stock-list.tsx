import Link from "next/link";
import { MapPin } from "lucide-react";
import type { ReservationRow, StockRow } from "@/lib/inventory/queries";
import { fmtQty } from "@/lib/inventory/quantity";
import { CountStateBadge, qtyText } from "../badges";
import { EmptyState } from "../states";
import { fmtDate } from "../format";
import { OwnerText } from "../owner-text";
import { StockActions } from "./stock-actions";

/** Lotes de um artigo (um cartão por sítio) com as ações de cada lote. */
export function StockList({ stock, reservations }: { stock: StockRow[]; reservations: ReservationRow[] }) {
  if (stock.length === 0) return <EmptyState title="Sem stock registado" description="Usa «Receber stock» para dizer onde este artigo está guardado." />;
  return (
    <ul className="space-y-3">
      {stock.map((s) => (
        <li key={s.id} className="rounded-2xl border bg-card/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <Link href={`/inventory/locations/${s.locationId}`} className="flex items-center gap-1.5 text-sm font-medium hover:underline">
                <MapPin className="size-4 shrink-0 text-primary" aria-hidden /> <span className="truncate">{s.locationPath}</span>
              </Link>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <CountStateBadge state={s.countState} />
                {s.lot && <span>Lote {s.lot}</span>}
                {s.expiresOn && <span>Validade {fmtDate(s.expiresOn + "T12:00:00Z")}</span>}
                <span>
                  Dono: <OwnerText projectId={s.ownerProjectId} departmentId={s.ownerDepartmentId} />
                </span>
              </p>
            </div>
            <Link href={`/inventory/stock/${s.id}`} className="shrink-0 text-right" aria-label={`Abrir lote S${s.id}`}>
              <span className="block font-mono text-2xl font-semibold leading-none tabular-nums">{qtyText(s.quantity, s.countState)}</span>
              <span className="text-xs text-muted-foreground">{s.itemUnit}</span>
              {s.reserved > 0 && s.countState !== "uncounted" && <span className="mt-1 block text-xs text-amber-700 dark:text-amber-400">{fmtQty(s.free)} livres</span>}
            </Link>
          </div>
          <div className="mt-3">
            <StockActions stock={s} reservations={reservations.filter((r) => r.stockId === s.id)} />
          </div>
        </li>
      ))}
    </ul>
  );
}
