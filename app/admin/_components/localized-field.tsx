"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type Localized = { en: string; pt: string };
export const emptyLocalized = (): Localized => ({ en: "", pt: "" });

/** Campo bilingue: separadores PT/EN com um ponto quando falta uma das línguas. */
export function LocalizedField({
  label,
  value,
  onChange,
  multiline,
  rows = 4,
  required,
  placeholder,
  hint,
}: {
  label: string;
  value: Localized;
  onChange: (v: Localized) => void;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  placeholder?: string;
  hint?: string;
}) {
  const [lang, setLang] = useState<"pt" | "en">("pt");
  const Control = multiline ? Textarea : Input;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label>
          {label}
          {required && <span className="text-primary"> *</span>}
        </Label>
        <div className="flex rounded-md border bg-muted/40 p-0.5" role="tablist">
          {(["pt", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={lang === l}
              onClick={() => setLang(l)}
              className={cn(
                "relative rounded px-2 py-0.5 text-xs font-medium uppercase transition-colors",
                lang === l ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {l}
              {!value[l].trim() && (
                <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-primary" aria-label="vazio" />
              )}
            </button>
          ))}
        </div>
      </div>
      <Control
        value={value[lang]}
        placeholder={placeholder}
        rows={multiline ? rows : undefined}
        onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
      />
      {!value.en.trim() && (required || value.pt.trim()) && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-primary" role="alert">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden /> Falta a versão em inglês (não dá para guardar sem ela).
        </p>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
