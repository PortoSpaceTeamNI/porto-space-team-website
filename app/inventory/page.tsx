import Link from "next/link";
import { AlertTriangle, Boxes, HandHelping, History, MapPin, PackageCheck, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listLowStock, listMovements, listOpenLoans } from "@/lib/inventory/queries";
import { fmtQty } from "@/lib/inventory/quantity";
import { can } from "@/lib/authz";
import { getSession } from "@/lib/session";
import { requireInventory } from "./_lib/guard";
import { getDashboardCounts } from "./_lib/dashboard";
import { fmtDate } from "./_components/format";
import { MovementsList } from "./_components/movements-list";
import { OpenSearchButton } from "./_components/shell/open-search-button";
import { PageHeader, Section } from "./_components/states";
import { ReceiveButton } from "./_components/stock/receive-sheet";

export const dynamic = "force-dynamic";
export const metadata = { title: "Início" };

function Count({ label, value, href, icon: Icon }: { label: string; value: number; href: string; icon: typeof Boxes }) {
  return (
    <Link href={href} className="surface group flex items-center gap-3 p-3.5 transition-colors hover:border-primary/40">
      <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span>
        <span className="block font-mono text-2xl font-semibold leading-none tabular-nums">{value}</span>
        <span className="text-xs text-muted-foreground">{label}</span>
      </span>
    </Link>
  );
}

export default async function InventoryHome() {
  const { userId, name } = await requireInventory("inventory:read");
  const session = await getSession();
  const [counts, low, loans, movements] = await Promise.all([
    getDashboardCounts(),
    listLowStock(),
    listOpenLoans({ userId }),
    listMovements({ limit: 8 }),
  ]);
  const writable = !!session && can(session.role, "inventory:write");

  return (
    <>
      <PageHeader eyebrow="INVENTARIUS" title={`Olá, ${name.split(" ")[0]}`} description="O que queres fazer?" />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <OpenSearchButton variant="default" label="Pesquisar" className="h-14 gap-2 text-base" />
        <Button asChild variant="outline" className="h-14 gap-2 text-base">
          <Link href="/inventory/scan">
            <ScanLine /> Ler código
          </Link>
        </Button>
        {writable && <ReceiveButton variant="outline" label="Receber stock" goToItem />}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Count label="Itens" value={counts.items} href="/inventory/items" icon={Boxes} />
        <Count label="Lotes em stock" value={counts.lots} href="/inventory/locations" icon={MapPin} />
        <Count label="Unidades" value={counts.assets} href="/inventory/items?kind=tool" icon={PackageCheck} />
        <Count label="Empréstimos" value={counts.openLoans} href="/inventory/loans" icon={HandHelping} />
      </div>

      <div className="mt-5 space-y-5">
        <Section
          title={
            <span className="flex items-center gap-2">
              <HandHelping className="size-4 text-primary" aria-hidden /> Tenho comigo ({loans.length})
            </span>
          }
          action={<Link href="/inventory/loans" className="text-xs text-primary hover:underline">Ver todos</Link>}
        >
          {loans.length === 0 ? (
            <p className="py-3 text-center text-sm text-muted-foreground">Não tens nada emprestado.</p>
          ) : (
            <ul className="divide-y">
              {loans.map((l) => (
                <li key={l.id}>
                  <Link href={`/inventory/assets/${l.assetId}`} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm hover:underline">
                    <span className="truncate font-medium">{l.itemName}</span>
                    <span className={`shrink-0 text-xs ${l.overdue ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                      {l.dueAt ? `${l.overdue ? "atrasado · " : "até "}${fmtDate(l.dueAt)}` : "sem prazo"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title={
            <span className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-destructive" aria-hidden /> Stock baixo ({low.length})
            </span>
          }
          action={low.length > 0 ? <Link href="/inventory/items?low=1" className="text-xs text-primary hover:underline">Ver todos</Link> : undefined}
        >
          {low.length === 0 ? (
            <p className="py-3 text-center text-sm text-muted-foreground">Nada abaixo do mínimo. 🎉</p>
          ) : (
            <ul className="divide-y">
              {low.slice(0, 6).map((i) => (
                <li key={i.id}>
                  <Link href={`/inventory/items/${i.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm hover:underline">
                    <span className="truncate font-medium">{i.name}</span>
                    <span className="shrink-0 font-mono text-xs text-destructive">
                      {fmtQty(i.totalQuantity)} / {fmtQty(i.minStock ?? 0)} {i.unit}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title={
            <span className="flex items-center gap-2">
              <History className="size-4 text-primary" aria-hidden /> Movimentos recentes
            </span>
          }
        >
          <MovementsList movements={movements} showItem />
        </Section>
      </div>
    </>
  );
}
