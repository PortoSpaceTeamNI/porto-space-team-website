import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getCompanies, getPartnerConfig } from "../data";
import { CompaniesView } from "./view";

export const metadata = { title: "Dashboard · Empresas" };

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ stage?: string; owner?: string }> }) {
  await requirePage("partnerships:read");
  const sp = await searchParams;
  const [companies, config] = await Promise.all([getCompanies({ archived: true, withStats: true }), getPartnerConfig()]);
  return (
    <>
      <PageHeader title="Empresas" description="Empresas, institutos e associações." />
      <CompaniesView items={companies} projects={config.projects} initialStage={sp.stage ?? null} initialOwner={sp.owner ?? null} />
    </>
  );
}
