"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveInventoryItem } from "../../_actions/inventory";
import { FormDialog } from "../../_components/form-dialog";
import { ImageUpload } from "../../_components/image-upload";
import { useAction } from "../../_components/use-action";
import { ITEM_STATUSES, ITEM_STATUS_LABEL, type InventoryItemRow, type ItemStatus } from "../../_lib/inventory-shared";

export const selectCls = "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function ItemDialog({
  item,
  open,
  onClose,
  categories,
  locations,
  departments,
}: {
  item: InventoryItemRow | null;
  open: boolean;
  onClose: () => void;
  categories: string[];
  locations: string[];
  departments: { id: string; name: string }[];
}) {
  // Remonta o formulário a cada abertura para repor o estado.
  return open ? <Form key={item?.id ?? "new"} {...{ item, onClose, categories, locations, departments }} /> : null;
}

function Form({ item, onClose, categories, locations, departments }: { item: InventoryItemRow | null; onClose: () => void; categories: string[]; locations: string[]; departments: { id: string; name: string }[] }) {
  const { run, pending } = useAction();
  const [f, setF] = useState({
    name: item?.name ?? "",
    category: item?.category ?? "",
    quantity: String(item?.quantity ?? 1),
    minQuantity: item?.minQuantity != null ? String(item.minQuantity) : "",
    location: item?.location ?? "",
    status: (item?.status ?? "available") as ItemStatus,
    departmentId: item?.departmentId ?? "",
    serialNumber: item?.serialNumber ?? "",
    value: item?.valueCents != null ? String(item.valueCents / 100) : "",
    acquiredAt: item?.acquiredAt ? item.acquiredAt.slice(0, 10) : "",
    supplier: item?.supplier ?? "",
    photoUrl: item?.photoUrl ?? null,
    notes: item?.notes ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={item ? `Editar ${item.code}` : "Novo item"}
      pending={pending}
      onSubmit={() =>
        run(
          () =>
            saveInventoryItem({
              id: item?.id,
              name: f.name,
              category: f.category,
              quantity: Number(f.quantity) || 0,
              minQuantity: num(f.minQuantity),
              location: f.location,
              status: f.status,
              departmentId: f.departmentId || null,
              serialNumber: f.serialNumber,
              valueEuros: num(f.value),
              acquiredAt: f.acquiredAt,
              supplier: f.supplier,
              photoUrl: f.photoUrl,
              notes: f.notes,
            }),
          item ? "Item atualizado" : "Item criado",
          onClose,
        )
      }
    >
      <datalist id="inv-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="inv-locs">{locations.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2"><Label>Nome</Label><Input value={f.name} onChange={(e) => set("name", e.target.value)} required autoFocus /></div>
        <div className="space-y-1.5"><Label>Categoria</Label><Input list="inv-cats" value={f.category} onChange={(e) => set("category", e.target.value)} placeholder="Geral" /></div>
        <div className="space-y-1.5"><Label>Localização</Label><Input list="inv-locs" value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Ex.: Armário A2" /></div>
        <div className="space-y-1.5"><Label>Quantidade</Label><Input type="number" min={0} value={f.quantity} onChange={(e) => set("quantity", e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Stock mínimo (opcional)</Label><Input type="number" min={0} value={f.minQuantity} onChange={(e) => set("minQuantity", e.target.value)} /></div>
        <div className="space-y-1.5">
          <Label>Estado</Label>
          <select className={selectCls} value={f.status} onChange={(e) => set("status", e.target.value as ItemStatus)}>
            {ITEM_STATUSES.map((s) => <option key={s} value={s}>{ITEM_STATUS_LABEL[s]}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Departamento</Label>
          <select className={selectCls} value={f.departmentId} onChange={(e) => set("departmentId", e.target.value)}>
            <option value="">—</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div className="space-y-1.5"><Label>Nº de série</Label><Input value={f.serialNumber} onChange={(e) => set("serialNumber", e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Valor unitário (€)</Label><Input inputMode="decimal" value={f.value} onChange={(e) => set("value", e.target.value)} placeholder="0,00" /></div>
        <div className="space-y-1.5"><Label>Data de aquisição</Label><Input type="date" value={f.acquiredAt} onChange={(e) => set("acquiredAt", e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Fornecedor</Label><Input value={f.supplier} onChange={(e) => set("supplier", e.target.value)} /></div>
        <div className="sm:col-span-2"><ImageUpload label="Fotografia" value={f.photoUrl} onChange={(u) => set("photoUrl", u)} folder="inventory" /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label>Notas</Label><Textarea rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></div>
      </div>
    </FormDialog>
  );
}
