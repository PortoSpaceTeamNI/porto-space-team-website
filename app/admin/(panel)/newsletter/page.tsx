import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { PageHeader } from "../../_components/page-header";
import { NewsletterManager } from "./manager";

export const dynamic = "force-dynamic";

export default async function NewsletterPage() {
  const [subs, issues] = await Promise.all([
    db.select().from(schema.newsletterSubscriber).orderBy(desc(schema.newsletterSubscriber.subscribedAt)),
    db.select().from(schema.newsletter).orderBy(desc(schema.newsletter.createdAt)),
  ]);
  return (
    <>
      <PageHeader title="Newsletter" description="Subscritores e edições. Cada edição é enviada na língua do subscritor." />
      <NewsletterManager
        subscribers={subs.map((s) => ({
          id: s.id,
          email: s.email,
          name: s.name,
          locale: s.locale,
          subscribedAt: s.subscribedAt.toISOString(),
          active: !s.unsubscribedAt,
        }))}
        issues={issues.map((i) => ({
          id: i.id,
          number: i.number,
          title: i.title,
          pdfUrl: i.pdfUrl,
          sentAt: i.sentAt?.toISOString() ?? null,
          sentCount: i.sentCount,
        }))}
      />
    </>
  );
}
