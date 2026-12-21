"use client";

import { Monitor, Moon, Smartphone, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SponsorsGrid, type GridGroup } from "@/components/site/sponsors-grid";
import { cn } from "@/lib/utils";

const WIDTHS = { desktop: 1088, mobile: 360 } as const;

function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; icon?: React.ReactNode; text?: string; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md border bg-muted/40 p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          aria-label={o.label}
          title={o.label}
          onClick={() => onChange(o.v)}
          className={cn(
            "flex h-7 min-w-7 items-center justify-center gap-1 rounded px-1.5 text-xs font-medium uppercase transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
            value === o.v ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon}
          {o.text}
        </button>
      ))}
    </div>
  );
}

/** Pré-visualização fiel de /sponsors, atualizada em tempo real com o estado do editor. */
export function SponsorsPreview({ groups, hidden }: { groups: GridGroup[]; hidden: number }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [lang, setLang] = useState<"pt" | "en">("pt");
  const [size, setSize] = useState<"desktop" | "mobile">("desktop");
  const wrap = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const [h, setH] = useState(400);

  useEffect(() => {
    const w = wrap.current;
    const i = inner.current;
    if (!w || !i) return;
    const measure = () => {
      setScale(Math.min(1, w.clientWidth / WIDTHS[size]));
      setH(i.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(w);
    ro.observe(i);
    return () => ro.disconnect();
  }, [size]);

  const width = WIDTHS[size];
  return (
    <section aria-label="Pré-visualização da página de patrocinadores" className="overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">Pré-visualização</p>
          <p className="text-xs text-muted-foreground">Como fica em /sponsors</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Seg label="Dispositivo" value={size} onChange={setSize} options={[{ v: "desktop", label: "Computador", icon: <Monitor className="size-3.5" /> }, { v: "mobile", label: "Telemóvel", icon: <Smartphone className="size-3.5" /> }]} />
          <Seg label="Tema" value={theme} onChange={setTheme} options={[{ v: "light", label: "Modo claro", icon: <Sun className="size-3.5" /> }, { v: "dark", label: "Modo escuro", icon: <Moon className="size-3.5" /> }]} />
          <Seg label="Idioma" value={lang} onChange={setLang} options={[{ v: "pt", label: "Português", text: "pt" }, { v: "en", label: "Inglês", text: "en" }]} />
        </div>
      </div>
      <div className={cn(theme === "dark" && "dark")}>
        <div ref={wrap} className="bg-background text-foreground">
          <div style={{ height: h * scale, width: width * scale, margin: "0 auto" }} className="overflow-hidden">
            <div ref={inner} style={{ width, transform: `scale(${scale})`, transformOrigin: "top left" }} className="px-5 py-8 sm:px-8" aria-hidden={false}>
              {groups.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-10 text-center">
                  <p className="font-medium">{lang === "pt" ? "Patrocinadores em breve" : "Sponsors coming soon"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{lang === "pt" ? "Estamos a atualizar esta página com os nossos parceiros." : "We are updating this page with our partners."}</p>
                </div>
              ) : (
                <SponsorsGrid groups={groups} locale={lang} interactive={false} visitLabel={(n) => n} />
              )}
            </div>
          </div>
        </div>
      </div>
      {hidden > 0 && <p className="border-t px-3 py-2 text-xs text-muted-foreground">{hidden} patrocinador(es) escondido(s) não aparecem aqui nem no site.</p>}
    </section>
  );
}
