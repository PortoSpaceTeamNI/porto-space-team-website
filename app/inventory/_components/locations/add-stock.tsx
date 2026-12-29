"use client";

import { PackagePlus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { createAssets } from "../../_actions/assets";
import { createItem } from "../../_actions/catalog";
import { receive } from "../../_actions/stock";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseQuantity } from "@/lib/inventory/quantity";
import type { ItemSummary } from "@/lib/inventory/queries";
import { useInventory } from "../inventory-context";
import { isUnitKind, KIND_LABEL } from "../part-b/format";
import { ItemSearch } from "../part-b/item-search";
import { useRun } from "../part-b/use-run";

type Kind = "consumable" | "tool" | "hazmat" | "flight_hw";
type Chosen = { id: number; name: string; kind: string; unit: string; isNew?: boolean };

/**
 * Acrescentar stock num sítio: escolhe um artigo que já existe ou cria um rápido
 * (nome + tipo). Consumíveis entram como lote com quantidade ("9+1", "~10", "+++");
 * ferramentas e hardware de voo entram como unidades (A…).
 */
export function AddStockDialog({ locationId, locationLabel, children }: { locationId: number; locationLabel: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("consumable");
  const [unit, setUnit] = useState("pcs");
  const [qty, setQty] = useState("1");
  const [lot, setLot] = useState("");
  const [expires, setExpires] = useState("");
  const [note, setNote] = useState("");
  const { pending, run } = useRun();
  const { gate } = useInventory();

  function reset() {
    setChosen(null);
    setCreating(false);
    setName("");
    setKind("consumable");
    setUnit("pcs");
    setQty("1");
    setLot("");
    setExpires("");
    setNote("");
  }

  const pickItem = (it: ItemSummary) => setChosen({ id: it.id, name: it.name, kind: it.kind, unit: it.unit });
  const unitKind = isUnitKind(chosen?.kind ?? (creating ? kind : "consumable"));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    let target = chosen;
    let parsed: ReturnType<typeof parseQuantity>;
    try {
      parsed = parseQuantity(qty);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Quantidade inválida.");
      return;
    }
    if (!target && creating) {
      if (!name.trim()) return;
      const r = await run(() => createItem({ name: name.trim(), kind, unit: unit.trim() || "pcs" }));
      if (!r.ok) return;
      target = { id: r.itemId, name: name.trim(), kind, unit, isNew: true };
    }
    if (!target) return;
    const item = target;
    const r = isUnitKind(item.kind)
      ? await run(() => createAssets({ itemId: item.id, count: Math.max(1, Math.min(50, Math.round(parsed.value) || 1)), locationId, notes: note }), { success: `${item.name}: unidades registadas em ${locationLabel}.` })
      : await run(
          () => receive({ itemId: item.id, locationId, quantity: parsed.value, countState: parsed.state, lot: lot || undefined, expiresOn: expires || null, note: note || undefined }),
          { success: `${item.name}: stock acrescentado a ${locationLabel}.` },
        );
    if (r.ok) {
      setOpen(false);
      reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (o) return gate("inventory:edit", () => setOpen(true)); setOpen(false); reset(); }}>
      <DialogTrigger asChild>
        {children ?? (
          <Button className="h-11">
            <PackagePlus /> Adicionar stock aqui
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Adicionar a {locationLabel}</DialogTitle>
          <DialogDescription>Escolhe um artigo existente ou cria um rápido. Podes completar os detalhes depois na página do artigo.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {!chosen && !creating && (
            <>
              <ItemSearch onPick={pickItem} autoFocus />
              <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setCreating(true)}>
                Não existe? Criar artigo rápido
              </Button>
            </>
          )}
          {chosen && (
            <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/40 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="font-medium">{chosen.name}</span> <span className="text-muted-foreground">· {KIND_LABEL[chosen.kind] ?? chosen.kind}</span>
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setChosen(null)}>
                Mudar
              </Button>
            </div>
          )}
          {creating && !chosen && (
            <div className="space-y-3 rounded-xl border p-3">
              <div className="space-y-1.5">
                <Label htmlFor="q-name">Nome do artigo</Label>
                <Input id="q-name" value={name} onChange={(e) => setName(e.target.value)} className="h-11 text-base md:text-sm" required autoFocus />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="q-kind">Tipo</Label>
                  <Select value={kind} onValueChange={(v) => setKind(v as Kind)}>
                    <SelectTrigger id="q-kind" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(KIND_LABEL).map(([k, l]) => (
                        <SelectItem key={k} value={k}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {!isUnitKind(kind) && (
                  <div className="space-y-1.5">
                    <Label htmlFor="q-unit">Unidade</Label>
                    <Input id="q-unit" value={unit} onChange={(e) => setUnit(e.target.value)} className="h-11 text-base md:text-sm" />
                  </div>
                )}
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={() => setCreating(false)}>
                Voltar à pesquisa
              </Button>
            </div>
          )}
          {(chosen || creating) && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="q-qty">{unitKind ? "Quantas unidades" : "Quantidade"}</Label>
                <Input id="q-qty" value={qty} onChange={(e) => setQty(e.target.value)} inputMode={unitKind ? "numeric" : "text"} className="h-11 text-base md:text-sm" required />
                {!unitKind && <p className="text-xs text-muted-foreground">Aceita 12, 9+1, ~10 (aproximado) ou +++ (não contado).</p>}
              </div>
              {!unitKind && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="q-lot">Lote (opcional)</Label>
                    <Input id="q-lot" value={lot} onChange={(e) => setLot(e.target.value)} className="h-11 text-base md:text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="q-exp">Validade (opcional)</Label>
                    <Input id="q-exp" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="h-11 text-base md:text-sm" />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="q-note">Nota (opcional)</Label>
                <Input id="q-note" value={note} onChange={(e) => setNote(e.target.value)} className="h-11 text-base md:text-sm" />
              </div>
            </div>
          )}
          <DialogFooter className="pb-[env(safe-area-inset-bottom)]">
            <Button type="submit" className="h-11" disabled={pending || (!chosen && !(creating && name.trim()))}>
              {pending ? "A guardar…" : "Adicionar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
