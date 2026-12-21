"use client";

import { Archive, ArchiveRestore, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { archiveCompetition, deleteCompetition, saveCompetition } from "../../_actions/competitions";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { ImageUpload } from "../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { useAction } from "../../_components/use-action";

type Item = {
  id: string;
  name: string;
  description: Localized;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  countdownAt: string | null;
  url: string | null;
  coverUrl: string | null;
  featured: boolean;
  visible: boolean;
  archived: boolean;
};
type Draft = Omit<Item, "id" | "startsAt" | "endsAt" | "countdownAt" | "archived"> & { id?: string; startsAt: string; endsAt: string; countdownAt: string };

const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

const blank = (): Draft => ({
  name: "", description: emptyLocalized(), location: "", startsAt: "", endsAt: "", countdownAt: "", url: "", coverUrl: null, featured: false, visible: true,
});

export function CompetitionsManager({ items, nextId }: { items: Item[]; nextId?: string }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const archivedCount = items.filter((i) => i.archived).length;
  const shown = items.filter((i) => i.archived === showArchived);

  function submit() {
    if (!draft) return;
    run(
      () =>
        saveCompetition({
          ...draft,
          startsAt: toIso(draft.startsAt) ?? "",
          endsAt: toIso(draft.endsAt),
          countdownAt: toIso(draft.countdownAt),
        }),
      "Competição guardada",
      () => setDraft(null),
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
          <button type="button" onClick={() => setShowArchived(false)} className={`rounded-md px-3 py-1 ${!showArchived ? "bg-background shadow-sm" : "text-muted-foreground"}`}>Ativas</button>
          <button type="button" onClick={() => setShowArchived(true)} className={`rounded-md px-3 py-1 ${showArchived ? "bg-background shadow-sm" : "text-muted-foreground"}`}>Arquivadas{archivedCount ? ` (${archivedCount})` : ""}</button>
        </div>
        <Button onClick={() => setDraft(blank())}><Plus /> Nova competição</Button>
      </div>
      <div className="grid gap-3">
        {shown.map((c) => (
          <Card key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{c.name}</span>
                {c.id === nextId && <Badge>Próxima (countdown)</Badge>}
                {c.featured && <Star className="size-4 fill-primary text-primary" aria-label="Destaque" />}
                {!c.visible && <Badge variant="secondary">Escondida</Badge>}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {new Date(c.startsAt).toLocaleString("pt-PT", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Lisbon" })}
                {c.location ? ` · ${c.location}` : ""}
              </p>
            </div>
            <div className="flex">
              <Button variant="ghost" size="icon-sm" aria-label="Editar" onClick={() => setDraft({ ...c, location: c.location ?? "", url: c.url ?? "", startsAt: toLocal(c.startsAt), endsAt: toLocal(c.endsAt), countdownAt: toLocal(c.countdownAt) })}>
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={c.archived ? "Repor" : "Arquivar"}
                title={c.archived ? "Repor no site" : "Arquivar (sai do site, não é apagada)"}
                disabled={pending}
                onClick={() => run(() => archiveCompetition(c.id, !c.archived), c.archived ? "Competição reposta" : "Competição arquivada")}
              >
                {c.archived ? <ArchiveRestore /> : <Archive />}
              </Button>
              <ConfirmDialog
                destructive
                title={`Apagar "${c.name}"?`}
                description="Esta ação é permanente."
                confirmLabel="Apagar"
                onConfirm={() => run(() => deleteCompetition(c.id), "Competição apagada")}
                trigger={<Button variant="ghost" size="icon-sm" aria-label="Apagar"><Trash2 /></Button>}
              />
            </div>
          </Card>
        ))}
        {shown.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{showArchived ? "Não há competições arquivadas." : "Ainda não há competições."}</p>}
      </div>

      <FormDialog open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Editar competição" : "Nova competição"} onSubmit={submit} pending={pending}>
        {draft && (
          <>
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <LocalizedField label="Descrição" required multiline value={draft.description} onChange={(description) => setDraft({ ...draft, description })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Início *</Label>
                <Input type="datetime-local" required value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Fim</Label>
                <Input type="datetime-local" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Local</Label>
                <Input value={draft.location ?? ""} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Website</Label>
                <Input type="url" placeholder="https://" value={draft.url ?? ""} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
              </div>
            </div>
            <ImageUpload label="Capa" folder="competitions" value={draft.coverUrl} onChange={(coverUrl) => setDraft({ ...draft, coverUrl })} />
            <div className="space-y-2 rounded-xl border p-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <Switch
                  checked={!!draft.countdownAt}
                  onCheckedChange={(on) => setDraft({ ...draft, countdownAt: on ? draft.startsAt : "" })}
                />
                Mostrar contador decrescente
              </label>
              {draft.countdownAt ? (
                <div className="space-y-1.5">
                  <Label>Contar até</Label>
                  <Input type="datetime-local" value={draft.countdownAt} onChange={(e) => setDraft({ ...draft, countdownAt: e.target.value })} />
                  <p className="text-xs text-muted-foreground">O contador aparece na página pública até esta data/hora. Sem isto, não há contador.</p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Desligado: esta entrada não mostra contador.</p>
              )}
            </div>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 text-sm"><Switch checked={draft.featured} onCheckedChange={(featured) => setDraft({ ...draft, featured })} /> Destaque</label>
              <label className="flex items-center gap-2 text-sm"><Switch checked={draft.visible} onCheckedChange={(visible) => setDraft({ ...draft, visible })} /> Visível</label>
            </div>
          </>
        )}
      </FormDialog>
    </>
  );
}
