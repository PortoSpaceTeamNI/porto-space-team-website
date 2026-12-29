"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, MapPin, Plus, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createAssets } from "../../_actions/assets";
import type { AssetRow, ReservationRow } from "@/lib/inventory/queries";
import { periodText } from "@/lib/inventory/rules";
import type { InvAssetStatus } from "@/db/schema";
import { ActionSheet, FormRow } from "../action-sheet";
import { AssetStatusBadge } from "../badges";
import { EmptyState } from "../states";
import { fmtDate } from "../format";
import { useInventory } from "../inventory-context";
import { ASSET_STATUS_LABELS, EDITABLE_ASSET_STATUSES } from "../labels";
import { NativeSelect } from "../native-select";
import { LocationSelect, PurposeSelect, decodePurpose } from "../purpose-select";
import { QuantityInput, parseQtyText } from "../quantity-input";
import { useRun } from "../use-run";
import { AssetActions } from "./asset-actions";

/** Unidades (ferramentas / hardware de voo) de um artigo. */
export function AssetsList({ itemId, assets, reservations }: { itemId: number; assets: AssetRow[]; reservations: ReservationRow[] }) {
  if (assets.length === 0)
    return <EmptyState title="Sem unidades" description="Cada ferramenta ou peça com número de série é uma unidade que se pode emprestar." action={<AddAssetsButton itemId={itemId} />} />;
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {assets.map((a) => {
          const res = reservations.filter((r) => r.assetId === a.id);
          const overdue = a.loan?.dueAt && new Date(a.loan.dueAt) < new Date();
          return (
            <li key={a.id} className="rounded-2xl border bg-card/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <Link href={`/inventory/assets/${a.id}`} className="font-medium hover:underline">
                    <span className="font-mono">A{a.id}</span>
                    {a.serial && <span className="text-muted-foreground"> · {a.serial}</span>}
                  </Link>
                  {a.locationPath && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{a.locationPath}</span>
                    </p>
                  )}
                  {a.loan && (
                    <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><User className="size-3.5" aria-hidden /> {a.loan.userName ?? "—"}</span>
                      {a.loan.dueAt && (
                        <span className={`flex items-center gap-1 ${overdue ? "font-medium text-destructive" : ""}`}>
                          <CalendarClock className="size-3.5" aria-hidden /> {overdue ? "Atrasada desde" : "até"} {fmtDate(a.loan.dueAt)}
                        </span>
                      )}
                    </p>
                  )}
                  {a.condition && <p className="text-xs text-muted-foreground">Condição: {a.condition}</p>}
                  {res.length > 0 && <p className="text-xs text-amber-700 dark:text-amber-400">Reservada: {res.map((r) => [r.label, periodText(r)].filter(Boolean).join(" ")).join("; ")}</p>}
                </div>
                <AssetStatusBadge status={a.status} />
              </div>
              <div className="mt-3">
                <AssetActions asset={a} />
              </div>
            </li>
          );
        })}
      </ul>
      <AddAssetsButton itemId={itemId} />
    </div>
  );
}

export function AddAssetsButton({ itemId }: { itemId: number }) {
  const { offers, gate } = useInventory();
  const [open, setOpen] = useState(false);
  if (!offers("inventory:edit")) return null;
  return (
    <>
      <Button type="button" variant="outline" className="h-11 gap-2" onClick={() => gate("inventory:edit", () => setOpen(true))}>
        <Plus /> Adicionar unidades
      </Button>
      {open && <AddAssetsSheet itemId={itemId} onClose={() => setOpen(false)} />}
    </>
  );
}

function AddAssetsSheet({ itemId, onClose }: { itemId: number; onClose: () => void }) {
  const { can } = useInventory();
  const { run, pending, dialog } = useRun();
  const [count, setCount] = useState("1");
  const [serial, setSerial] = useState("");
  const [loc, setLoc] = useState("");
  const [status, setStatus] = useState<InvAssetStatus>("available");
  const [condition, setCondition] = useState("");
  const [owner, setOwner] = useState("");
  const n = parseQtyText(count);
  const valid = n != null && Number.isInteger(n) && n >= 1 && n <= 50;
  return (
    <>
      <ActionSheet
        open
        onOpenChange={(o) => !o && onClose()}
        title="Adicionar unidades"
        submitLabel="Adicionar"
        pending={pending}
        disabled={!valid}
        onSubmit={() =>
          run(() => createAssets({ itemId, count: n!, serial: n === 1 ? serial.trim() : "", locationId: loc ? Number(loc) : null, status: status as Exclude<InvAssetStatus, "on_loan">, condition: condition.trim(), owner: decodePurpose(owner) }), {
            success: n === 1 ? "Unidade criada." : "Unidades criadas.",
            onOk: onClose,
          })
        }
      >
        <FormRow label="Quantas unidades (1–50)" htmlFor="cnt">
          <QuantityInput id="cnt" label="Unidades" value={count} onChange={setCount} min={1} max={50} />
        </FormRow>
        {n === 1 && (
          <FormRow label="Número de série (opcional)" htmlFor="ser">
            <Input id="ser" value={serial} onChange={(e) => setSerial(e.target.value)} className="h-11" maxLength={200} />
          </FormRow>
        )}
        <FormRow label="Sítio habitual" htmlFor="aloc">
          <LocationSelect id="aloc" value={loc} onChange={setLoc} allowNone placeholder="Sem sítio" />
        </FormRow>
        <FormRow label="Estado" htmlFor="ast">
          <NativeSelect id="ast" value={status} onChange={(e) => setStatus(e.target.value as InvAssetStatus)} options={EDITABLE_ASSET_STATUSES.filter((s) => s !== "retired" || can("inventory:remove")).map((s) => ({ value: s, label: ASSET_STATUS_LABELS[s] }))} />
        </FormRow>
        <FormRow label="Condição (opcional)" htmlFor="acond">
          <Input id="acond" value={condition} onChange={(e) => setCondition(e.target.value)} className="h-11" maxLength={200} />
        </FormRow>
        <FormRow label="Dono" htmlFor="aowner">
          <PurposeSelect id="aowner" value={owner} onChange={setOwner} />
        </FormRow>
      </ActionSheet>
      {dialog}
    </>
  );
}
