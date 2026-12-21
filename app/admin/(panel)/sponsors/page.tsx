import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { SponsorsManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function SponsorsPage() {
  const session = await requirePage("sponsors:read");
  const canEdit = can(session.role, "sponsors:write");
  const [categories, sponsors] = await Promise.all([
    db.select().from(schema.sponsorCategory).orderBy(asc(schema.sponsorCategory.position), asc(schema.sponsorCategory.id)),
    db.select().from(schema.sponsor).orderBy(asc(schema.sponsor.position), asc(schema.sponsor.id)),
  ]);
  return (
    <>
      <PageHeader title="Patrocinadores" description="Escolhe o tipo de patrocínio de cada parceiro e arrasta para definir a posição na página." />
      <ReadOnly enabled={!canEdit}>
        <SponsorsManager categories={categories} sponsors={sponsors} />
      </ReadOnly>
    </>
  );
}
