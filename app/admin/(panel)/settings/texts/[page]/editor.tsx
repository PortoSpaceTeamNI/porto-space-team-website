"use client";

import { RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveContent } from "../../../../_actions/content";
import { useAction } from "../../../../_components/use-action";

export type TextField = { path: string; pt: string; en: string; ptDefault: string; enDefault: string };

const SECTION_NAMES: Record<string, string> = {
  meta: "Título e descrição (Google / SEO)",
  hero: "Topo da página",
  cta: "Apelo final",
  nav: "Menu",
  footer: "Rodapé",
  form: "Formulário",
  errors: "Mensagens de erro",
  success: "Mensagem de sucesso",
  stats: "Números",
  timeline: "História",
  team: "Equipa",
  mission: "Missão",
};

const humanize = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[._]/g, " ");
const long = (a: string, b: string) => a.length > 70 || b.length > 70 || a.includes("\n");

export function TextsEditor({ page, fields }: { page: string; fields: TextField[] }) {
  const [vals, setVals] = useState(() => Object.fromEntries(fields.map((f) => [f.path, { pt: f.pt, en: f.en }])));
  const [saved, setSaved] = useState(vals);
  const { run, pending } = useAction();

  const groups = useMemo(() => {
    const m = new Map<string, TextField[]>();
    for (const f of fields) {
      const parts = f.path.split(".");
      // grupo = 1.º nível (ou 2.º nível nas páginas legais, onde o 1.º é privacy/terms)
      const key = parts[0] === "privacy" || parts[0] === "terms" ? parts.slice(0, 3).join(".") : parts[0];
      (m.get(key) ?? m.set(key, []).get(key)!).push(f);
    }
    return [...m.entries()];
  }, [fields]);

  const dirty = fields.some((f) => vals[f.path].pt !== saved[f.path].pt || vals[f.path].en !== saved[f.path].en);
  const set = (path: string, loc: "pt" | "en", v: string) => setVals((s) => ({ ...s, [path]: { ...s[path], [loc]: v } }));

  return (
    <form
      className="max-w-4xl space-y-6 pb-24"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await saveContent({ page, values: vals });
          if (r.ok) setSaved(vals);
          return r;
        }, "Textos guardados e já visíveis no site");
      }}
    >
      {groups.map(([key, list]) => (
        <Card key={key} className="space-y-5 p-5 sm:p-6">
          <h2 className="font-semibold">{SECTION_NAMES[key] ?? humanize(key.replace(/^(privacy|terms)\./, ""))}</h2>
          {list.map((f) => {
            const isLong = long(f.ptDefault, f.enDefault) || long(vals[f.path].pt, vals[f.path].en);
            const changed = vals[f.path].pt !== f.ptDefault || vals[f.path].en !== f.enDefault;
            const Field = isLong ? Textarea : Input;
            return (
              <div key={f.path} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{humanize(f.path.split(".").slice(1).join(" · ") || f.path)}</p>
                  {changed && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setVals((s) => ({ ...s, [f.path]: { pt: f.ptDefault, en: f.enDefault } }))}
                    >
                      <RotateCcw className="size-3" /> Repor original
                    </button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(["pt", "en"] as const).map((loc) => (
                    <div key={loc} className="space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{loc}</span>
                      <Field
                        value={vals[f.path][loc]}
                        onChange={(e) => set(f.path, loc, e.target.value)}
                        {...(isLong ? { rows: Math.min(10, Math.max(3, Math.ceil(vals[f.path][loc].length / 55))) } : {})}
                        aria-label={`${f.path} (${loc})`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </Card>
      ))}
      <div className="sticky bottom-4 flex items-center gap-3 rounded-2xl border bg-background/90 p-3 shadow-lg backdrop-blur">
        <Button type="submit" disabled={pending || !dirty}>Guardar textos</Button>
        <span className="text-sm text-muted-foreground">{dirty ? "Tens alterações por guardar." : "Tudo guardado."}</span>
      </div>
    </form>
  );
}
