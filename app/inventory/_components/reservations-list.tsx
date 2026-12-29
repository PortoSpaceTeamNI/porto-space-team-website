"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, CalendarClock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { release } from "../_actions/reservations";
import { fmtQty } from "@/lib/inventory/quantity";
import type { ReservationRow } from "@/lib/inventory/queries";
import { periodText } from "@/lib/inventory/rules";
import { ConfirmDialog } from "./confirm";
import { useRun } from "./use-run";

/** Reservas por cumprir (de um lote, unidade, artigo, ou todas) com botão de libertar para quem pode. */
export function ReservationsList({ reservations, showQty = true }: { reservations: ReservationRow[]; showQty?: boolean }) {
  const { run, pending, dialog } = useRun();
  const [target, setTarget] = useState<ReservationRow | null>(null);
  if (reservations.length === 0) return null;
  return (
    <>
      <ul className="space-y-2">
        {reservations.map((r) => {
          const Icon = r.upcoming ? CalendarClock : Bookmark;
          const when = periodText(r);
          return (
            <li key={r.id} className="flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-sm">
              <Icon className="size-4 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1 space-y-0.5">
                {r.item && (
                  <Link href={r.item.href} className="block font-medium hover:underline">
                    {r.item.name} <span className="font-mono text-xs font-normal text-muted-foreground">{r.item.code}</span>
                  </Link>
                )}
                <p className={r.item ? "" : "font-medium"}>
                  {showQty && r.stockId != null && <span className="font-mono">{fmtQty(r.quantity)} · </span>}
                  {r.label}
                  {when && <span className={r.upcoming ? "font-normal text-amber-700 dark:text-amber-400" : "font-normal text-muted-foreground"}> · {when}</span>}
                </p>
                <p className="text-xs break-words text-muted-foreground">{[r.note, r.userName, r.item?.where].filter(Boolean).join(" · ")}</p>
              </div>
              {r.canRelease && (
                <Button type="button" variant="outline" size="sm" className="h-10 shrink-0" disabled={pending} onClick={() => setTarget(r)}>
                  <Unlock /> <span className={r.item ? "max-sm:sr-only" : undefined}>{r.upcoming ? "Cancelar" : "Libertar"}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title={target?.upcoming ? "Cancelar esta reserva?" : "Libertar esta reserva?"}
        description={target ? [target.item?.name, target.label, target.note].filter(Boolean).join(" · ") : undefined}
        confirmLabel={target?.upcoming ? "Cancelar reserva" : "Libertar"}
        onConfirm={() => {
          const t = target;
          setTarget(null);
          if (t) run(() => release({ reservationId: t.id }), { success: t.upcoming ? "Reserva cancelada." : "Reserva libertada." });
        }}
      />
      {dialog}
    </>
  );
}
