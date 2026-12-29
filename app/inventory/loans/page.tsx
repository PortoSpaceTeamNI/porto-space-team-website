import { listLocations, listOpenLoans } from "@/lib/inventory/queries";
import { LoansBoard } from "../_components/loans/loans-board";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";

export const dynamic = "force-dynamic";
export const metadata = { title: "Empréstimos · Inventário" };

export default async function LoansPage() {
  const { userId, offersWrite } = await pageGuard("inventory:read");
  const [loans, locations] = await Promise.all([listOpenLoans(), listLocations()]);
  return (
    <>
      <PageHead eyebrow="Inventário" title="Quem tem o quê" description="Ferramentas e hardware emprestados neste momento, por pessoa. Os atrasos aparecem primeiro." />
      <LoansBoard
        me={userId}
        canWrite={offersWrite}
        locations={locations.map((l) => ({ id: l.id, parentId: l.parentId, name: l.name }))}
        loans={loans.map((l) => ({ id: l.id, assetId: l.assetId, itemId: l.itemId, itemName: l.itemName, userId: l.userId, userName: l.userName, takenAt: l.takenAt.toISOString(), dueAt: l.dueAt?.toISOString() ?? null, overdue: l.overdue, note: l.note }))}
      />
    </>
  );
}
