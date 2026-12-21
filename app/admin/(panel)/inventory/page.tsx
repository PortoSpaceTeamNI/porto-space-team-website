import { asc, desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { requirePage } from "../../_lib/guard";
import type { InventoryItemRow, InventoryLoanRow, ItemStatus } from "../../_lib/inventory-shared";
import { PageHeader } from "../../_components/page-header";
import { InventoryManager } from "./manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inventário" };

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const session = await requirePage("inventory:read");
  const { item: openCode } = await searchParams;
  const [items, loans, departments] = await Promise.all([
    db.select().from(schema.inventoryItem).orderBy(desc(schema.inventoryItem.createdAt)).limit(500),
    db.select().from(schema.inventoryLoan).orderBy(desc(schema.inventoryLoan.loanedAt)).limit(3000),
    db.select({ id: schema.department.id, name: schema.department.name }).from(schema.department).orderBy(asc(schema.department.position)),
  ]);
  const rows: InventoryItemRow[] = items.map((i) => ({
    id: i.id, code: i.code, name: i.name, category: i.category, quantity: i.quantity, minQuantity: i.minQuantity,
    location: i.location, status: i.status as ItemStatus, departmentId: i.departmentId, serialNumber: i.serialNumber,
    valueCents: i.valueCents, acquiredAt: iso(i.acquiredAt), supplier: i.supplier, photoUrl: i.photoUrl, notes: i.notes,
    archivedAt: iso(i.archivedAt), createdAt: i.createdAt.toISOString(),
  }));
  const loanRows: InventoryLoanRow[] = loans.map((l) => ({
    id: l.id, itemId: l.itemId, borrowerName: l.borrowerName, borrowerEmail: l.borrowerEmail, quantity: l.quantity,
    loanedAt: l.loanedAt.toISOString(), dueAt: iso(l.dueAt), returnedAt: iso(l.returnedAt), notes: l.notes,
  }));
  return (
    <>
      <PageHeader title="Inventário" description="Material da equipa: localização, estado, empréstimos e etiquetas com QR." />
      <InventoryManager
        items={rows}
        loans={loanRows}
        departments={departments.map((d) => ({ id: d.id, name: d.name.pt }))}
        canWrite={can(session.role, "inventory:write")}
        openCode={openCode ?? null}
        truncated={items.length >= 500}
      />
    </>
  );
}
