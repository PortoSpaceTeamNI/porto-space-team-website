import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { getTasks } from "../data";
import { QuickActions } from "../quick-actions";
import { TasksView } from "./view";

export const metadata = { title: "Dashboard · Tarefas" };

export default async function TasksPage() {
  const session = await requirePage("partnerships:read");
  const tasks = await getTasks({ limit: 1500 });
  return (
    <>
      <PageHeader title="Tarefas" description="O que está por fazer junto de parceiros." actions={<QuickActions />} />
      <TasksView items={tasks} meId={session.user.id} />
    </>
  );
}
