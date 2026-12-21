"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createItem, updateItem } from "../../_actions/catalog";
import type { InvItem, InvKind } from "@/db/schema";
import { FormRow } from "../action-sheet";
import { useInventory } from "../inventory-context";
import { KIND_LABELS, KIND_ORDER } from "../labels";
import { NativeSelect } from "../native-select";
import { PurposeSelect, decodePurpose, encodePurpose } from "../purpose-select";
import { parseQtyText } from "../quantity-input";
import { PhotoField } from "./photo-field";

/** Criar / editar artigo. `item` presente = edição (usa `version` para detetar edições simultâneas). */
export function ItemForm({ item }: { item?: InvItem }) {
  const router = useRouter();
  const { categories } = useInventory();
  const [pending, setPending] = useState(false);
  const [f, setF] = useState({
    name: item?.name ?? "",
    kind: (item?.kind ?? "consumable") as InvKind,
    categoryId: item?.categoryId != null ? String(item.categoryId) : "",
    description: item?.description ?? "",
    manufacturer: item?.manufacturer ?? "",
    mpn: item?.mpn ?? "",
    package: item?.package ?? "",
    unit: item?.unit ?? "pcs",
    minStock: item?.minStock != null ? String(item.minStock) : "",
    hazardClass: item?.hazardClass ?? "",
    storageNotes: item?.storageNotes ?? "",
    supplierUrl: item?.supplierUrl ?? "",
    datasheetUrl: item?.datasheetUrl ?? "",
    labelText: item?.labelText ?? "",
    photoUrl: item?.photoUrl ?? "",
    owner: encodePurpose({ projectId: item?.ownerProjectId ?? null, departmentId: item?.ownerDepartmentId ?? null }),
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const minStock = f.minStock.trim() === "" ? null : parseQtyText(f.minStock);
  const invalid = !f.name.trim() || (f.minStock.trim() !== "" && minStock == null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (invalid || pending) return;
    setPending(true);
    try {
      const payload = {
        name: f.name.trim(), kind: f.kind, categoryId: f.categoryId ? Number(f.categoryId) : null, description: f.description.trim(),
        manufacturer: f.manufacturer.trim(), mpn: f.mpn.trim(), package: f.package.trim(), unit: f.unit.trim() || "pcs", minStock,
        hazardClass: f.hazardClass.trim(), storageNotes: f.storageNotes.trim(), supplierUrl: f.supplierUrl.trim(), datasheetUrl: f.datasheetUrl.trim(),
        labelText: f.labelText.trim(), photoUrl: f.photoUrl, owner: decodePurpose(f.owner),
      };
      const r = item ? await updateItem({ ...payload, itemId: item.id, version: item.version }) : await createItem(payload);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(item ? "Item guardado." : "Item criado.");
      router.push(`/inventory/items/${"itemId" in r ? r.itemId : item!.id}`);
      router.refresh();
    } catch {
      toast.error("Sem ligação ao servidor. Tenta novamente.");
    } finally {
      setPending(false);
    }
  }

  const input = (k: "manufacturer" | "mpn" | "package" | "hazardClass" | "labelText" | "supplierUrl" | "datasheetUrl", label: string, hint?: string, type = "text") => (
    <FormRow label={label} htmlFor={`f-${k}`} hint={hint}>
      <Input id={`f-${k}`} type={type} value={f[k]} onChange={(e) => set(k, e.target.value)} className="h-11" maxLength={k.endsWith("Url") ? 1000 : 200} inputMode={type === "url" ? "url" : undefined} />
    </FormRow>
  );

  return (
    <form onSubmit={submit} className="space-y-6 [&_label]:text-sm">
      <section className="surface space-y-4 p-4 sm:p-5">
        <PhotoField value={f.photoUrl} onChange={(u) => set("photoUrl", u)} />
        <FormRow label="Nome *" htmlFor="f-name">
          <Input id="f-name" value={f.name} onChange={(e) => set("name", e.target.value)} required maxLength={300} className="h-11" autoFocus={!item} />
        </FormRow>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormRow label="Tipo" htmlFor="f-kind">
            <NativeSelect id="f-kind" value={f.kind} onChange={(e) => set("kind", e.target.value as InvKind)} options={KIND_ORDER.map((k) => ({ value: k, label: KIND_LABELS[k] }))} />
          </FormRow>
          <FormRow label="Categoria" htmlFor="f-cat">
            <NativeSelect id="f-cat" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)} placeholder="Sem categoria" options={categories.map((c) => ({ value: c.id, label: c.path }))} />
          </FormRow>
        </div>
        <FormRow label="Descrição" htmlFor="f-desc">
          <Textarea id="f-desc" value={f.description} onChange={(e) => set("description", e.target.value)} rows={3} maxLength={2000} />
        </FormRow>
      </section>

      <section className="surface space-y-4 p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Detalhes</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {input("manufacturer", "Fabricante")}
          {input("mpn", "Referência (MPN)")}
          {input("package", "Encapsulamento / formato")}
          <FormRow label="Unidade" htmlFor="f-unit" hint="pcs, m, g, ml…">
            <Input id="f-unit" value={f.unit} onChange={(e) => set("unit", e.target.value)} className="h-11" maxLength={20} />
          </FormRow>
          <FormRow label="Stock mínimo (avisa quando estiver abaixo)" htmlFor="f-min">
            <Input id="f-min" inputMode="decimal" value={f.minStock} onChange={(e) => set("minStock", e.target.value)} className="h-11" aria-invalid={f.minStock.trim() !== "" && minStock == null} />
          </FormRow>
          {input("hazardClass", "Classe de perigo", "Só para materiais perigosos.")}
        </div>
        <FormRow label="Notas de armazenamento" htmlFor="f-store">
          <Textarea id="f-store" value={f.storageNotes} onChange={(e) => set("storageNotes", e.target.value)} rows={2} maxLength={2000} />
        </FormRow>
        <div className="grid gap-4 sm:grid-cols-2">
          {input("datasheetUrl", "Datasheet (link)", undefined, "url")}
          {input("supplierUrl", "Fornecedor (link)", undefined, "url")}
          {input("labelText", "Texto curto da etiqueta", "Aparece na etiqueta em vez do nome completo.")}
          <FormRow label="Dono" htmlFor="f-owner" hint="Quem pode editar, contar e abater.">
            <PurposeSelect id="f-owner" value={f.owner} onChange={(v) => set("owner", v)} />
          </FormRow>
        </div>
      </section>

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 flex gap-2 md:static">
        <Button type="button" variant="outline" className="h-12 flex-1 bg-background" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" className="h-12 flex-[2]" disabled={invalid || pending}>
          {pending && <Loader2 className="animate-spin" />} {item ? "Guardar alterações" : "Criar item"}
        </Button>
      </div>
    </form>
  );
}
