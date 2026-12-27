import { can } from "@/lib/authz";
import { PageHeader } from "../../../_components/page-header";
import { requirePage } from "../../../_lib/guard";
import { getPartnerConfig, getTemplates } from "../data";
import { TemplatesView } from "./view";

export const metadata = { title: "Dashboard · Modelos de email" };

export default async function TemplatesPage() {
  const session = await requirePage("partnerships:read");
  const [items, config] = await Promise.all([getTemplates(), getPartnerConfig()]);
  return (
    <>
      <PageHeader title="Modelos de email" description="Textos prontos para contactar empresas. Os campos entre chavetas ({empresa}, {contacto}, {projeto}…) preenches antes de enviar." />
      <TemplatesView items={items} canWrite={can(session.role, "partnerships:write")} email={config.email} />
    </>
  );
}
