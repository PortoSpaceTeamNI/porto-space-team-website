"use client";

import Image, { type StaticImageData } from "next/image";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const INTERVAL = 6000;
const SWIPE = 40;

export type HeroPhoto = { src: string | StaticImageData; alt: string; badge: string; /** nome do botão que a mostra */ label: string };

/** Fotos do topo da home: uma só fica fixa; várias vão passando sozinhas. */
export function HeroPhotos({ photos, pauseLabel, playLabel }: { photos: HeroPhoto[]; pauseLabel: string; playLabel: string }) {
  const many = photos.length > 1;
  const reduce = useReducedMotion();
  const [{ at, prev }, setPos] = useState({ at: 0, prev: 0 });
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  // as outras fotos só carregam depois da primeira, para não atrasar a página
  const [ready, setReady] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const go = (to: number) => setPos((p) => (to === p.at ? p : { at: to, prev: p.at }));
  const playing = many && !paused && !reduce;

  useEffect(() => {
    if (!playing || held || !ready) return;
    const id = setTimeout(() => setPos({ at: (at + 1) % photos.length, prev: at }), INTERVAL);
    return () => clearTimeout(id);
  }, [playing, held, ready, at, photos.length]);

  const badge = photos[at].badge;

  return (
    <div
      className="relative aspect-[4/5] touch-pan-y overflow-hidden rounded-[2rem] border bg-muted shadow-2xl shadow-primary/10"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        const from = touch.current;
        touch.current = null;
        if (!many || !from) return;
        const dx = e.changedTouches[0].clientX - from.x;
        const dy = e.changedTouches[0].clientY - from.y;
        if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy)) return;
        go((at + (dx < 0 ? 1 : -1) + photos.length) % photos.length);
      }}
    >
      {photos.map((p, i) =>
        i === 0 || ready ? (
          <Image
            key={i}
            src={p.src}
            alt={p.alt}
            aria-hidden={i !== at}
            fill
            priority={i === 0}
            onLoad={i === 0 ? () => setReady(true) : undefined}
            onError={i === 0 ? () => setReady(true) : undefined}
            sizes="(min-width:1024px) 420px, 90vw"
            draggable={false}
            className={cn(
              "object-cover",
              // a anterior fica por baixo, opaca, enquanto a nova aparece por cima
              i === at ? "z-[1] opacity-100" : i === prev ? "opacity-100" : "opacity-0",
              i === at && at !== prev && "transition-opacity duration-1000 motion-reduce:transition-none",
            )}
          />
        ) : null,
      )}
      <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-black/50 via-transparent to-transparent" />
      <div className="absolute inset-x-4 bottom-4 z-[3] flex flex-wrap-reverse items-center justify-between gap-2">
        {badge ? (
          <span className="rounded-full bg-background/90 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider backdrop-blur">{badge}</span>
        ) : (
          <span />
        )}
        {many && (
          <div className="flex items-center rounded-full bg-background/90 px-1.5 backdrop-blur">
            {photos.map((p, i) => (
              <button key={i} type="button" aria-label={p.label} aria-current={i === at} onClick={() => go(i)} className="group flex h-7 min-w-5 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary">
                <span className={cn("h-1.5 rounded-full transition-all", i === at ? "w-4 bg-primary" : "w-1.5 bg-foreground/35 group-hover:bg-foreground/60")} />
              </button>
            ))}
            {!reduce && (
              <button type="button" aria-label={paused ? playLabel : pauseLabel} onClick={() => setPaused((v) => !v)} className="flex size-7 items-center justify-center rounded-full text-foreground/70 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
                {paused ? <Play className="size-3" /> : <Pause className="size-3" />}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
