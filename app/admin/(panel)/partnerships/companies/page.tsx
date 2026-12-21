import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getCompanies } from "../data";
import { CompaniesView } from "./view";

export const metadata = { title: "Parcerias · Empresas" };

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ stage?: string; owner?: string }> }) {
  await requirePage("partnerships:read");
  const sp = await searchParams;
  const companies = await getCompanies({ archived: true, withStats: true });
  return (
    <>
      <PageHeader title="Empresas" description="Empresas, institutos e associações." />
      <CompaniesView items={companies} initialStage={sp.stage ?? null} initialOwner={sp.owner ?? null} />
    </>
  );
}
