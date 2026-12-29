"use client";

import { useState } from "react";
import { Bookmark, HandHelping, Lock, Pencil, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { borrowAsset, giveBackAsset, updateAsset } from "../../_actions/assets";
import { reserve } from "../../_actions/reservations";
import { canEdit } from "@/lib/inventory/ownership";
import type { AssetRow } from "@/lib/inventory/queries";
import type { InvAssetStatus } from "@/db/schema";
import { ActionSheet, FormRow } from "../action-sheet";
import { dayInLisbon } from "../format";
import { useInventory } from "../inventory-context";
import { ASSET_STATUS_LABELS, EDITABLE_ASSET_STATUSES } from "../labels";
import { NativeSelect } from "../native-select";
import { LocationSelect, PurposeSelect, decodePurpose, encodePurpose } from "../purpose-select";
import { NO_DATES, ReserveDates } from "../reserve-dates";
import { useRun } from "../use-run";

type Mode = "borrow" | "return" | "edit" | "reserve";

/** Emprestar, devolver, mudar estado e reservar UMA unidade. */
export function AssetActions({ asset, size = "sm" }: { asset: AssetRow; size?: "sm" | "default" }) {
  const { actor, can, offers, gate } = useInventory();
  const [mode, setMode] = useState<Mode | null>(null);
  const writable = offers("inventory:write");
  const mayEdit = offers("inventory:edit") && (!can("inventory:edit") || canEdit(actor, { projectId: asset.ownerProjectId, departmentId: asset.ownerDepartmentId }));
  const h = size === "sm" ? "h-10" : "h-11";
  const mine = asset.loan?.userId === actor.userId;

  const b = (m: Mode, label: string, icon: React.ReactNode, allowed: boolean, why: string, disabledByState?: string) => {
    const off = !allowed || !!disabledByState;
    return (
      <Button key={m} type="button" variant="outline" size="sm" className={`${h} gap-1.5`} disabled={off} title={off ? (disabledByState ?? why) : undefined} onClick={() => gate(m === "edit" ? "inventory:edit" : "inventory:write", () => setMode(m))}>
        {off && !allowed ? <Lock /> : icon} {label}
      </Button>
    );
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {asset.status === "on_loan"
          ? b("return", mine ? "Devolver" : "Devolver (em nome de…)", <Undo2 />, writable, "Sem permissão para alterar o inventário.")
          : b("borrow", "Emprestar", <HandHelping />, writable, "Sem permissão para alterar o inventário.", asset.status !== "available" ? "Só se pode emprestar uma unidade disponível." : undefined)}
        {b("reserve", "Reservar", <Bookmark />, writable, "Sem permissão para alterar o inventário.", asset.status === "retired" ? "Esta unidade foi abatida." : undefined)}
        {b("edit", "Editar", <Pencil />, mayEdit, "Só o dono (projeto/departamento) ou um admin pode editar.")}
      </div>
      {mode && <AssetSheet key={mode} mode={mode} asset={asset} onClose={() => setMode(null)} />}
    </>
  );
}

function AssetSheet({ mode, asset, onClose }: { mode: Mode; asset: AssetRow; onClose: () => void }) {
  const { can } = useInventory();
  const { run, pending, dialog } = useRun();
  const [purpose, setPurpose] = useState(mode === "edit" ? encodePurpose({ projectId: asset.ownerProjectId, departmentId: asset.ownerDepartmentId }) : "");
  const [note, setNote] = useState("");
  const [due, setDue] = useState("");
  const [loc, setLoc] = useState(asset.locationId != null ? String(asset.locationId) : "");
  const [status, setStatus] = useState<InvAssetStatus>(asset.status);
  const [condition, setCondition] = useState(asset.condition);
  const [serial, setSerial] = useState(asset.serial);
  const [notes, setNotes] = useState(asset.notes);
  const [dates, setDates] = useState(NO_DATES);
  const { projectId, departmentId } = decodePurpose(purpose);

  const title = { borrow: "Emprestar", return: "Devolver unidade", edit: "Editar unidade", reserve: "Reservar unidade" }[mode];

  function submit() {
    switch (mode) {
      case "borrow":
        return run(
          (o) => borrowAsset({ assetId: asset.id, dueAt: due ? new Date(`${due}T23:59:00+00:00`).toISOString() : null, projectId, departmentId, note: note.trim(), overrideReserved: o }),
          { success: "Empréstimo registado.", onOk: onClose },
        );
      case "return":
        return run(() => giveBackAsset({ assetId: asset.id, locationId: loc ? Number(loc) : null, note: note.trim() }), { success: "Devolvida.", onOk: onClose });
      case "edit":
        return run(
          () =>
            updateAsset({
              assetId: asset.id, serial: serial.trim(), locationId: loc ? Number(loc) : null, condition: condition.trim(), notes: notes.trim(),
              status: asset.status === "on_loan" ? undefined : status, owner: { projectId, departmentId }, version: asset.version,
            }),
          { success: "Unidade guardada.", onOk: onClose },
        );
      case "reserve":
        return run(() => reserve({ assetId: asset.id, projectId, departmentId, note: note.trim(), startsOn: dates.startsOn || null, until: dates.until || null }), { success: "Reservada.", onOk: onClose });
    }
  }

  return (
    <>
      <ActionSheet
        open
        onOpenChange={(o) => !o && onClose()}
        title={title}
        description={`${asset.itemName} · A${asset.id}${asset.serial ? ` · ${asset.serial}` : ""}`}
        submitLabel={mode === "edit" ? "Guardar" : title}
        onSubmit={submit}
        pending={pending}
        disabled={mode === "reserve" && !note.trim()}
      >
        {mode === "borrow" && (
          <>
            <FormRow label="Devolver até (opcional)" htmlFor="due">
              <Input id="due" type="date" min={dayInLisbon(1)} value={due} onChange={(e) => setDue(e.target.value)} className="h-11" />
            </FormRow>
            <FormRow label="Para quê (projeto / departamento)" htmlFor="purpose">
              <PurposeSelect id="purpose" value={purpose} onChange={setPurpose} />
            </FormRow>
          </>
        )}
        {mode === "return" && (
          <FormRow label="Onde fica guardada" htmlFor="ret-loc">
            <LocationSelect id="ret-loc" value={loc} onChange={setLoc} allowNone placeholder="Manter o sítio habitual" />
          </FormRow>
        )}
        {mode === "reserve" && (
          <>
            <FormRow label="Para quem (projeto / departamento)" htmlFor="purpose">
              <PurposeSelect id="purpose" value={purpose} onChange={setPurpose} />
            </FormRow>
            <ReserveDates value={dates} onChange={setDates} />
          </>
        )}
        {mode === "edit" && (
          <>
            {asset.status !== "on_loan" ? (
              <FormRow label="Estado" htmlFor="status">
                <NativeSelect id="status" value={status} onChange={(e) => setStatus(e.target.value as InvAssetStatus)} options={EDITABLE_ASSET_STATUSES.filter((s) => s !== "retired" || asset.status === s || can("inventory:remove")).map((s) => ({ value: s, label: ASSET_STATUS_LABELS[s] }))} />
              </FormRow>
            ) : (
              <p className="text-sm text-muted-foreground">Está emprestada: devolve-a primeiro para mudar o estado.</p>
            )}
            <FormRow label="Sítio habitual" htmlFor="loc">
              <LocationSelect id="loc" value={loc} onChange={setLoc} allowNone placeholder="Sem sítio" />
            </FormRow>
            <FormRow label="Número de série" htmlFor="serial">
              <Input id="serial" value={serial} onChange={(e) => setSerial(e.target.value)} className="h-11" maxLength={200} />
            </FormRow>
            <FormRow label="Condição" htmlFor="cond">
              <Input id="cond" value={condition} onChange={(e) => setCondition(e.target.value)} className="h-11" maxLength={200} />
            </FormRow>
            <FormRow label="Dono" htmlFor="owner">
              <PurposeSelect id="owner" value={purpose} onChange={setPurpose} />
            </FormRow>
            <FormRow label="Notas" htmlFor="notes">
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} />
            </FormRow>
          </>
        )}
        {mode !== "edit" && (
          <FormRow label={mode === "reserve" ? "Para quê? (obrigatório)" : "Nota (opcional)"} htmlFor="note">
            <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
          </FormRow>
        )}
      </ActionSheet>
      {dialog}
    </>
  );
}
