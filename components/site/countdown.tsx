"use client";

import { useEffect, useState } from "react";

type Labels = { days: string; hours: string; minutes: string; seconds: string; live: string };

export function Countdown({ target, labels, compact }: { target: string; labels: Labels; compact?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const i = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(i);
    };
  }, []);

  const diff = now === null ? null : new Date(target).getTime() - now;
  if (diff !== null && diff <= 0) return <span className="font-medium text-primary">{labels.live}</span>;

  const s = Math.max(0, Math.floor((diff ?? 0) / 1000));
  const parts: [number, string][] = [
    [Math.floor(s / 86400), labels.days],
    [Math.floor((s % 86400) / 3600), labels.hours],
    [Math.floor((s % 3600) / 60), labels.minutes],
    [s % 60, labels.seconds],
  ];
  return (
    <div className={compact ? "flex items-end gap-3 font-mono" : "flex items-end gap-4 font-mono"} aria-live="off">
      {parts.map(([v, l]) => (
        <div key={l} className="flex flex-col">
          <span className={compact ? "text-xl font-semibold tabular-nums leading-none sm:text-2xl" : "text-3xl font-semibold tabular-nums leading-none sm:text-4xl"}>
            {diff === null ? "––" : String(v).padStart(2, "0")}
          </span>
          <span className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{l}</span>
        </div>
      ))}
    </div>
  );
}
