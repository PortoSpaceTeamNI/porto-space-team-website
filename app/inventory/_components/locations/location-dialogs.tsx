"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createLocation, deleteLocation, updateLocation } from "../../_actions/catalog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { subtreeIds } from "@/lib/inventory/tree";
import { useInventory } from "../inventory-context";
import { locationOptions } from "../part-b/location-options";
import { Picker } from "../part-b/picker";
import { useRun } from "../part-b/use-run";

type Loc = { id: number; parentId: number | null; name: string };

/** Criar sítio (inventory:edit). `parentId` fixo = sub-sítio de outro. */
export function CreateLocationDialog({ locations, defaultParentId = null, label = "Novo sítio" }: { locations: Loc[]; defaultParentId?: number | null; label?: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [parent, setParent] = useState<string | null>(defaultParentId != null ? String(defaultParentId) : null);
  const { pending, run } = useRun();
  const router = useRouter();
  const { gate } = useInventory();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = await run(() => createLocation({ name, description, parentId: parent ? Number(parent) : null }), { success: "Sítio criado." });
    if (r.ok) {
      setOpen(false);
      setName("");
      setDescription("");
      router.push(`/inventory/locations/${r.locationId}`);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? gate("inventory:edit", () => setOpen(true)) : setOpen(false))}>
      <DialogTrigger asChild>
        <Button className="h-11">
          <Plus /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>Armários, caixas, gavetas… qualquer sítio onde guardas coisas. Fica com um código L para a etiqueta.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="loc-name">Nome</Label>
            <Input id="loc-name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus className="h-11 text-base md:text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="loc-parent">Dentro de</Label>
            <Picker id="loc-parent" title="Dentro de…" options={locationOptions(locations)} value={parent} onChange={setParent} none="Nível de topo" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="loc-desc">Descrição (opcional)</Label>
            <Textarea id="loc-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="text-base md:text-sm" />
          </div>
          <DialogFooter className="pb-[env(safe-area-inset-bottom)]">
            <Button type="submit" className="h-11" disabled={pending || !name.trim()}>
              {pending ? "A criar…" : "Criar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Editar e apagar um sítio (inventory:admin). */
export function LocationAdminActions({ location, locations }: { location: Loc & { description: string; version: number }; locations: Loc[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(location.name);
  const [description, setDescription] = useState(location.description);
  const [parent, setParent] = useState<string | null>(location.parentId != null ? String(location.parentId) : null);
  const { pending, run } = useRun();
  const router = useRouter();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await run(() => updateLocation({ locationId: location.id, name, description, parentId: parent ? Number(parent) : null, version: location.version }), { success: "Sítio guardado." });
    if (r.ok) setOpen(false);
  }
  async function remove() {
    const r = await run(() => deleteLocation({ locationId: location.id }), { success: "Sítio apagado." });
    if (r.ok) router.push("/inventory/locations");
  }
  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="h-11">
            <Pencil /> Editar
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar sítio L{location.id}</DialogTitle>
            <DialogDescription>Mudar o «dentro de» move também tudo o que está lá.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="le-name">Nome</Label>
              <Input id="le-name" value={name} onChange={(e) => setName(e.target.value)} required className="h-11 text-base md:text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="le-parent">Dentro de</Label>
              <Picker id="le-parent" title="Dentro de…" options={locationOptions(locations, new Set(subtreeIds(locations, location.id)))} value={parent} onChange={setParent} none="Nível de topo" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="le-desc">Descrição</Label>
              <Textarea id="le-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="text-base md:text-sm" />
            </div>
            <DialogFooter className="pb-[env(safe-area-inset-bottom)]">
              <Button type="submit" className="h-11" disabled={pending || !name.trim()}>
                {pending ? "A guardar…" : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" className="h-11">
            <Trash2 /> Apagar
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar «{location.name}»?</AlertDialogTitle>
            <AlertDialogDescription>Só é possível se estiver vazio (sem sub-sítios, stock ou unidades). A etiqueta L{location.id} deixa de funcionar.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove} disabled={pending}>
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
