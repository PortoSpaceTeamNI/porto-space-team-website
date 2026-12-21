"use client";

import { ImageIcon, Pencil, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { isTimelineTag, TIMELINE_TAG_LABELS_PT } from "@/lib/timeline-tags";
import { cn } from "@/lib/utils";
import { deleteTimelineItem, reorderTimeline, saveTimelineItem } from "../../_actions/timeline";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { emptyLocalized, type Localized } from "../../_components/localized-field";
import { DragHandle, useSortable } from "../../_components/sortable";
import { useAction } from "../../_components/use-action";
import { TimelineEditor, type TimelineDraft } from "./editor";

type Item = { id: string; year: number; title: Localized; subtitle: Localized; images: string[]; tag: string | null };

function YearGroup({ year, items, onReorder, onEdit, onDelete }: { year: number; items: Item[]; onReorder: (year: number, ids: string[]) => void; onEdit: (i: Item) => void; onDelete: (i: Item) => void }) {
  const sortable = useSortable(items.map((i) => i.id), (ids) => onReorder(year, ids));
  return (
    <section aria-label={`Ano ${year}`} className="grid gap-3 md:grid-cols-[6rem_1fr] md:gap-6">
      <h2 className="sticky top-14 z-10 -mx-4 bg-background/90 px-4 py-1.5 font-mono text-2xl font-semibold text-primary backdrop-blur md:top-4 md:mx-0 md:self-start md:bg-transparent md:p-0 md:text-3xl md:backdrop-blur-none">
        {year}
      </h2>
      <ol className="relative space-y-2 md:border-l md:pl-6">
        {items.map((t) => (
          <li
            key={t.id}
            {...sortable.itemProps(t.id)}
            className={cn(
              "relative flex items-center gap-2 rounded-xl border bg-card p-2 transition sm:gap-3 sm:p-3",
              sortable.dragId === t.id && "opacity-40",
              sortable.overId === t.id && sortable.dragId !== t.id && "ring-2 ring-primary",
            )}
          >
            <span className="absolute top-1/2 -left-[1.8rem] hidden size-2.5 -translate-y-1/2 rounded-full border-2 border-primary bg-background md:block" aria-hidden />
            <DragHandle label={`Reordenar "${t.title.pt}"`} onMove={(d) => sortable.move(t.id, d)} />
            <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted sm:size-16">
              {t.images[0] ? <Image src={t.images[0]} alt="" fill sizes="64px" className="object-cover" /> : <ImageIcon className="size-5 text-muted-foreground" />}
              {t.images.length > 1 && <span className="absolute right-0.5 bottom-0.5 rounded bg-background/90 px-1 text-[10px] font-medium">{t.images.length}</span>}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2">
                <p className="truncate font-medium">{t.title.pt}</p>
                {isTimelineTag(t.tag) && <span className="rounded-full border px-2 py-px text-[10px] text-muted-foreground">{TIMELINE_TAG_LABELS_PT[t.tag]}</span>}
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">{t.subtitle.pt}</p>
            </div>
            <div className="flex shrink-0">
              <Button variant="ghost" size="icon-sm" aria-label={`Editar "${t.title.pt}"`} onClick={() => onEdit(t)}><Pencil /></Button>
              <ConfirmDialog
                destructive
                title={`Apagar "${t.title.pt}"?`}
                description="Esta ação não pode ser desfeita."
                confirmLabel="Apagar"
                onConfirm={() => onDelete(t)}
                trigger={<Button variant="ghost" size="icon-sm" aria-label={`Apagar "${t.title.pt}"`}><Trash2 /></Button>}
              />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function TimelineManager({ items }: { items: Item[] }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<TimelineDraft | null>(null);
  // estado local (otimista) sincronizado com os dados do servidor
  const [local, setLocal] = useState(items);
  const [seen, setSeen] = useState(items);
  if (seen !== items) {
    setSeen(items);
    setLocal(items);
  }

  const years = Array.from(new Set(local.map((i) => i.year)));

  function reorder(year: number, ids: string[]) {
    setLocal((cur) => {
      const byId = new Map(cur.map((i) => [i.id, i]));
      const reordered = ids.map((id) => byId.get(id)!).filter(Boolean);
      return [...cur.filter((i) => i.year !== year), ...reordered].sort((a, b) => b.year - a.year);
    });
    run(() => reorderTimeline(year, ids), "Ordem guardada");
  }

  const blank = (): TimelineDraft => ({ year: new Date().getFullYear(), title: emptyLocalized(), subtitle: emptyLocalized(), images: [], tag: null });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {local.length} {local.length === 1 ? "marco" : "marcos"} · arrasta <span className="font-medium">⠿</span> para reordenar dentro do ano (ou usa as setas do teclado).
        </p>
        <Button onClick={() => setDraft(blank())}><Plus /> Novo marco</Button>
      </div>

      <div className="space-y-8">
        {years.map((y) => (
          <YearGroup
            key={y}
            year={y}
            items={local.filter((i) => i.year === y)}
            onReorder={reorder}
            onEdit={(i) => setDraft({ ...i })}
            onDelete={(i) => run(() => deleteTimelineItem(i.id), "Marco apagado")}
          />
        ))}
        {local.length === 0 && (
          <div className="rounded-2xl border border-dashed px-6 py-14 text-center">
            <p className="font-medium">Ainda não há marcos</p>
            <p className="mt-1 text-sm text-muted-foreground">Adiciona o primeiro marco da história da equipa.</p>
            <Button className="mt-4" onClick={() => setDraft(blank())}><Plus /> Novo marco</Button>
          </div>
        )}
      </div>

      <TimelineEditor
        draft={draft}
        onChange={setDraft}
        onClose={() => setDraft(null)}
        pending={pending}
        onSave={() => draft && run(() => saveTimelineItem(draft), "Marco guardado", () => setDraft(null))}
      />
    </>
  );
}
