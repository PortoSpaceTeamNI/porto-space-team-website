import { asc, desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { PageHeader } from "../../_components/page-header";
import { TimelineManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function TimelinePage() {
  const rows = await db.select().from(schema.timelineItem).orderBy(desc(schema.timelineItem.year), asc(schema.timelineItem.position));
  return (
    <>
      <PageHeader title="História" description="Marcos da equipa, por ano. Dentro do mesmo ano, a ordem é a da lista." />
      <TimelineManager items={rows} />
    </>
  );
}
