import { cn } from "@/lib/utils";
import { TIER_INFO } from "./presets";

const MOCK = {
  1: { n: 2, box: "h-7 w-12" },
  2: { n: 3, box: "h-5 w-9" },
  3: { n: 4, box: "h-4 w-7" },
  4: { n: 6, box: "h-3 w-5" },
} as const;

/** Miniatura do tamanho a que os logótipos deste escalão aparecem no site. */
export function TierHint({ tier, className, label }: { tier: number; className?: string; label?: boolean }) {
  const t = Math.min(4, Math.max(1, tier)) as 1 | 2 | 3 | 4;
  const m = MOCK[t];
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="flex max-w-[5.5rem] flex-wrap items-center gap-0.5" aria-hidden>
        {Array.from({ length: Math.min(m.n, t === 4 ? 6 : 4) }).map((_, i) => (
          <span key={i} className={cn("rounded-[3px] border border-primary/30 bg-primary/15", m.box, t === 4 && "w-4")} />
        ))}
      </span>
      {label && <span className="text-xs text-muted-foreground">{TIER_INFO[t - 1].label}</span>}
    </span>
  );
}
