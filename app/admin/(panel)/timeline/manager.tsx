"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteTimelineItem, moveTimelineItem, saveTimelineItem } from "../../_actions/timeline";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { ImageListUpload } from "../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { MoveButtons } from "../../_components/move-buttons";
import { useAction } from "../../_components/use-action";

type Item = { id: string; year: number; title: Localized; subtitle: Localized; images: string[] };
type Draft = Omit<Item, "id"> & { id?: string };

export function TimelineManager({ items }: { items: Item[] }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setDraft({ year: new Date().getFullYear(), title: emptyLocalized(), subtitle: emptyLocalized(), images: [] })}>
          <Plus /> Novo marco
        </Button>
      </div>
      <div className="grid gap-3">
        {items.map((t, i) => {
          const sameYearFirst = items[i - 1]?.year !== t.year;
          const sameYearLast = items[i + 1]?.year !== t.year;
          return (
            <Card key={t.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <MoveButtons first={sameYearFirst} last={sameYearLast} disabled={pending} onMove={(d) => run(() => moveTimelineItem(t.id, d))} />
              <Badge variant="outline" className="w-fit font-mono">{t.year}</Badge>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t.title.pt}</p>
                <p className="line-clamp-1 text-sm text-muted-foreground">{t.subtitle.pt}</p>
              </div>
              {t.images.length > 0 && (
                <div className="flex -space-x-2">
                  {t.images.slice(0, 4).map((u) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={u} src={u} alt="" className="size-9 rounded-md border-2 border-background object-cover" />
                  ))}
                </div>
              )}
              <div className="flex">
                <Button variant="ghost" size="icon-sm" aria-label="Editar" onClick={() => setDraft(t)}><Pencil /></Button>
                <ConfirmDialog
                  destructive
                  title={`Apagar "${t.title.pt}"?`}
                  confirmLabel="Apagar"
                  onConfirm={() => run(() => deleteTimelineItem(t.id), "Marco apagado")}
                  trigger={<Button variant="ghost" size="icon-sm" aria-label="Apagar"><Trash2 /></Button>}
                />
              </div>
            </Card>
          );
        })}
        {items.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há marcos.</p>}
      </div>

      <FormDialog
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Editar marco" : "Novo marco"}
        pending={pending}
        onSubmit={() => draft && run(() => saveTimelineItem(draft), "Marco guardado", () => setDraft(null))}
      >
        {draft && (
          <>
            <div className="space-y-1.5">
              <Label>Ano *</Label>
              <Input type="number" required value={draft.year} onChange={(e) => setDraft({ ...draft, year: Number(e.target.value) })} />
            </div>
            <LocalizedField label="Título" required value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
            <LocalizedField label="Descrição" required multiline value={draft.subtitle} onChange={(subtitle) => setDraft({ ...draft, subtitle })} />
            <ImageListUpload label="Imagens" folder="timeline" value={draft.images} onChange={(images) => setDraft({ ...draft, images })} />
          </>
        )}
      </FormDialog>
    </>
  );
}
