import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { PageHeader } from "../../_components/page-header";
import { SponsorsManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function SponsorsPage() {
  const [categories, sponsors] = await Promise.all([
    db.select().from(schema.sponsorCategory).orderBy(asc(schema.sponsorCategory.tier), asc(schema.sponsorCategory.position)),
    db.select().from(schema.sponsor).orderBy(asc(schema.sponsor.position)),
  ]);
  return (
    <>
      <PageHeader title="Patrocinadores" description="Categorias (escalões) e respetivos patrocinadores. Ordem de exibição = ordem da lista." />
      <SponsorsManager categories={categories} sponsors={sponsors} />
    </>
  );
}
