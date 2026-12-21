import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { StatsForm } from "./stats-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requirePage("content:write");
  const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "stats")).limit(1);
  const stats = (row?.value as { founded: number; members: number; projects: number } | undefined) ?? {
    founded: 2019,
    members: 60,
    projects: 3,
  };
  return (
    <>
      <PageHeader title="Definições do site" description="Números mostrados na página inicial." />
      <StatsForm initial={stats} />
    </>
  );
}
