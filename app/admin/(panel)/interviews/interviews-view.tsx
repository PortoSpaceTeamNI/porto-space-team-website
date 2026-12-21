"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarClock, ChevronLeft, ChevronRight, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addDays, lisbonToday, mondayOf } from "@/lib/interviews/lisbon-time";
import { cn } from "@/lib/utils";
import { copyWeek } from "../../_actions/interviews";
import { EmptyState } from "../../_components/page-header";
import { Agenda } from "./agenda";
import { AddSlotsDialog, summary } from "./composer";
import { Planner } from "./planner";
import { SlotDialog } from "./slot-dialog";
import type { Dept, SlotRow } from "./shared";

export type { SlotRow } from "./shared";

const fmtWeek = (week: string) => {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", ...o }).format(new Date(`${d}T12:00:00Z`));
  const end = addDays(week, 6);
  return `${f(week, { day: "numeric", month: "short" })} – ${f(end, { day: "numeric", month: "short", year: "numeric" })}`;
};

export function InterviewsView({
  departments,
  dept,
  week,
  slots,
  agenda,
}: {
  departments: Dept[];
  dept: string;
  week: string;
  slots: SlotRow[];
  agenda: SlotRow[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [navPending, startNav] = useTransition();
  const [copying, startCopy] = useTransition();
  const [open, setOpen] = useState<SlotRow | null>(null);

  if (departments.length === 0)
    return <EmptyState icon={CalendarClock} title="Sem departamentos" description="Cria primeiro um departamento em Conteúdo → Departamentos." />;

  const go = (next: { dept?: string; week?: string }) =>
    startNav(() => {
      const p = new URLSearchParams({ dept: next.dept ?? dept, week: next.week ?? week });
      router.replace(`${pathname}?${p}`);
    });

  const thisWeek = mondayOf(lisbonToday());
  const current = departments.find((d) => d.id === dept);
  const openDept = open ? departments.find((d) => d.id === open.departmentId) : undefined;

  const doCopy = (from: string, to: string, label: string) => {
    if (!current) return void toast.info("Escolhe um departamento para copiar horários.");
    startCopy(async () => {
      const r = await copyWeek({ departmentId: current.id, fromWeek: from, toWeek: to });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${label}: ${summary(r)}`);
      router.refresh();
    });
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Select value={dept} onValueChange={(v) => go({ dept: v })}>
          <SelectTrigger className="w-full sm:w-60" aria-label="Departamento">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os departamentos</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto">
          <AddSlotsDialog departments={departments} slots={slots} defaultDepartmentId={current?.id ?? departments[0].id} />
        </div>
      </div>

      <Tabs defaultValue="planner" className="gap-4">
        <TabsList>
          <TabsTrigger value="planner">Disponibilidade</TabsTrigger>
          <TabsTrigger value="agenda">Agenda de entrevistas</TabsTrigger>
        </TabsList>

        <TabsContent value="planner" className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <Button size="icon-sm" variant="outline" aria-label="Semana anterior" onClick={() => go({ week: addDays(week, -7) })}>
                <ChevronLeft />
              </Button>
              <Button size="icon-sm" variant="outline" aria-label="Semana seguinte" onClick={() => go({ week: addDays(week, 7) })}>
                <ChevronRight />
              </Button>
              <Button size="sm" variant="outline" disabled={week === thisWeek} onClick={() => go({ week: thisWeek })}>
                Hoje
              </Button>
            </div>
            <h2 className="text-sm font-semibold tabular-nums">{fmtWeek(week)}</h2>
            {navPending && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="A carregar" />}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" disabled={copying || !current} title={current ? undefined : "Escolhe um departamento"} onClick={() => doCopy(addDays(week, -7), week, "Semana copiada")}>
                {copying ? <Loader2 className="animate-spin" /> : <Copy />} Copiar semana anterior
              </Button>
              <Button size="sm" variant="outline" disabled={copying || !current} title={current ? undefined : "Escolhe um departamento"} onClick={() => doCopy(week, addDays(week, 7), "Copiado para a semana seguinte")}>
                <Copy /> Copiar para a seguinte
              </Button>
            </div>
          </div>

          <Legend />
          <div className={cn("transition-opacity", navPending && "opacity-60")}>
            <Planner week={week} dept={dept} departments={departments} slots={slots} onOpen={setOpen} />
          </div>
        </TabsContent>

        <TabsContent value="agenda" className="min-w-0">
          <Agenda rows={agenda} departments={departments} onOpen={setOpen} />
        </TabsContent>
      </Tabs>

      <SlotDialog slot={open} dept={openDept} onClose={() => setOpen(null)} />
    </div>
  );
}

function Legend() {
  const item = (cls: string, label: string) => (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-3 rounded-sm border", cls)} aria-hidden /> {label}
    </span>
  );
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {item("border-emerald-500/50 bg-emerald-500/20", "Livre")}
      {item("border-violet-500/50 bg-violet-500/25", "Reservado")}
      {item("border-border bg-muted", "Realizada")}
      {item("border-dashed", "Passado sem reserva")}
    </p>
  );
}
