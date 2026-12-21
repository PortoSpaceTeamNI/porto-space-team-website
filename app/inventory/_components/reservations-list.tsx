"use client";

import { useState } from "react";
import { Bookmark, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { release } from "../_actions/reservations";
import { fmtQty } from "@/lib/inventory/quantity";
import type { ReservationRow } from "@/lib/inventory/queries";
import { ConfirmDialog } from "./confirm";
import { fmtDate } from "./format";
import { useRun } from "./use-run";

/** Reservas ativas (de um lote, unidade ou artigo) com botão de libertar para quem pode. */
export function ReservationsList({ reservations, showQty = true }: { reservations: ReservationRow[]; showQty?: boolean }) {
  const { run, pending, dialog } = useRun();
  const [target, setTarget] = useState<ReservationRow | null>(null);
  if (reservations.length === 0) return null;
  return (
    <>
      <ul className="space-y-2">
        {reservations.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-sm">
            <Bookmark className="size-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {showQty && r.stockId != null && <span className="font-mono">{fmtQty(r.quantity)} · </span>}
                {r.label}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {r.note}
                {r.userName ? ` · ${r.userName}` : ""}
                {r.until ? ` · até ${fmtDate(r.until + "T12:00:00Z")}` : ""}
              </p>
            </div>
            {r.canRelease && (
              <Button type="button" variant="outline" size="sm" className="h-10 shrink-0" disabled={pending} onClick={() => setTarget(r)}>
                <Unlock /> Libertar
              </Button>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title="Libertar esta reserva?"
        description={target ? `${target.label}: ${target.note}` : undefined}
        confirmLabel="Libertar"
        onConfirm={() => {
          const t = target;
          setTarget(null);
          if (t) run(() => release({ reservationId: t.id }), { success: "Reserva libertada." });
        }}
      />
      {dialog}
    </>
  );
}
