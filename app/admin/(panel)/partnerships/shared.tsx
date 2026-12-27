"use client";

import { ArrowDownLeft, ArrowUpRight, CalendarDays, Mail, MessageCircle, MoreHorizontal, Pencil, Phone, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { lisbonToday } from "@/lib/interviews/lisbon-time";
import { cn } from "@/lib/utils";
import { deleteCommunication, deleteTask, setTaskDone } from "../../_actions/partnerships";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { useAction } from "../../_components/use-action";
import { dateFmt, dateTimeFmt } from "../../_lib/labels";
import { CHANNEL_LABEL, DIRECTION_LABEL, PRIORITY_LABEL, PRIORITY_STYLE, STAGE_STYLE, isOverdue, stageLabel, type CommRow, type Stage, type TaskRow } from "./constants";
import { usePartnerships } from "./provider";

export function StageBadge({ stage, className }: { stage: string; className?: string }) {
  return <Badge className={cn("border-0 font-medium", STAGE_STYLE[stage as Stage] ?? "bg-muted", className)}>{stageLabel(stage)}</Badge>;
}

export function CompanyLink({ id, className }: { id: string | null | undefined; className?: string }) {
  const { companyName } = usePartnerships();
  if (!id) return null;
  return (
    <Link href={`/admin/partnerships/companies/${id}`} className={cn("font-medium hover:text-primary hover:underline", className)}>
      {companyName(id)}
    </Link>
  );
}

const CHANNEL_ICON = { email: Mail, phone: Phone, whatsapp: MessageCircle, meeting: Users, other: MoreHorizontal } as const;

export function CommItem({ c, showCompany = true }: { c: CommRow; showCompany?: boolean }) {
  const { canWrite, userName, openComm } = usePartnerships();
  const { run, pending } = useAction();
  const Icon = CHANNEL_ICON[c.channel as keyof typeof CHANNEL_ICON] ?? MoreHorizontal;
  const out = c.direction === "out";
  return (
    <li className="group flex gap-3 rounded-xl border bg-card p-3.5">
      <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", out ? "bg-primary/10 text-primary" : "bg-sky-500/12 text-sky-700 dark:text-sky-300")}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {showCompany && <CompanyLink id={c.companyId} />}
          <Badge variant="outline" className="gap-1 font-normal">
            {out ? <ArrowUpRight className="size-3" /> : <ArrowDownLeft className="size-3" />}
            {DIRECTION_LABEL[c.direction as "out" | "in"] ?? c.direction}
          </Badge>
          <span className="text-muted-foreground">{CHANNEL_LABEL[c.channel as keyof typeof CHANNEL_LABEL] ?? c.channel}</span>
          {c.onBehalfOf && <Badge variant="secondary" className="font-normal">{c.onBehalfOf}</Badge>}
        </div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm">{c.summary}</p>
        <p className="mt-1.5 text-xs text-muted-foreground">{dateTimeFmt(c.occurredAt)} · {c.authorId ? userName(c.authorId) : (c.authorName ?? "—")}</p>
      </div>
      {canWrite && (
        <div className="flex shrink-0 items-start gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <Button size="icon" variant="ghost" className="size-8" aria-label="Editar" onClick={() => openComm(c)}><Pencil /></Button>
          <ConfirmDialog
            destructive
            title="Apagar esta comunicação?"
            confirmLabel="Apagar"
            onConfirm={() => run(() => deleteCommunication(c.id), "Comunicação apagada")}
            trigger={<Button size="icon" variant="ghost" className="size-8" aria-label="Apagar" disabled={pending}><Trash2 /></Button>}
          />
        </div>
      )}
    </li>
  );
}

export function TaskItem({ t, showCompany = true, compact }: { t: TaskRow; showCompany?: boolean; compact?: boolean }) {
  const { canWrite, userName, openTask } = usePartnerships();
  const { run, pending } = useAction();
  const done = !!t.doneAt;
  const overdue = !done && isOverdue(t.dueAt, lisbonToday());
  return (
    <li className={cn("group flex items-center gap-3 rounded-xl border bg-card px-3.5 py-2.5", overdue && "border-destructive/40 bg-destructive/5")}>
      <Checkbox
        checked={done}
        disabled={!canWrite || pending}
        onCheckedChange={(v) => run(() => setTaskDone(t.id, v === true), v === true ? "Tarefa concluída" : undefined)}
        aria-label={done ? "Reabrir tarefa" : "Concluir tarefa"}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm", done && "text-muted-foreground line-through")}>{t.number != null && <span className="mr-1.5 text-xs tabular-nums text-muted-foreground">#{t.number}</span>}{t.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {t.dueAt && (
            <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-destructive")}>
              <CalendarDays className="size-3" /> {dateFmt(t.dueAt)}{overdue && " · atrasada"}
            </span>
          )}
          {showCompany && t.companyId && <CompanyLink id={t.companyId} className="text-xs font-normal" />}
          {!compact && <span className={cn(!t.assigneeId && !t.assigneeName && "italic")}>{t.assigneeId ? userName(t.assigneeId) : (t.assigneeName ?? "Não atribuído")}</span>}
          {!compact && t.createdByName && <span>· criada por {t.createdByName}</span>}
          {!done && (t.priority === "high" || t.priority === "critical") && (
            <Badge className={cn("h-4 border-0 px-1.5 text-[10px] font-medium", PRIORITY_STYLE[t.priority as keyof typeof PRIORITY_STYLE])}>{PRIORITY_LABEL[t.priority as keyof typeof PRIORITY_LABEL]}</Badge>
          )}
          {!done && t.status === "doing" && <Badge variant="secondary" className="h-4 px-1.5 text-[10px] font-normal">Em curso</Badge>}
        </p>
        {!compact && t.notes && <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-xs text-muted-foreground">{t.notes}</p>}
      </div>
      {canWrite && (
        <div className="flex shrink-0 gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <Button size="icon" variant="ghost" className="size-8" aria-label="Editar" onClick={() => openTask(t)}><Pencil /></Button>
          <ConfirmDialog
            destructive
            title="Apagar esta tarefa?"
            confirmLabel="Apagar"
            onConfirm={() => run(() => deleteTask(t.id), "Tarefa apagada")}
            trigger={<Button size="icon" variant="ghost" className="size-8" aria-label="Apagar"><Trash2 /></Button>}
          />
        </div>
      )}
    </li>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Muted({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">{children}</p>;
}

/** Menu "mover para" reutilizável. */
export function MoreMenu({ children }: { children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" className="size-8" aria-label="Mais ações"><MoreHorizontal /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
export { DropdownMenuItem, DropdownMenuSeparator };
