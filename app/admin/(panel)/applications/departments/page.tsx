import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { PageHeader } from "../../../_components/page-header";
import { requirePage } from "../../../_lib/guard";
import { ApplyTextsManager } from "./manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Editar departamentos e vagas" };

export default async function ApplyTextsPage() {
  const session = await requirePage("applications:read");
  const rows = await db.select().from(schema.department).orderBy(asc(schema.department.position));
  return (
    <>
      <PageHeader
        title="Editar departamentos e vagas"
        description="Abre ou fecha as vagas de cada departamento e edita o texto que o candidato lê ao escolhê-lo (botão «Saber mais»). Nada disto altera o site público. O texto completo é diferente do texto curto que aparece no site, que se edita em Departamentos. Se ficar vazio, mostra-se só o texto curto."
      />
      <ApplyTextsManager
        canEdit={can(session.role, "applications:write")}
        items={rows.map((d) => ({
          id: d.id,
          code: d.code,
          name: d.name.pt,
          short: d.description,
          description: d.applyDescription ?? { pt: "", en: "" },
          requirements: d.applyRequirements,
          open: d.open,
        }))}
      />
    </>
  );
}
