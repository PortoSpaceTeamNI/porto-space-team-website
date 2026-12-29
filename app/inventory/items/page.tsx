import Link from "next/link";
import { Boxes, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inventoryOffers } from "@/lib/inventory/gate";
import { listItems, listLowStock } from "@/lib/inventory/queries";
import type { InvKind } from "@/db/schema";
import { requireInventory } from "../_lib/guard";
import { GateLink } from "../_components/inventory-context";
import { ItemCard } from "../_components/items/item-card";
import { ItemFilters } from "../_components/items/item-filters";
import { KIND_LABELS, KIND_ORDER } from "../_components/labels";
import { EmptyState, PageHeader } from "../_components/states";

export const dynamic = "force-dynamic";
export const metadata = { title: "Itens" };

type SP = { q?: string; kind?: string; category?: string; low?: string; limit?: string };

export default async function ItemsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { who } = await requireInventory("inventory:read");
  const kind = KIND_ORDER.includes(sp.kind as InvKind) ? (sp.kind as InvKind) : undefined;
  const category = Number(sp.category) || undefined;
  const limit = Math.min(Math.max(Number(sp.limit) || 40, 40), 400);
  const low = sp.low === "1";

  let items = low ? (await listLowStock()).filter((i) => (!kind || i.kind === kind)) : await listItems({ q: sp.q, kind, categoryId: category, limit: limit + 1 });
  if (low && sp.q) items = items.filter((i) => i.name.toLowerCase().includes(sp.q!.toLowerCase()));
  if (low && category) items = items.filter((i) => i.categoryId === category);
  const hasMore = items.length > limit;
  const shown = items.slice(0, limit);

  const byKind = new Map<InvKind, number>();
  for (const i of shown) byKind.set(i.kind, (byKind.get(i.kind) ?? 0) + 1);

  return (
    <>
      <PageHeader
        title="Itens"
        description="Tudo o que a equipa tem: consumíveis, ferramentas e hardware."
        actions={
          inventoryOffers(who, "inventory:edit") ? (
            <Button asChild className="h-11 gap-2">
              <GateLink permission="inventory:edit" href="/inventory/items/new">
                <Plus /> Novo item
              </GateLink>
            </Button>
          ) : undefined
        }
      />
      <ItemFilters />
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
        <span>
          {shown.length}
          {hasMore ? "+" : ""} {shown.length === 1 ? "item" : "itens"}
        </span>
        {KIND_ORDER.filter((k) => byKind.has(k)).map((k) => (
          <Badge key={k} variant="secondary">
            {KIND_LABELS[k]} · {byKind.get(k)}
          </Badge>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        {shown.length === 0 ? (
          <EmptyState icon={<Boxes />} title="Nenhum item encontrado" description="Tenta outra palavra (a pesquisa percebe português e inglês) ou limpa os filtros." />
        ) : (
          shown.map((it) => <ItemCard key={it.id} item={it} />)
        )}
      </div>
      {hasMore && (
        <div className="mt-4 text-center">
          <Button asChild variant="outline" className="h-11">
            <Link href={{ pathname: "/inventory/items", query: { ...sp, limit: String(limit + 40) } }} scroll={false}>
              Mostrar mais
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}
