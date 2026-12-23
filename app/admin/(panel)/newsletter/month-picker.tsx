"use client";

import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

/** Ordem do ano letivo: setembro → agosto */
const ORDER = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8];
const NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export function MonthPicker({ value, onChange }: { value: number[]; onChange: (months: number[]) => void }) {
  const toggle = (m: number) => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m]);
  return (
    <div className="space-y-1.5">
      <Label>Meses a que se refere</Label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Meses a que se refere">
        {ORDER.map((m) => {
          const on = value.includes(m);
          return (
            <button
              key={m}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(m)}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {NAMES[m - 1]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
