import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getNeeds } from "../data";
import { NeedsView } from "./view";

export const metadata = { title: "Dashboard · Necessidades" };

export default async function NeedsPage() {
  await requirePage("partnerships:read");
  const needs = await getNeeds();
  return (
    <>
      <PageHeader title="Necessidades" description="O que a equipa precisa (material, serviços, dinheiro) e que procuramos junto de parceiros." />
      <NeedsView items={needs} />
    </>
  );
}
