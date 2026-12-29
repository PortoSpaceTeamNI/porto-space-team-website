"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { removeStock, updateStock } from "../../_actions/stock";
import type { StockRow } from "@/lib/inventory/queries";
import { ActionSheet, FormRow } from "../action-sheet";
import { ConfirmDialog } from "../confirm";
import { useInventory } from "../inventory-context";
import { PurposeSelect, decodePurpose, encodePurpose } from "../purpose-select";
import { useRun } from "../use-run";

/** Editar lote (nome do lote, validade, dono) e apagar a linha de stock. Só quem pode editar. */
export function StockDetailsActions({ stock, canEditStock }: { stock: StockRow; canEditStock: boolean }) {
  const router = useRouter();
  const { can, offers, gate } = useInventory();
  const { run, pending, dialog } = useRun();
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [lot, setLot] = useState(stock.lot);
  const [expires, setExpires] = useState(stock.expiresOn ?? "");
  const [owner, setOwner] = useState(encodePurpose({ projectId: stock.ownerProjectId, departmentId: stock.ownerDepartmentId }));
  if (!offers("inventory:edit")) return null;

  if (can("inventory:edit") && !canEditStock)
    return (
      <Button variant="outline" className="h-11 gap-2" disabled title="Só o dono (projeto/departamento) ou um admin pode editar este lote.">
        <Lock /> Editar lote
      </Button>
    );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11 gap-2" onClick={() => gate("inventory:edit", () => setOpen(true))}>
          <Pencil /> Editar lote
        </Button>
        <Button variant="destructive" className="h-11 gap-2" onClick={() => gate("inventory:remove", () => setDel(true))}>
          <Trash2 /> Apagar lote
        </Button>
      </div>
      <ActionSheet
        open={open}
        onOpenChange={setOpen}
        title="Editar lote"
        submitLabel="Guardar"
        pending={pending}
        onSubmit={() =>
          run(() => updateStock({ stockId: stock.id, lot: lot.trim(), expiresOn: expires || null, owner: decodePurpose(owner), version: stock.version }), { success: "Lote guardado.", onOk: () => setOpen(false) })
        }
      >
        <FormRow label="Lote" htmlFor="sd-lot">
          <Input id="sd-lot" value={lot} onChange={(e) => setLot(e.target.value)} className="h-11" maxLength={100} />
        </FormRow>
        <FormRow label="Validade" htmlFor="sd-exp">
          <Input id="sd-exp" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="h-11" />
        </FormRow>
        <FormRow label="Dono" htmlFor="sd-owner">
          <PurposeSelect id="sd-owner" value={owner} onChange={setOwner} />
        </FormRow>
      </ActionSheet>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title="Apagar este lote?"
        description="Remove a linha de stock deste sítio (e a sua etiqueta). Para só reduzir a quantidade usa «Abater»."
        confirmLabel="Apagar lote"
        destructive
        onConfirm={() => {
          setDel(false);
          run(() => removeStock({ stockId: stock.id }), { success: "Lote apagado.", onOk: () => router.push(`/inventory/items/${stock.itemId}`) });
        }}
      />
      {dialog}
    </>
  );
}
