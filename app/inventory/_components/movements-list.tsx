import Link from "next/link";
import type { MovementRow } from "@/lib/inventory/queries";
import { fmtQty } from "@/lib/inventory/quantity";
import { fmtAgo, fmtDateTime } from "./format";
import { MOVEMENT_LABELS } from "./labels";

/** Histórico de movimentos (auditoria). `showItem` junta o nome do artigo com ligação. */
export function MovementsList({ movements, showItem }: { movements: MovementRow[]; showItem?: boolean }) {
  if (movements.length === 0) return <p className="py-4 text-center text-sm text-muted-foreground">Ainda sem movimentos.</p>;
  return (
    <ul className="divide-y">
      {movements.map((m) => (
        <li key={m.id} className="flex items-start gap-3 py-2.5 text-sm">
          <span className={`mt-0.5 w-14 shrink-0 text-right font-mono tabular-nums ${m.quantity < 0 ? "text-destructive" : m.quantity > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
            {m.quantity === 0 ? "·" : `${m.quantity > 0 ? "+" : "−"}${fmtQty(Math.abs(m.quantity))}`}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate">
              <span className="font-medium">{MOVEMENT_LABELS[m.kind]}</span>
              {showItem && (
                <>
                  {" · "}
                  <Link href={`/inventory/items/${m.itemId}`} className="hover:underline">{m.itemName}</Link>
                </>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {m.userName ?? "—"}
              {m.note ? ` · ${m.note}` : ""}
            </p>
          </div>
          <time dateTime={new Date(m.at).toISOString()} title={fmtDateTime(m.at)} className="shrink-0 text-xs text-muted-foreground">
            {fmtAgo(m.at)}
          </time>
        </li>
      ))}
    </ul>
  );
}
