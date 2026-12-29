import { listReservations } from "@/lib/inventory/queries";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";
import { ReservationsBoard } from "../_components/reservations-board";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reservas · Inventário" };

export default async function ReservationsPage() {
  const { actor, userId } = await pageGuard("inventory:read");
  return (
    <>
      <PageHead eyebrow="Inventário" title="Reservas" description="O que já está destinado a alguém, agora e nas próximas datas." />
      <ReservationsBoard reservations={await listReservations(actor)} me={userId} />
    </>
  );
}
