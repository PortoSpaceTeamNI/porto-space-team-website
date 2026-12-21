"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtQty, parseQuantity, round } from "@/lib/inventory/quantity";

/** Número escrito como texto (aceita "9+1", "12,5"). null se vazio/inválido. */
export function parseQtyText(text: string): number | null {
  if (!text.trim()) return null;
  try {
    const v = parseQuantity(text).value;
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Quantidade com botões −/+ (tocar ou setas ↑/↓ do teclado), campo de 16px e alvos de 44px.
 * O valor é texto para deixar escrever "9+1"; usa `parseQtyText` para o número.
 */
export function QuantityInput({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  id,
  label,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
  step?: number;
  id?: string;
  label: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const n = parseQtyText(value);
  const bump = (dir: 1 | -1) => {
    let next = round((n ?? 0) + dir * step);
    if (next < min) next = min;
    if (max != null && next > max) next = max;
    onChange(fmtQty(next).replace(",", "."));
  };
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="icon" className="size-11 shrink-0" onClick={() => bump(-1)} disabled={disabled || (n != null && n <= min)} aria-label={`Menos (${label})`}>
        <Minus />
      </Button>
      <Input
        id={id}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            bump(1);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            bump(-1);
          }
        }}
        aria-invalid={value.trim() !== "" && n == null}
        className="h-11 text-center font-mono text-base"
      />
      <Button type="button" variant="outline" size="icon" className="size-11 shrink-0" onClick={() => bump(1)} disabled={disabled || (max != null && n != null && n >= max)} aria-label={`Mais (${label})`}>
        <Plus />
      </Button>
    </div>
  );
}
