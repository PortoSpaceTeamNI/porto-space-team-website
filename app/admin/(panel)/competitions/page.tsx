import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { ReadOnly } from "../../_components/read-only";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { CompetitionsManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function CompetitionsPage() {
  const session = await requirePage("competitions:read");
  const canEdit = can(session.role, "competitions:write");
  const rows = await db.select().from(schema.competition).orderBy(desc(schema.competition.startsAt));
  return (
    <>
      <PageHeader title="Competições" description="O contador decrescente só aparece nas competições em que o ligas (e escolhes a data). A da data mais próxima aparece no topo da home." />
      <ReadOnly enabled={!canEdit}>
      <CompetitionsManager
        nextId={rows.filter((r) => r.visible && !r.archivedAt && r.countdownAt && r.countdownAt >= new Date()).sort((a, b) => +a.countdownAt! - +b.countdownAt!)[0]?.id}
        items={rows.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          location: r.location,
          startsAt: r.startsAt.toISOString(),
          endsAt: r.endsAt?.toISOString() ?? null,
          countdownAt: r.countdownAt?.toISOString() ?? null,
          url: r.url,
          coverUrl: r.coverUrl,
          featured: r.featured,
          visible: r.visible,
          archived: !!r.archivedAt,
        }))}
      />
      </ReadOnly>
    </>
  );
}
