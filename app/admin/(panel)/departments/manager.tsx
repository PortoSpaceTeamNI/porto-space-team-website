"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  deleteDepartment,
  moveDepartment,
  saveDepartment,
  setDepartmentFlag,
} from "../../_actions/departments";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { MoveButtons } from "../../_components/move-buttons";
import { slugify } from "../../_components/slug";
import { useAction } from "../../_components/use-action";

type Item = {
  id: string;
  slug: string;
  code: string;
  name: Localized;
  description: Localized;
  skills: Localized[];
  open: boolean;
  visible: boolean;
  applications: number;
};

type Draft = {
  id?: string;
  slug: string;
  code: string;
  name: Localized;
  description: Localized;
  skills: Localized;
  open: boolean;
  visible: boolean;
};

const blank = (): Draft => ({
  slug: "",
  code: "",
  name: emptyLocalized(),
  description: emptyLocalized(),
  skills: emptyLocalized(),
  open: true,
  visible: true,
});

export function DepartmentsManager({ items }: { items: Item[] }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);

  function edit(d: Item) {
    setSlugTouched(true);
    setDraft({
      id: d.id,
      slug: d.slug,
      code: d.code,
      name: d.name,
      description: d.description,
      skills: { pt: d.skills.map((s) => s.pt).join("\n"), en: d.skills.map((s) => s.en).join("\n") },
      open: d.open,
      visible: d.visible,
    });
  }

  function submit() {
    if (!draft) return;
    const pt = draft.skills.pt.split("\n").map((s) => s.trim()).filter(Boolean);
    const en = draft.skills.en.split("\n").map((s) => s.trim()).filter(Boolean);
    if (pt.length !== en.length) {
      toast.error(`Competências: ${pt.length} em PT e ${en.length} em EN. Têm de corresponder, uma por linha.`);
      return;
    }
    run(
      () => saveDepartment({ ...draft, skills: pt.map((p, i) => ({ pt: p, en: en[i] })) }),
      "Departamento guardado",
      () => setDraft(null),
    );
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button
          onClick={() => {
            setSlugTouched(false);
            setDraft(blank());
          }}
        >
          <Plus /> Novo departamento
        </Button>
      </div>

      <div className="grid gap-3">
        {items.map((d, i) => (
          <Card key={d.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <MoveButtons
              first={i === 0}
              last={i === items.length - 1}
              disabled={pending}
              onMove={(dir) => run(() => moveDepartment(d.id, dir))}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono">{d.code}</Badge>
                <span className="font-medium">{d.name.pt}</span>
                {!d.visible && <Badge variant="secondary">Escondido</Badge>}
                {d.applications > 0 && <Badge variant="secondary">{d.applications} candidaturas</Badge>}
              </div>
              <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{d.description.pt}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={d.open}
                  disabled={pending}
                  onCheckedChange={(v) => run(() => setDepartmentFlag(d.id, "open", v))}
                />
                Aberto
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={d.visible}
                  disabled={pending}
                  onCheckedChange={(v) => run(() => setDepartmentFlag(d.id, "visible", v))}
                />
                Visível
              </label>
              <div className="flex">
                <Button variant="ghost" size="icon-sm" aria-label="Editar" onClick={() => edit(d)}>
                  <Pencil />
                </Button>
                <ConfirmDialog
                  destructive
                  title={`Apagar "${d.name.pt}"?`}
                  description={
                    d.applications > 0
                      ? "Tem candidaturas associadas, por isso não pode ser apagado. Esconde-o em vez disso."
                      : "Esta ação é permanente."
                  }
                  confirmLabel="Apagar"
                  onConfirm={() => run(() => deleteDepartment(d.id), "Departamento apagado")}
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label="Apagar">
                      <Trash2 />
                    </Button>
                  }
                />
              </div>
            </div>
          </Card>
        ))}
        {items.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há departamentos.</p>}
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Editar departamento" : "Novo departamento"}</DialogTitle>
            <DialogDescription>Conteúdo bilingue. O ponto vermelho indica uma língua por preencher.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-4">
              <LocalizedField
                label="Nome"
                required
                value={draft.name}
                onChange={(name) =>
                  setDraft({ ...draft, name, slug: slugTouched ? draft.slug : slugify(name.en || name.pt) })
                }
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Código *</Label>
                  <Input value={draft.code} maxLength={8} onChange={(e) => setDraft({ ...draft, code: e.target.value })} placeholder="AVI" />
                </div>
                <div className="space-y-1.5">
                  <Label>Slug *</Label>
                  <Input
                    value={draft.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setDraft({ ...draft, slug: e.target.value });
                    }}
                  />
                </div>
              </div>
              <LocalizedField label="Descrição" required multiline value={draft.description} onChange={(description) => setDraft({ ...draft, description })} />
              <LocalizedField
                label="Competências"
                multiline
                rows={5}
                hint="Uma por linha. PT e EN têm de ter o mesmo número de linhas, pela mesma ordem."
                value={draft.skills}
                onChange={(skills) => setDraft({ ...draft, skills })}
              />
              <div className="flex gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={draft.open} onCheckedChange={(open) => setDraft({ ...draft, open })} /> Aceita candidaturas
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={draft.visible} onCheckedChange={(visible) => setDraft({ ...draft, visible })} /> Visível no site
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>Cancelar</Button>
            <Button onClick={submit} disabled={pending}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
