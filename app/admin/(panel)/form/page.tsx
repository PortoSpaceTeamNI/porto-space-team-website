import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { toFormFieldDTO } from "@/lib/data";
import { DEFAULT_FIELDS } from "@/lib/form-fields";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { PageHeader } from "../../_components/page-header";
import { requirePage } from "../../_lib/guard";
import { FormManager } from "./manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Formulário de candidatura" };

export default async function FormPage() {
  const session = await requirePage("form:read");
  const canEdit = can(session.role, "form:manage");
  const rows = await db.select().from(schema.formField).orderBy(asc(schema.formField.position), asc(schema.formField.createdAt));
  const migrated = rows.length > 0;
  return (
    <>
      <PageHeader
        title="Formulário de candidatura"
        description="Campos, ordem, obrigatoriedade e documentos pedidos aos candidatos. As alterações aparecem no site de imediato."
      />
      {!migrated && (
        <p className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          A tabela de campos ainda está vazia (migração por aplicar). O site usa o formulário original até lá.
        </p>
      )}
      <ReadOnly enabled={!canEdit}>
        <FormManager fields={migrated ? rows.map(toFormFieldDTO) : DEFAULT_FIELDS} editable={migrated} />
      </ReadOnly>
    </>
  );
}
