import Link from "next/link";
import { requirePage } from "../../_lib/guard";
import { Card } from "@/components/ui/card";
import { lisbonToday } from "@/lib/interviews/lisbon-time";
import { PageHeader } from "../../_components/page-header";
import { dateFmt } from "../../_lib/labels";
import { STAGES, STAGE_DOT, STAGE_LABEL, eur, isOverdue } from "./constants";
import { getCommunications, getCompanies, getTasks } from "./data";
import { QuickActions } from "./quick-actions";
import { CommItem, Muted, Section, StageBadge, TaskItem } from "./shared";
import { cn } from "@/lib/utils";

export const metadata = { title: "Parcerias" };

export default async function PartnershipsHome() {
  const session = await requirePage("partnerships:read");
  const me = session.user.id;
  const today = lisbonToday();
  const [companies, myTasks, allOpen, recent] = await Promise.all([
    getCompanies(),
    getTasks({ assigneeId: me, openOnly: true, limit: 50 }),
    getTasks({ openOnly: true, limit: 2000 }),
    getCommunications({ limit: 8 }),
  ]);
  const mine = companies.filter((c) => c.ownerId === me && !["declined", "inactive"].includes(c.stage));
  const byStage = Object.fromEntries(STAGES.map((s) => [s, companies.filter((c) => c.stage === s).length]));
  const confirmed = companies.filter((c) => c.stage === "confirmed").reduce((a, c) => a + (c.valueCents ?? 0), 0);
  const overdue = allOpen.filter((t) => isOverdue(t.dueAt, today)).length;
  const first = session.user.name.split(" ")[0];
  const dateLabel = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <>
      <PageHeader title={`Olá, ${first}`} description={<span className="capitalize">{dateLabel}</span>} actions={<QuickActions />} />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {STAGES.map((s) => (
          <Link key={s} href={`/admin/partnerships/companies?stage=${s}`}>
            <Card className="gap-1 p-4 transition-colors hover:border-primary/40">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn("size-2 rounded-full", STAGE_DOT[s])} />{STAGE_LABEL[s]}</div>
              <div className="text-2xl font-semibold tabular-nums">{byStage[s]}</div>
            </Card>
          </Link>
        ))}
        <Card className="col-span-1 gap-1 p-4 sm:col-span-2 lg:col-span-1">
          <div className="text-xs text-muted-foreground">Valor confirmado</div>
          <div className="text-2xl font-semibold tabular-nums">{eur(confirmed)}</div>
        </Card>
        <Link href="/admin/partnerships/tasks" className="col-span-1 sm:col-span-2 lg:col-span-1">
          <Card className={cn("gap-1 p-4 transition-colors hover:border-primary/40", overdue > 0 && "border-destructive/40")}>
            <div className="text-xs text-muted-foreground">Tarefas atrasadas</div>
            <div className={cn("text-2xl font-semibold tabular-nums", overdue > 0 && "text-destructive")}>{overdue}</div>
          </Card>
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="As minhas tarefas" action={<Link href="/admin/partnerships/tasks" className="text-xs text-muted-foreground hover:text-foreground">Ver todas</Link>}>
          {myTasks.length === 0 ? (
            <Muted>Sem tarefas abertas atribuídas a ti. 🎉</Muted>
          ) : (
            <ul className="space-y-2">{myTasks.slice(0, 8).map((t) => <TaskItem key={t.id} t={t} compact />)}</ul>
          )}
          {myTasks.length > 8 && <p className="mt-2 text-xs text-muted-foreground">+{myTasks.length - 8} tarefas</p>}
        </Section>

        <Section title="As minhas empresas" action={<Link href={`/admin/partnerships/companies?owner=${me}`} className="text-xs text-muted-foreground hover:text-foreground">Ver todas</Link>}>
          {mine.length === 0 ? (
            <Muted>Ainda não és responsável por nenhuma empresa.</Muted>
          ) : (
            <ul className="space-y-2">
              {mine.slice(0, 8).map((c) => {
                const late = isOverdue(c.nextStepAt, today);
                return (
                  <li key={c.id}>
                    <Link href={`/admin/partnerships/companies/${c.id}`} className="flex items-center gap-3 rounded-xl border bg-card px-3.5 py-2.5 transition-colors hover:border-primary/40">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <p className={cn("truncate text-xs text-muted-foreground", late && "text-destructive")}>
                          {c.nextStep ? `${c.nextStep}${c.nextStepAt ? ` · ${dateFmt(c.nextStepAt)}` : ""}` : "Sem próximo passo"}
                        </p>
                      </div>
                      <StageBadge stage={c.stage} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section className="lg:col-span-2" title="Comunicação recente da equipa" action={<Link href="/admin/partnerships/communications" className="text-xs text-muted-foreground hover:text-foreground">Ver tudo</Link>}>
          {recent.length === 0 ? <Muted>Ainda não há comunicações registadas.</Muted> : <ul className="grid gap-2 lg:grid-cols-2">{recent.map((c) => <CommItem key={c.id} c={c} />)}</ul>}
        </Section>
      </div>
    </>
  );
}
