"use client";

import { Check, ChevronsUpDown, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { normalize } from "@/lib/inventory/search";
import { cn } from "@/lib/utils";

export type PickerOption = { value: string; label: string; hint?: string };

/**
 * Seletor com pesquisa (sem acentos) para listas médias (sítios, departamentos…).
 * Abre num diálogo: bom em telemóvel. `none` = texto da opção «sem valor».
 */
export function Picker({
  options, value, onChange, title, placeholder = "Escolher…", none, disabled, id,
}: {
  options: PickerOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  title: string;
  placeholder?: string;
  none?: string;
  disabled?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = options.find((o) => o.value === value);
  const nq = normalize(q);
  const shown = (nq ? options.filter((o) => normalize(`${o.label} ${o.hint ?? ""}`).includes(nq)) : options).slice(0, 80);
  function pick(v: string | null) {
    onChange(v);
    setOpen(false);
  }
  return (
    <>
      <Button id={id} type="button" variant="outline" disabled={disabled} className="h-11 w-full justify-between rounded-xl px-3.5 text-base font-normal md:text-sm" onClick={() => { setQ(""); setOpen(true); }}>
        <span className={cn("truncate", !current && "text-muted-foreground")}>{current ? current.label : (none ?? placeholder)}</span>
        <ChevronsUpDown className="opacity-50" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="sr-only">Escreve para filtrar e toca numa opção.</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar…" className="h-11 pl-9 text-base md:text-sm" aria-label="Pesquisar" />
          </div>
          <ul className="max-h-[50dvh] space-y-1 overflow-y-auto" role="listbox" aria-label={title}>
            {none && (
              <li>
                <button type="button" role="option" aria-selected={value === null} onClick={() => pick(null)} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm text-muted-foreground hover:bg-muted">
                  {value === null && <Check className="size-4 text-primary" />} {none}
                </button>
              </li>
            )}
            {shown.map((o) => (
              <li key={o.value}>
                <button type="button" role="option" aria-selected={o.value === value} onClick={() => pick(o.value)} className={cn("flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left text-sm hover:bg-muted", o.value === value && "bg-muted")}>
                  {o.value === value && <Check className="size-4 shrink-0 text-primary" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.hint && <span className="block truncate font-mono text-xs text-muted-foreground">{o.hint}</span>}
                  </span>
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nada encontrado.</li>}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
