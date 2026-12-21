"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Reveal } from "@/components/shared/reveal";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type StoryItem = {
  id: string;
  year: number;
  title: string;
  subtitle: string;
  images: string[];
  tagLabel?: string | null;
};

/** Textos com placeholders {n}/{total} (strings, para poderem vir de um Server Component). */
export type StoryLabels = {
  open: string;
  prev: string;
  next: string;
  counter: string;
  more: string;
  photos: string;
};
type Labels = StoryLabels;
const fmt = (tpl: string, vars: Record<string, number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** Cartão de um marco (usado no site e na pré-visualização do admin). */
export function StoryCard({ item, labels, preview }: { item: StoryItem; labels: Labels; preview?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const imgs = item.images;
  const shown = imgs.slice(0, 4);
  const extra = imgs.length - shown.length;
  const sizes = preview ? "320px" : "(min-width:1024px) 520px, (min-width:640px) 60vw, 92vw";

  return (
    <article className="surface overflow-hidden">
      {imgs.length > 0 && (
        <div className={cn("grid gap-1.5 p-1.5", imgs.length > 1 && "sm:grid-cols-3")}>
          <button
            type="button"
            onClick={() => setOpen(0)}
            aria-label={fmt(labels.open, { n: 1 })}
            className={cn(
              "group relative block aspect-[16/10] overflow-hidden rounded-xl bg-muted focus-visible:outline-2 focus-visible:outline-primary",
              imgs.length > 1 && "sm:col-span-3 sm:aspect-[16/8]",
            )}
          >
            <Image src={imgs[0]} alt={item.title} fill sizes={sizes} className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
          </button>
          {shown.slice(1).map((src, n) => (
            <button
              key={src + n}
              type="button"
              onClick={() => setOpen(n + 1)}
              aria-label={fmt(labels.open, { n: n + 2 })}
              className="group relative hidden aspect-[4/3] overflow-hidden rounded-xl bg-muted focus-visible:outline-2 focus-visible:outline-primary sm:block"
            >
              <Image src={src} alt="" fill sizes={preview ? "120px" : "(min-width:1024px) 170px, 20vw"} className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
              {n === shown.length - 2 && extra > 0 && (
                <span className="absolute inset-0 grid place-items-center bg-black/55 text-lg font-semibold text-white">{fmt(labels.more, { n: extra })}</span>
              )}
            </button>
          ))}
        </div>
      )}
      <div className="p-5 sm:p-6">
        {item.tagLabel && (
          <span className="mb-3 inline-block rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-primary">
            {item.tagLabel}
          </span>
        )}
        <h3 className="text-balance text-xl font-semibold tracking-tight sm:text-2xl">{item.title || "…"}</h3>
        <p className="mt-2 whitespace-pre-line text-pretty text-muted-foreground">{item.subtitle}</p>
        {imgs.length > 1 && (
          <p className="mt-4 text-xs text-muted-foreground sm:hidden">
            {fmt(labels.photos, { n: imgs.length })}
          </p>
        )}
      </div>
      {open !== null && <Lightbox images={imgs} index={open} title={item.title} labels={labels} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </article>
  );
}

function Lightbox({
  images,
  index,
  title,
  labels,
  onIndex,
  onClose,
}: {
  images: string[];
  index: number;
  title: string;
  labels: Labels;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const go = useCallback((d: number) => onIndex((index + d + images.length) % images.length), [index, images.length, onIndex]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[calc(100%-1rem)] gap-3 p-3 sm:max-w-4xl">
        <DialogTitle className="pr-10 text-sm">{title}</DialogTitle>
        <DialogDescription className="sr-only">{fmt(labels.counter, { n: index + 1, total: images.length })}</DialogDescription>
        <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted sm:aspect-[16/10]">
          <Image key={images[index]} src={images[index]} alt={`${title} (${index + 1})`} fill sizes="(min-width:1024px) 896px, 96vw" className="object-contain" />
          {images.length > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label={labels.prev} className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-background/85 shadow hover:bg-background focus-visible:outline-2 focus-visible:outline-primary">
                <ChevronLeft className="size-5" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label={labels.next} className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-background/85 shadow hover:bg-background focus-visible:outline-2 focus-visible:outline-primary">
                <ChevronRight className="size-5" />
              </button>
            </>
          )}
        </div>
        <p className="text-center font-mono text-xs text-muted-foreground">{fmt(labels.counter, { n: index + 1, total: images.length })}</p>
      </DialogContent>
    </Dialog>
  );
}

/** Timeline de scroll agrupada por ano, com marcadores de ano "sticky". */
export function StoryTimeline({ items, labels }: { items: StoryItem[]; labels: Labels }) {
  const years = Array.from(new Set(items.map((i) => i.year)));
  return (
    <div className="mt-14 space-y-12 sm:space-y-16">
      {years.map((year) => (
        <section key={year} aria-label={String(year)} className="grid gap-4 md:grid-cols-[7.5rem_1fr] md:gap-10">
          <div className="sticky top-16 z-10 -mx-5 bg-muted/80 px-5 py-2 backdrop-blur md:top-24 md:mx-0 md:self-start md:bg-transparent md:p-0 md:backdrop-blur-none">
            <p className="font-mono text-3xl font-semibold tracking-tight text-primary sm:text-4xl md:text-5xl">{year}</p>
          </div>
          <ol className="relative space-y-6 md:border-l md:pl-10">
            {items
              .filter((i) => i.year === year)
              .map((item, n) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[2.78rem] top-8 hidden size-3 rounded-full border-2 border-primary bg-background md:block" aria-hidden />
                  <Reveal delay={Math.min(n, 3) * 0.05}>
                    <StoryCard item={item} labels={labels} />
                  </Reveal>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
