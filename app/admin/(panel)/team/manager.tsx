"use client";

import { Pencil, Plus, Trash2, User } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { deleteTeamMember, moveTeamMember, saveTeamMember } from "../../_actions/team";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { ImageUpload } from "../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { MoveButtons } from "../../_components/move-buttons";
import { useAction } from "../../_components/use-action";

type Item = {
  id: string;
  name: string;
  role: Localized;
  departmentId: string | null;
  photoUrl: string | null;
  linkedin: string | null;
  year: string | null;
  visible: boolean;
};
type Draft = Omit<Item, "id"> & { id?: string };
const blank = (): Draft => ({ name: "", role: emptyLocalized(), departmentId: null, photoUrl: null, linkedin: "", year: "", visible: true });

export function TeamManager({ items, departments }: { items: Item[]; departments: { id: string; name: string }[] }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const deptName = (id: string | null) => departments.find((d) => d.id === id)?.name;

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setDraft(blank())}><Plus /> Novo membro</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((m, i) => (
          <Card key={m.id} className="flex items-center gap-3 p-3">
            <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
              {m.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.photoUrl} alt="" className="size-full object-cover" />
              ) : (
                <User className="size-6 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{m.name}</p>
              <p className="truncate text-sm text-muted-foreground">{m.role.pt}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {deptName(m.departmentId) && <Badge variant="outline">{deptName(m.departmentId)}</Badge>}
                {m.year && <Badge variant="secondary">{m.year}</Badge>}
                {!m.visible && <Badge variant="secondary">Escondido</Badge>}
              </div>
            </div>
            <div className="flex flex-col items-end">
              <MoveButtons first={i === 0} last={i === items.length - 1} disabled={pending} onMove={(d) => run(() => moveTeamMember(m.id, d))} />
              <div className="flex">
                <Button variant="ghost" size="icon-xs" aria-label="Editar" onClick={() => setDraft({ ...m, linkedin: m.linkedin ?? "", year: m.year ?? "" })}><Pencil /></Button>
                <ConfirmDialog
                  destructive
                  title={`Remover ${m.name}?`}
                  confirmLabel="Remover"
                  onConfirm={() => run(() => deleteTeamMember(m.id), "Membro removido")}
                  trigger={<Button variant="ghost" size="icon-xs" aria-label="Remover"><Trash2 /></Button>}
                />
              </div>
            </div>
          </Card>
        ))}
      </div>
      {items.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há membros.</p>}

      <FormDialog
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Editar membro" : "Novo membro"}
        pending={pending}
        onSubmit={() => draft && run(() => saveTeamMember(draft), "Membro guardado", () => setDraft(null))}
      >
        {draft && (
          <>
            <ImageUpload label="Fotografia" folder="team" value={draft.photoUrl} onChange={(photoUrl) => setDraft({ ...draft, photoUrl })} />
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <LocalizedField label="Função" required value={draft.role} onChange={(role) => setDraft({ ...draft, role })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Departamento</Label>
                <select
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={draft.departmentId ?? ""}
                  onChange={(e) => setDraft({ ...draft, departmentId: e.target.value || null })}
                >
                  <option value="">—</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Ano letivo</Label>
                <Input placeholder="2026/27" value={draft.year ?? ""} onChange={(e) => setDraft({ ...draft, year: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>LinkedIn</Label>
              <Input type="url" placeholder="https://linkedin.com/in/..." value={draft.linkedin ?? ""} onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm"><Switch checked={draft.visible} onCheckedChange={(visible) => setDraft({ ...draft, visible })} /> Visível no site</label>
          </>
        )}
      </FormDialog>
    </>
  );
}
