"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { StoryCard, type StoryLabels } from "@/components/site/story-timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { isTimelineTag, TIMELINE_TAG_LABELS_PT, TIMELINE_TAGS } from "@/lib/timeline-tags";
import { cn } from "@/lib/utils";
import { LocalizedField, type Localized } from "../../_components/localized-field";
import { GalleryEditor } from "./gallery-editor";

export type TimelineDraft = {
  id?: string;
  year: number;
  title: Localized;
  subtitle: Localized;
  images: string[];
  tag: string | null;
};

const PREVIEW_LABELS: Record<"pt" | "en", StoryLabels & { tags: Record<string, string> }> = {
  pt: { open: "Ampliar imagem {n}", prev: "Anterior", next: "Seguinte", counter: "{n} / {total}", more: "+{n}", photos: "{n} fotografias", tags: TIMELINE_TAG_LABELS_PT },
  en: {
    open: "Enlarge image {n}",
    prev: "Previous",
    next: "Next",
    counter: "{n} / {total}",
    more: "+{n}",
    photos: "{n} photos",
    tags: { competition: "Competition", launch: "Launch", team: "Team", partnership: "Partnership", award: "Award", milestone: "Milestone" },
  },
};

export function validateDraft(d: TimelineDraft) {
  const e: Record<string, string> = {};
  if (!Number.isInteger(d.year) || d.year < 2000 || d.year > 2100) e.year = "Indica um ano entre 2000 e 2100.";
  if (!d.title.pt.trim()) e.title = "Falta o título em português.";
  else if (!d.title.en.trim()) e.title = "Falta o título em inglês (separador EN).";
  if (!d.subtitle.pt.trim()) e.subtitle = "Falta a descrição em português.";
  else if (!d.subtitle.en.trim()) e.subtitle = "Falta a descrição em inglês (separador EN).";
  return e;
}

export function TimelineEditor({
  draft,
  onChange,
  onClose,
  onSave,
  pending,
}: {
  draft: TimelineDraft | null;
  onChange: (d: TimelineDraft) => void;
  onClose: () => void;
  onSave: () => void;
  pending: boolean;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [lang, setLang] = useState<"pt" | "en">("pt");
  const errors = draft ? validateDraft(draft) : {};
  const show = (k: string) => (submitted ? errors[k] : undefined);

  return (
    <Sheet open={!!draft} onOpenChange={(o) => { if (!o) { setSubmitted(false); onClose(); } }}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="text-base">{draft?.id ? "Editar marco" : "Novo marco"}</SheetTitle>
          <SheetDescription>Preenche em português e inglês. A pré-visualização mostra como fica no site.</SheetDescription>
        </SheetHeader>
        {draft && (
          <form
            className="flex min-h-0 flex-1 flex-col"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
              if (Object.keys(errors).length === 0) onSave();
            }}
          >
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
                <div className="space-y-1.5">
                  <Label htmlFor="tl-year">Ano <span className="text-primary">*</span></Label>
                  <Input id="tl-year" type="number" inputMode="numeric" value={Number.isFinite(draft.year) ? draft.year : ""} aria-invalid={!!show("year")} onChange={(e) => onChange({ ...draft, year: e.target.valueAsNumber })} />
                  {show("year") && <p className="text-xs text-destructive">{show("year")}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Categoria (opcional)</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {TIMELINE_TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={draft.tag === t}
                        onClick={() => onChange({ ...draft, tag: draft.tag === t ? null : t })}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs transition-colors",
                          draft.tag === t ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                        )}
                      >
                        {TIMELINE_TAG_LABELS_PT[t]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <LocalizedField label="Título" required value={draft.title} onChange={(title) => onChange({ ...draft, title })} />
                {show("title") && <p className="mt-1 text-xs text-destructive">{show("title")}</p>}
              </div>
              <div>
                <LocalizedField label="Descrição curta" required multiline rows={4} value={draft.subtitle} onChange={(subtitle) => onChange({ ...draft, subtitle })} />
                {show("subtitle") && <p className="mt-1 text-xs text-destructive">{show("subtitle")}</p>}
              </div>

              <GalleryEditor value={draft.images} onChange={(images) => onChange({ ...draft, images })} />

              <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-sm font-medium"><Eye className="size-4" /> Pré-visualização</p>
                  <div className="flex rounded-md border bg-background p-0.5" role="tablist" aria-label="Língua da pré-visualização">
                    {(["pt", "en"] as const).map((l) => (
                      <button key={l} type="button" role="tab" aria-selected={lang === l} onClick={() => setLang(l)} className={cn("rounded px-2 py-0.5 text-xs font-medium uppercase", lang === l ? "bg-muted shadow-sm" : "text-muted-foreground")}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="font-mono text-2xl font-semibold text-primary">{Number.isFinite(draft.year) ? draft.year : "—"}</p>
                <StoryCard
                  preview
                  labels={PREVIEW_LABELS[lang]}
                  item={{
                    id: "preview",
                    year: draft.year,
                    title: draft.title[lang],
                    subtitle: draft.subtitle[lang],
                    images: draft.images,
                    tagLabel: isTimelineTag(draft.tag) ? PREVIEW_LABELS[lang].tags[draft.tag] : null,
                  }}
                />
              </div>
            </div>
            <SheetFooter className="flex-row justify-end border-t">
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={pending}>{pending ? "A guardar…" : "Guardar"}</Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
