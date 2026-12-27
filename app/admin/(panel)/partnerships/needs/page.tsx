import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getNeeds, getPartnerConfig } from "../data";
import { NeedsView } from "./view";

export const metadata = { title: "Dashboard · Necessidades" };

export default async function NeedsPage() {
  await requirePage("partnerships:read");
  const [needs, config] = await Promise.all([getNeeds(), getPartnerConfig()]);
  return (
    <>
      <PageHeader title="Necessidades" description="O que a equipa precisa (material, serviços, dinheiro) e que procuramos junto de parceiros." />
      <NeedsView items={needs} projects={config.projects} />
    </>
  );
}
