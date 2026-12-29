"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowRightLeft, ArrowUpFromLine, ClipboardCheck, Lock, Trash2, Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { adjust, giveBack, move, take, writeOff } from "../../_actions/stock";
import { reserve } from "../../_actions/reservations";
import { canEdit, type Owner } from "@/lib/inventory/ownership";
import { fmtQty } from "@/lib/inventory/quantity";
import { periodText } from "@/lib/inventory/rules";
import type { ReservationRow, StockRow } from "@/lib/inventory/queries";
import type { InvCountState } from "@/db/schema";
import { ActionSheet, FormRow } from "../action-sheet";
import { qtyText } from "../badges";
import { useInventory } from "../inventory-context";
import { COUNT_STATE_LABELS } from "../labels";
import { NativeSelect } from "../native-select";
import { LocationSelect, PurposeSelect, decodePurpose } from "../purpose-select";
import { parseQtyText, QuantityInput } from "../quantity-input";
import { NO_DATES, ReserveDates } from "../reserve-dates";
import { useRun } from "../use-run";

type Mode = "take" | "return" | "move" | "adjust" | "writeoff" | "reserve";

export const stockOwner = (s: Pick<StockRow, "ownerProjectId" | "ownerDepartmentId">): Owner => ({ projectId: s.ownerProjectId, departmentId: s.ownerDepartmentId });

/**
 * Botões e folhas de ação de UM lote (tirar, devolver, mover, contar, abater, reservar).
 * Contar e abater só para quem pode editar o lote (dono/admin): o servidor também o impõe.
 */
export function StockActions({ stock, reservations, size = "sm" }: { stock: StockRow; reservations: ReservationRow[]; size?: "sm" | "default" }) {
  const { actor, can, offers, gate } = useInventory();
  const [mode, setMode] = useState<Mode | null>(null);
  const writable = offers("inventory:write");
  // quem ainda não pode (QR; Google no abater) toca e fica a saber porquê
  const mayEdit = offers("inventory:edit") && (!can("inventory:edit") || canEdit(actor, stockOwner(stock)));
  const uncounted = stock.countState === "uncounted";
  const h = size === "sm" ? "h-10" : "h-11";

  const btn = (m: Mode, label: string, icon: React.ReactNode, allowed: boolean, why: string) =>
    allowed ? (
      <Button key={m} type="button" variant="outline" size="sm" className={`${h} gap-1.5`} onClick={() => gate(m === "writeoff" ? "inventory:remove" : m === "adjust" ? "inventory:edit" : "inventory:write", () => setMode(m))}>
        {icon} {label}
      </Button>
    ) : (
      <Button key={m} type="button" variant="outline" size="sm" className={`${h} gap-1.5`} disabled title={why} aria-label={`${label} — ${why}`}>
        <Lock /> {label}
      </Button>
    );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {btn("take", "Tirar", <ArrowUpFromLine />, writable, "Sem permissão para alterar o inventário.")}
        {btn("return", "Devolver", <ArrowDownToLine />, writable, "Sem permissão para alterar o inventário.")}
        {btn("move", "Mover", <ArrowRightLeft />, writable, "Sem permissão para alterar o inventário.")}
        {btn("reserve", "Reservar", <Bookmark />, writable, "Sem permissão para alterar o inventário.")}
        {btn("adjust", "Contar", <ClipboardCheck />, mayEdit, "Só o dono (projeto/departamento) ou um admin pode acertar a contagem.")}
        {btn("writeoff", "Abater", <Trash2 />, mayEdit, "Só o dono (projeto/departamento) ou um admin pode abater.")}
      </div>
      {mode && <StockSheet key={mode} mode={mode} stock={stock} reservations={reservations} uncounted={uncounted} onClose={() => setMode(null)} />}
    </>
  );
}

function StockSheet({ mode, stock, reservations, uncounted, onClose }: { mode: Mode; stock: StockRow; reservations: ReservationRow[]; uncounted: boolean; onClose: () => void }) {
  const { run, pending, dialog } = useRun();
  const free = stock.free;
  const [qty, setQty] = useState(mode === "adjust" ? String(stock.quantity) : "1");
  const [purpose, setPurpose] = useState("");
  const [note, setNote] = useState("");
  const [reservationId, setReservationId] = useState("");
  const [toLocation, setToLocation] = useState("");
  const [state, setState] = useState<InvCountState>(stock.countState === "uncounted" ? "exact" : stock.countState);
  const [dates, setDates] = useState(NO_DATES);
  const n = parseQtyText(qty);
  const close = () => onClose();
  const { projectId, departmentId } = decodePurpose(purpose);

  const titles: Record<Mode, string> = {
    take: "Tirar do stock",
    return: "Devolver ao stock",
    move: "Mover para outro sítio",
    adjust: "Contar (acertar quantidade)",
    writeoff: "Abater (perdido / avariado)",
    reserve: "Reservar",
  };
  const submit: Record<Mode, string> = { take: "Tirar", return: "Devolver", move: "Mover", adjust: "Guardar contagem", writeoff: "Abater", reserve: "Reservar" };

  const needsQty = mode !== "adjust" || state !== "uncounted";
  const invalid =
    (needsQty && (n == null || n < 0 || (mode !== "adjust" && n === 0))) ||
    (mode === "move" && !toLocation) ||
    (mode === "reserve" && !note.trim()) ||
    (mode === "writeoff" && !note.trim()) ||
    (mode === "reserve" && !uncounted && n != null && n > stock.quantity);

  function onSubmit() {
    const quantity = n ?? 0;
    switch (mode) {
      case "take":
        return run((o) => take({ stockId: stock.id, quantity, projectId, departmentId, note: note.trim(), reservationId: reservationId ? Number(reservationId) : null, overrideReserved: o }), { success: "Stock atualizado.", onOk: close });
      case "return":
        return run(() => giveBack({ stockId: stock.id, quantity, projectId, departmentId, note: note.trim() }), { success: "Devolvido ao stock.", onOk: close });
      case "move":
        return run(() => move({ stockId: stock.id, toLocationId: Number(toLocation), quantity: uncounted ? stock.quantity : quantity, note: note.trim() }), { success: "Movido.", onOk: close });
      case "adjust":
        return run(() => adjust({ stockId: stock.id, counted: state === "uncounted" ? 0 : quantity, countState: state, note: note.trim() }), { success: "Contagem guardada.", onOk: close });
      case "writeoff":
        return run((o) => writeOff({ stockId: stock.id, quantity, note: note.trim(), overrideReserved: o }), { success: "Abatido.", onOk: close });
      case "reserve":
        return run(() => reserve({ stockId: stock.id, quantity, projectId, departmentId, note: note.trim(), startsOn: dates.startsOn || null, until: dates.until || null }), { success: "Reservado.", onOk: close });
    }
  }

  return (
    <>
      <ActionSheet
        open
        onOpenChange={(o) => !o && close()}
        title={titles[mode]}
        description={`${stock.itemName} · ${stock.locationPath} · ${qtyText(stock.quantity, stock.countState, stock.itemUnit)}${free < stock.quantity ? ` (${fmtQty(free)} livres)` : ""}`}
        submitLabel={submit[mode]}
        onSubmit={onSubmit}
        pending={pending}
        disabled={invalid}
        destructive={mode === "writeoff"}
      >
        {mode === "adjust" && (
          <FormRow label="Estado da contagem" htmlFor="count-state">
            <NativeSelect id="count-state" value={state} onChange={(e) => setState(e.target.value as InvCountState)} options={(Object.keys(COUNT_STATE_LABELS) as InvCountState[]).map((k) => ({ value: k, label: COUNT_STATE_LABELS[k] }))} />
          </FormRow>
        )}
        {needsQty && !(mode === "move" && uncounted) && (
          <FormRow label={mode === "adjust" ? `Quantidade contada (${stock.itemUnit})` : `Quantidade (${stock.itemUnit})`} htmlFor="qty" hint={mode === "adjust" ? undefined : "Podes escrever contas, ex.: 9+1."}>
            <QuantityInput id="qty" label="Quantidade" value={qty} onChange={setQty} autoFocus max={mode === "take" || mode === "writeoff" || mode === "move" ? (uncounted ? undefined : Math.max(stock.quantity, 0)) : undefined} />
          </FormRow>
        )}
        {mode === "move" && uncounted && <p className="text-sm text-muted-foreground">Este lote não está contado: muda o lote inteiro de sítio.</p>}
        {mode === "move" && (
          <FormRow label="Para onde" htmlFor="to">
            <LocationSelect id="to" value={toLocation} onChange={setToLocation} exclude={stock.locationId} />
          </FormRow>
        )}
        {(mode === "take" || mode === "return" || mode === "reserve") && (
          <FormRow label={mode === "return" ? "Devolver de que projeto/departamento?" : "Para quê (projeto / departamento)"} htmlFor="purpose">
            <PurposeSelect id="purpose" value={purpose} onChange={setPurpose} />
          </FormRow>
        )}
        {mode === "take" && reservations.length > 0 && (
          <FormRow label="Usar uma reserva" htmlFor="res" hint="Tirar de uma reserva gasta-a.">
            <NativeSelect id="res" value={reservationId} onChange={(e) => setReservationId(e.target.value)} placeholder="Não usar reserva" options={reservations.map((r) => ({ value: r.id, label: `${r.label}: ${fmtQty(r.quantity)} — ${r.note}${r.upcoming ? ` (${periodText(r)})` : ""}` }))} />
          </FormRow>
        )}
        {mode === "reserve" && <ReserveDates value={dates} onChange={setDates} />}
        <FormRow label={mode === "reserve" ? "Para quê? (obrigatório)" : mode === "writeoff" ? "Motivo (obrigatório)" : "Nota (opcional)"} htmlFor="note">
          <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
        </FormRow>
        {mode === "take" && !uncounted && stock.reserved > 0 && (
          <p className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
            Há {fmtQty(stock.reserved)} reservados neste lote. Se tirares mais do que o livre, vamos pedir-te confirmação.{" "}
            <Link href={`/inventory/stock/${stock.id}`} className="underline">Ver reservas</Link>
          </p>
        )}
      </ActionSheet>
      {dialog}
    </>
  );
}
