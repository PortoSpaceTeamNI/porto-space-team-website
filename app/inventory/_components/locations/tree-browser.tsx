"use client";

import { ChevronRight, MapPin, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { normalize } from "@/lib/inventory/search";
import { buildTree, pathLabel, type TreeEntry } from "@/lib/inventory/tree";
import { cn } from "@/lib/utils";
import { CreateLocationDialog } from "./location-dialogs";

type Loc = { id: number; parentId: number | null; name: string; description: string };
type Counts = Record<number, { stockLots: number; assets: number }>;

function Row({ n, open, toggle, counts, totals }: { n: TreeEntry<Loc>; open: Set<number>; toggle: (id: number) => void; counts: Counts; totals: Map<number, number> }) {
  const hasKids = n.children.length > 0;
  const isOpen = open.has(n.id);
  const own = (counts[n.id]?.stockLots ?? 0) + (counts[n.id]?.assets ?? 0);
  const total = totals.get(n.id) ?? 0;
  return (
    <li>
      <div className="flex items-center gap-1 rounded-xl hover:bg-muted/60" style={{ paddingLeft: Math.min(n.depth, 6) * 14 }}>
        {hasKids ? (
          <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" onClick={() => toggle(n.id)} aria-expanded={isOpen} aria-label={`${isOpen ? "Fechar" : "Abrir"} ${n.name}`}>
            <ChevronRight className={cn("transition-transform", isOpen && "rotate-90")} />
          </Button>
        ) : (
          <span className="size-11 shrink-0" aria-hidden />
        )}
        <Link href={`/inventory/locations/${n.id}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1 pr-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{n.name}</span>
          <span className="font-mono text-xs text-muted-foreground">L{n.id}</span>
          <span className={cn("min-w-8 rounded-full px-2 py-0.5 text-center text-xs tabular-nums", total > 0 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")} title={own !== total ? `${own} aqui, ${total} com sub-sítios` : undefined}>
            {total}
          </span>
        </Link>
      </div>
      {hasKids && isOpen && (
        <ul>
          {n.children.map((c) => (
            <Row key={c.id} n={c} open={open} toggle={toggle} counts={counts} totals={totals} />
          ))}
        </ul>
      )}
    </li>
  );
}


/** Árvore de sítios com contagens (lotes + unidades, incluindo sub-sítios), pesquisa e criação. */
export function TreeBrowser({ locations, counts, canCreate }: { locations: Loc[]; counts: Counts; canCreate: boolean }) {
  const tree = useMemo(() => buildTree(locations), [locations]);
  const totals = useMemo(() => {
    const t = new Map<number, number>();
    const walk = (n: TreeEntry<Loc>): number => {
      const own = (counts[n.id]?.stockLots ?? 0) + (counts[n.id]?.assets ?? 0);
      const sum = own + n.children.reduce((a, c) => a + walk(c), 0);
      t.set(n.id, sum);
      return sum;
    };
    tree.forEach(walk);
    return t;
  }, [tree, counts]);
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const [q, setQ] = useState("");

  const nq = normalize(q.trim());
  const matches = useMemo(() => {
    if (!nq) return [];
    return locations
      .map((l) => ({ l, path: pathLabel(locations, l.id) }))
      .filter(({ l, path }) => normalize(`${path} ${l.description} L${l.id}`).includes(nq))
      .slice(0, 60);
  }, [locations, nq]);

  const toggle = (id: number) =>
    setOpen((cur) => {
      const n = new Set(cur);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const expandAll = () => setOpen(new Set(locations.filter((l) => locations.some((c) => c.parentId === l.id)).map((l) => l.id)));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar sítio ou código (ex.: caixa 1, L12)…" className="h-11 pl-9 text-base md:text-sm" aria-label="Pesquisar sítios" />
        </div>
        <div className="flex flex-wrap gap-2">
          {!nq && (
            <>
              <Button type="button" variant="outline" className="h-11" onClick={expandAll}>
                Abrir tudo
              </Button>
              <Button type="button" variant="outline" className="h-11" onClick={() => setOpen(new Set())}>
                Fechar tudo
              </Button>
            </>
          )}
          {canCreate && <CreateLocationDialog locations={locations} />}
        </div>
      </div>

      {locations.length === 0 ? (
        <Empty className="surface">
          <EmptyHeader>
            <EmptyTitle>Ainda não há sítios</EmptyTitle>
            <EmptyDescription>Cria o primeiro (ex.: «Armário azul») e depois arruma lá as coisas.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : nq ? (
        <section className="surface p-2" aria-label="Resultados">
          {matches.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Nenhum sítio corresponde a «{q}».</p>
          ) : (
            <ul>
              {matches.map(({ l, path }) => (
                <li key={l.id}>
                  <Link href={`/inventory/locations/${l.id}`} className="flex min-h-11 items-center gap-2 rounded-xl px-3 py-1.5 hover:bg-muted/60">
                    <MapPin className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate text-sm">{path}</span>
                    <span className="font-mono text-xs text-muted-foreground">L{l.id}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="surface p-2" aria-label="Árvore de sítios">
          <ul>
            {tree.map((n) => (
              <Row key={n.id} n={n} open={open} toggle={toggle} counts={counts} totals={totals} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
