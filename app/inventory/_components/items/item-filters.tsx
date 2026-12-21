"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useInventory } from "../inventory-context";
import { KIND_LABELS, KIND_ORDER } from "../labels";
import { NativeSelect } from "../native-select";

/** Filtros da lista de itens, guardados no URL (partilháveis e com botão "voltar"). */
export function ItemFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { categories } = useInventory();
  const [q, setQ] = useState(sp.get("q") ?? "");

  function set(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("limit");
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  useEffect(() => {
    if (q === (sp.get("q") ?? "")) return;
    const t = setTimeout(() => set({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = sp.get("q") || sp.get("kind") || sp.get("category") || sp.get("low");
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Filtrar itens (pt/en: «parafuso», «screw»)…" aria-label="Pesquisar itens" className="h-11 rounded-full pl-10" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <NativeSelect aria-label="Tipo" value={sp.get("kind") ?? ""} onChange={(e) => set({ kind: e.target.value || null })} placeholder="Todos os tipos" options={KIND_ORDER.map((k) => ({ value: k, label: KIND_LABELS[k] }))} />
        <NativeSelect aria-label="Categoria" value={sp.get("category") ?? ""} onChange={(e) => set({ category: e.target.value || null })} placeholder="Todas as categorias" options={categories.map((c) => ({ value: c.id, label: c.path }))} />
        <label className="col-span-2 flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm sm:col-span-1">
          <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={sp.get("low") === "1"} onChange={(e) => set({ low: e.target.checked ? "1" : null })} />
          Stock baixo
        </label>
      </div>
      {active && (
        <button type="button" onClick={() => { setQ(""); router.replace(pathname, { scroll: false }); }} className="inline-flex min-h-9 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <X className="size-4" /> Limpar filtros
        </button>
      )}
    </div>
  );
}
