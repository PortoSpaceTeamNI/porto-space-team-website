"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { findItems } from "../../_actions/search";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { ItemSummary } from "@/lib/inventory/queries";
import { KIND_LABEL } from "./format";

/** Pesquisa de artigos (pt/en sem acentos, no servidor) com resultados tocáveis. */
export function ItemSearch({ onPick, autoFocus, placeholder = "Pesquisar artigo… (ex.: parafuso M3, resistência)" }: { onPick: (item: ItemSummary) => void; autoFocus?: boolean; placeholder?: string }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<ItemSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) return;
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await findItems({ q: query, limit: 12 });
        if (mine !== seq.current) return;
        if (r.ok) {
          setItems(r.items);
          setError(null);
        } else setError(r.error);
      } catch {
        if (mine === seq.current) setError("Não foi possível pesquisar.");
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const query = q.trim();
  const shown = query.length >= 2 ? items : null;
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="h-11 pl-9 text-base md:text-sm" aria-label="Pesquisar artigo" />
        {loading && <Spinner className="absolute top-1/2 right-3 size-4 -translate-y-1/2" />}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {shown && shown.length === 0 && !loading && <p className="px-1 text-sm text-muted-foreground">Nenhum artigo encontrado.</p>}
      {shown && shown.length > 0 && (
        <ul className="max-h-[40dvh] space-y-1 overflow-y-auto" aria-label="Resultados">
          {shown.map((it) => (
            <li key={it.id}>
              <button type="button" onClick={() => onPick(it)} className="flex min-h-11 w-full flex-col items-start justify-center rounded-xl px-3 py-1.5 text-left hover:bg-muted">
                <span className="text-sm font-medium">{it.name}</span>
                <span className="text-xs text-muted-foreground">
                  <span className="font-mono">I{it.id}</span> · {KIND_LABEL[it.kind] ?? it.kind}
                  {it.categoryPath ? ` · ${it.categoryPath}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
