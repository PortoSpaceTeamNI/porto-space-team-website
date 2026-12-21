import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { getNotificationConfig } from "@/lib/notifications";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { NotificationsManager } from "./manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notificações" };

export default async function NotificationsPage() {
  await requirePage("notifications:manage");
  const [config, departments] = await Promise.all([
    getNotificationConfig(),
    db.select({ slug: schema.department.slug, name: schema.department.name }).from(schema.department).orderBy(asc(schema.department.position)),
  ]);
  return (
    <>
      <PageHeader title="Notificações" description="Define que caixas de email recebem o aviso de cada ação do site." />
      <NotificationsManager initial={config} departments={departments.map((d) => ({ slug: d.slug, name: d.name.pt }))} />
    </>
  );
}
