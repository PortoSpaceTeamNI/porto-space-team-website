import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getCommunications } from "../data";
import { QuickActions } from "../quick-actions";
import { CommunicationsView } from "./view";

export const metadata = { title: "Parcerias · Comunicação" };

export default async function CommunicationsPage() {
  await requirePage("partnerships:read");
  const comms = await getCommunications({ limit: 1000 });
  return (
    <>
      <PageHeader title="Comunicação" description="Tudo o que a equipa falou com empresas, institutos e associações." actions={<QuickActions />} />
      <CommunicationsView items={comms} />
    </>
  );
}
