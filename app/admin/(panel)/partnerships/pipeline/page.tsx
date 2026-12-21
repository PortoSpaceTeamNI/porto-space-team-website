import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getCompanies } from "../data";
import { QuickActions } from "../quick-actions";
import { PipelineBoard } from "./board";

export const metadata = { title: "Parcerias · Pipeline" };

export default async function PipelinePage() {
  await requirePage("partnerships:read");
  const companies = await getCompanies();
  return (
    <>
      <PageHeader title="Pipeline" description="Arrasta as empresas entre colunas para mudar o estado." actions={<QuickActions />} />
      <PipelineBoard items={companies} />
    </>
  );
}
