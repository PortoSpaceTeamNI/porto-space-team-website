"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Boxes, Loader2, MapPin, ScanLine, Search } from "lucide-react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { searchInventory } from "../../_actions/search";
import { KindIcon } from "../badges";
import { fmtQty } from "@/lib/inventory/quantity";

/** Evento para abrir a pesquisa a partir de qualquer botão (ver OpenSearchButton). */
export const OPEN_SEARCH_EVENT = "inventory:open-search";

type Result = Extract<Awaited<ReturnType<typeof searchInventory>>, { ok: true }>["result"];

/** Paleta de pesquisa global (Cmd/Ctrl-K). Aberta pelo botão da barra de topo ou da barra inferior. */
export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const query = q.trim();
    if (!query) return;
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await searchInventory({ q: query });
        if (mine !== seq.current) return;
        if (r.ok) {
          setResult(r.result);
          setError(false);
        } else setError(true);
      } catch {
        if (mine === seq.current) setError(true);
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  function go(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  const query = q.trim();
  const shown = query ? result : null;
  const empty = !!shown && shown.items.length === 0 && shown.locations.length === 0 && !shown.code;

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Pesquisar" description="Pesquisa artigos, sítios e códigos" className="max-w-xl">
      <Command shouldFilter={false} className="[&_[data-slot=command-input-wrapper]]:p-2">
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              if (!e.target.value.trim()) setResult(null);
            }}
            placeholder="Pesquisar artigos, sítios ou códigos (A107)…"
            aria-label="Pesquisar no inventário"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {loading && <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />}
        </div>
        <CommandList className="max-h-[60dvh]">
          {!query && (
            <CommandGroup heading="Atalhos">
              <CommandItem value="scan" onSelect={() => go("/inventory/scan")} className="min-h-11">
                <ScanLine /> Ler código
              </CommandItem>
              <CommandItem value="items" onSelect={() => go("/inventory/items")} className="min-h-11">
                <Boxes /> Ver todos os itens
              </CommandItem>
            </CommandGroup>
          )}
          {error && <p className="p-4 text-center text-sm text-destructive">Não foi possível pesquisar. Verifica a ligação.</p>}
          {query && !error && empty && !loading && <CommandEmpty>Nada encontrado para «{query}».</CommandEmpty>}
          {shown?.code && (
            <CommandGroup heading="Código">
              <CommandItem value={`code-${shown.code.code}`} onSelect={() => go(shown.code!.path)} className="min-h-11">
                <ScanLine /> <span className="font-mono">{shown.code.code}</span>
                <span className="truncate text-muted-foreground">{shown.code.path}</span>
              </CommandItem>
            </CommandGroup>
          )}
          {shown && shown.items.length > 0 && (
            <CommandGroup heading="Artigos">
              {shown.items.map((it) => (
                <CommandItem key={it.id} value={`item-${it.id}`} onSelect={() => go(`/inventory/items/${it.id}`)} className="min-h-11">
                  <KindIcon kind={it.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{it.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{it.categoryPath || "Sem categoria"}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {it.assetCount > 0 ? `${it.availableCount}/${it.assetCount} un.` : it.uncountedLots > 0 ? "?" : `${fmtQty(it.totalQuantity)} ${it.unit}`}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {shown && shown.locations.length > 0 && (
            <CommandGroup heading="Sítios">
              {shown.locations.map((l) => (
                <CommandItem key={l.id} value={`loc-${l.id}`} onSelect={() => go(`/inventory/locations/${l.id}`)} className="min-h-11">
                  <MapPin />
                  <span className="truncate">{l.path}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
