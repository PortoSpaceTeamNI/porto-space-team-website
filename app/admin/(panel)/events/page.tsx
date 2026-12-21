import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { EventsManager } from "./manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Eventos" };

export default async function EventsPage() {
  const session = await requirePage("events:read");
  const canEdit = can(session.role, "events:write");
  const rows = await db.select().from(schema.event).orderBy(desc(schema.event.startsAt));
  return (
    <>
      <PageHeader title="Eventos" description="Bootcamps, workshops, feiras e outras iniciativas em que a equipa participa. Aparecem na página Eventos do site." />
      <ReadOnly enabled={!canEdit}>
        <EventsManager
          items={rows.map((r) => ({
            id: r.id,
            title: r.title,
            description: r.description,
            location: r.location,
            startsAt: r.startsAt.toISOString(),
            endsAt: r.endsAt?.toISOString() ?? null,
          countdownAt: r.countdownAt?.toISOString() ?? null,
            url: r.url,
            coverUrl: r.coverUrl,
            visible: r.visible,
            archived: !!r.archivedAt,
          }))}
        />
      </ReadOnly>
    </>
  );
}
