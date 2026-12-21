"use client";

import { EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  deleteSponsor,
  deleteSponsorCategory,
  moveSponsor,
  moveSponsorCategory,
  saveSponsor,
  saveSponsorCategory,
} from "../../_actions/sponsors";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { ImageUpload } from "../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { MoveButtons } from "../../_components/move-buttons";
import { useAction } from "../../_components/use-action";

type Category = { id: string; name: Localized; tier: number; position: number };
type Sponsor = {
  id: string;
  categoryId: string;
  name: string;
  url: string | null;
  logoLight: string;
  logoDark: string | null;
  description: Localized | null;
  position: number;
  visible: boolean;
};
type CatDraft = { id?: string; name: Localized; tier: number };
type SpDraft = {
  id?: string;
  categoryId: string;
  name: string;
  url: string;
  logoLight: string | null;
  logoDark: string | null;
  description: Localized;
  visible: boolean;
};

export function SponsorsManager({ categories, sponsors }: { categories: Category[]; sponsors: Sponsor[] }) {
  const { run, pending } = useAction();
  const [cat, setCat] = useState<CatDraft | null>(null);
  const [sp, setSp] = useState<SpDraft | null>(null);

  return (
    <>
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => setCat({ name: emptyLocalized(), tier: 1 })}><Plus /> Nova categoria</Button>
        <Button
          disabled={categories.length === 0}
          onClick={() => setSp({ categoryId: categories[0].id, name: "", url: "", logoLight: null, logoDark: null, description: emptyLocalized(), visible: true })}
        >
          <Plus /> Novo patrocinador
        </Button>
      </div>

      <div className="space-y-6">
        {categories.map((c, ci) => {
          const list = sponsors.filter((s) => s.categoryId === c.id);
          return (
            <section key={c.id} className="space-y-2">
              <div className="flex items-center gap-2">
                <MoveButtons first={ci === 0} last={ci === categories.length - 1} disabled={pending} onMove={(d) => run(() => moveSponsorCategory(c.id, d))} />
                <h2 className="font-semibold">{c.name.pt}</h2>
                <Badge variant="outline">Escalão {c.tier}</Badge>
                <Button variant="ghost" size="icon-xs" aria-label="Editar categoria" onClick={() => setCat(c)}><Pencil /></Button>
                <ConfirmDialog
                  destructive
                  title={`Apagar categoria "${c.name.pt}"?`}
                  description={list.length ? "Ainda tem patrocinadores — terás de os mover ou apagar primeiro." : undefined}
                  confirmLabel="Apagar"
                  onConfirm={() => run(() => deleteSponsorCategory(c.id), "Categoria apagada")}
                  trigger={<Button variant="ghost" size="icon-xs" aria-label="Apagar categoria"><Trash2 /></Button>}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((s, i) => (
                  <Card key={s.id} className="flex items-center gap-3 p-3">
                    <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md bg-muted/60 p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.logoLight} alt="" className="max-h-full max-w-full object-contain" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate font-medium">
                        {s.name}
                        {!s.visible && <EyeOff className="size-3.5 text-muted-foreground" aria-label="Escondido" />}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{s.url ?? "sem link"}</p>
                    </div>
                    <div className="flex flex-col items-end">
                      <MoveButtons first={i === 0} last={i === list.length - 1} disabled={pending} onMove={(d) => run(() => moveSponsor(s.id, d))} />
                      <div className="flex">
                        <Button variant="ghost" size="icon-xs" aria-label="Editar" onClick={() => setSp({ ...s, url: s.url ?? "", description: s.description ?? emptyLocalized() })}><Pencil /></Button>
                        <ConfirmDialog
                          destructive
                          title={`Apagar ${s.name}?`}
                          confirmLabel="Apagar"
                          onConfirm={() => run(() => deleteSponsor(s.id), "Patrocinador apagado")}
                          trigger={<Button variant="ghost" size="icon-xs" aria-label="Apagar"><Trash2 /></Button>}
                        />
                      </div>
                    </div>
                  </Card>
                ))}
                {list.length === 0 && <p className="text-sm text-muted-foreground">Sem patrocinadores nesta categoria.</p>}
              </div>
            </section>
          );
        })}
        {categories.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Cria primeiro uma categoria (ex.: Patrocinador Principal).</p>}
      </div>

      <FormDialog
        open={!!cat}
        onClose={() => setCat(null)}
        title={cat?.id ? "Editar categoria" : "Nova categoria"}
        pending={pending}
        onSubmit={() => cat && run(() => saveSponsorCategory({ id: cat.id, name: cat.name, tier: cat.tier }), "Categoria guardada", () => setCat(null))}
      >
        {cat && (
          <>
            <LocalizedField label="Nome" required value={cat.name} onChange={(name) => setCat({ ...cat, name })} />
            <div className="space-y-1.5">
              <Label>Escalão (1 = maior destaque)</Label>
              <Input type="number" min={1} max={9} value={cat.tier} onChange={(e) => setCat({ ...cat, tier: Number(e.target.value) })} />
            </div>
          </>
        )}
      </FormDialog>

      <FormDialog
        open={!!sp}
        onClose={() => setSp(null)}
        title={sp?.id ? "Editar patrocinador" : "Novo patrocinador"}
        pending={pending}
        onSubmit={() =>
          sp &&
          run(
            () => saveSponsor({ ...sp, logoLight: sp.logoLight ?? "" }),
            "Patrocinador guardado",
            () => setSp(null),
          )
        }
      >
        {sp && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nome *</Label>
                <Input required value={sp.name} onChange={(e) => setSp({ ...sp, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria *</Label>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={sp.categoryId} onChange={(e) => setSp({ ...sp, categoryId: e.target.value })}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name.pt}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Website</Label>
              <Input type="url" placeholder="https://" value={sp.url} onChange={(e) => setSp({ ...sp, url: e.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <ImageUpload contain label="Logótipo (modo claro) *" folder="sponsors" value={sp.logoLight} onChange={(logoLight) => setSp({ ...sp, logoLight })} />
              <ImageUpload contain label="Logótipo (modo escuro)" folder="sponsors" value={sp.logoDark} onChange={(logoDark) => setSp({ ...sp, logoDark })} />
            </div>
            <LocalizedField label="Descrição (opcional)" multiline rows={3} value={sp.description} onChange={(description) => setSp({ ...sp, description })} />
            <label className="flex items-center gap-2 text-sm"><Switch checked={sp.visible} onCheckedChange={(visible) => setSp({ ...sp, visible })} /> Visível no site</label>
          </>
        )}
      </FormDialog>
    </>
  );
}
