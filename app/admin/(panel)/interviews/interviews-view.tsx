"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarClock, CalendarPlus, Loader2, Trash2, Undo2, Video, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dayKey, formatLongDay, formatTime } from "@/lib/applications-shared";
import { cn } from "@/lib/utils";
import { createSlot, createSlotsBulk, deleteSlots, releaseBooking } from "../../_actions/interviews";
import { EmptyState } from "../../_components/page-header";

export type SlotRow = {
  id: string;
  startsAt: string;
  endsAt: string;
  meetUrl: string | null;
  booking: { applicationId: string; name: string; email: string } | null;
};

const WEEKDAYS = [
  { n: 1, l: "Seg" },
  { n: 2, l: "Ter" },
  { n: 3, l: "Qua" },
  { n: 4, l: "Qui" },
  { n: 5, l: "Sex" },
  { n: 6, l: "Sáb" },
  { n: 0, l: "Dom" },
];

function AddSlotsDialog({ departmentId }: { departmentId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const today = new Date().toISOString().slice(0, 10);

  const [day, setDay] = useState(today);
  const [time, setTime] = useState("14:00");
  const [dur, setDur] = useState(30);

  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [wStart, setWStart] = useState("14:00");
  const [wEnd, setWEnd] = useState("18:00");
  const [bDur, setBDur] = useState(30);
  const [gap, setGap] = useState(0);
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);

  const done = (r: { ok: boolean; error?: string; created?: number; skipped?: number }) => {
    if (!r.ok) return void toast.error(r.error ?? "Erro");
    toast.success(`${r.created} horários criados${r.skipped ? ` (${r.skipped} já existiam)` : ""}`);
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <CalendarPlus /> Adicionar horários
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Adicionar horários</DialogTitle>
          <DialogDescription>Horas em Lisboa. Horários repetidos são ignorados.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="bulk">
          <TabsList className="w-full">
            <TabsTrigger value="bulk">Intervalo</TabsTrigger>
            <TabsTrigger value="single">Um horário</TabsTrigger>
          </TabsList>

          <TabsContent value="bulk" className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>De</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Até</Label>
                <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Início do dia</Label>
                <Input type="time" value={wStart} onChange={(e) => setWStart(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Fim do dia</Label>
                <Input type="time" value={wEnd} onChange={(e) => setWEnd(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Duração (min)</Label>
                <Input type="number" min={10} max={240} step={5} value={bDur} onChange={(e) => setBDur(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label>Intervalo entre (min)</Label>
                <Input type="number" min={0} max={120} step={5} value={gap} onChange={(e) => setGap(Number(e.target.value))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Dias da semana</Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((w) => {
                  const on = weekdays.includes(w.n);
                  return (
                    <button
                      key={w.n}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setWeekdays((s) => (on ? s.filter((x) => x !== w.n) : [...s, w.n]))}
                      className={cn("rounded-md border px-3 py-1.5 text-sm transition-colors", on ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}
                    >
                      {w.l}
                    </button>
                  );
                })}
              </div>
            </div>
            <Button
              className="w-full"
              disabled={pending || weekdays.length === 0}
              onClick={() =>
                start(async () =>
                  done(await createSlotsBulk({ departmentId, from, to, windowStart: wStart, windowEnd: wEnd, durationMin: bDur, gapMin: gap, weekdays })),
                )
              }
            >
              {pending && <Loader2 className="animate-spin" />} Gerar horários
            </Button>
          </TabsContent>

          <TabsContent value="single" className="space-y-4 pt-2">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3 space-y-1.5 sm:col-span-1">
                <Label>Dia</Label>
                <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Hora</Label>
                <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Duração (min)</Label>
                <Input type="number" min={10} max={240} step={5} value={dur} onChange={(e) => setDur(Number(e.target.value))} />
              </div>
            </div>
            <Button className="w-full" disabled={pending} onClick={() => start(async () => done(await createSlot({ departmentId, day, time, durationMin: dur })))}>
              {pending && <Loader2 className="animate-spin" />} Adicionar
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export function InterviewsView({
  departments,
  currentId,
  slots,
  showPast,
}: {
  departments: { id: string; name: string }[];
  currentId: string | null;
  slots: SlotRow[];
  showPast: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();

  const days = useMemo(() => {
    const m = new Map<string, SlotRow[]>();
    for (const s of slots) {
      const k = dayKey(s.startsAt);
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()];
  }, [slots]);

  const go = (dept: string, past = showPast) => {
    const p = new URLSearchParams({ dept });
    if (past) p.set("past", "1");
    router.replace(`${pathname}?${p}`);
  };

  const exec = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(msg);
        router.refresh();
      } else toast.error(r.error ?? "Erro");
    });

  if (!currentId) return <EmptyState icon={CalendarClock} title="Sem departamentos" description="Cria primeiro um departamento em Conteúdo → Departamentos." />;

  const booked = slots.filter((s) => s.booking).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={currentId} onValueChange={(v) => go(v)}>
          <SelectTrigger className="w-56" aria-label="Departamento">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Label className="gap-2 font-normal text-muted-foreground">
          <Checkbox checked={showPast} onCheckedChange={(v) => go(currentId, !!v)} /> Mostrar passados (90 dias)
        </Label>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            {slots.length} horários · {booked} reservados
          </span>
          <AddSlotsDialog departmentId={currentId} />
        </div>
      </div>

      {days.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Sem horários neste departamento" description="Adiciona horários para os candidatos convidados poderem marcar entrevista." />
      ) : (
        <div className="space-y-3">
          {days.map(([key, list]) => {
            const free = list.filter((s) => !s.booking);
            return (
              <Card key={key} className="gap-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold capitalize">{formatLongDay(list[0].startsAt, "pt")}</h3>
                  {free.length > 0 && (
                    <Button
                      size="xs"
                      variant="ghost"
                      className="text-destructive"
                      disabled={pending}
                      onClick={() => exec(() => deleteSlots({ ids: free.map((s) => s.id) }), `${free.length} horários apagados`)}
                    >
                      <Trash2 /> Apagar livres ({free.length})
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {list.map((s) =>
                    s.booking ? (
                      <div key={s.id} className="flex min-w-48 items-center gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 py-1.5 pl-3 pr-1.5 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium tabular-nums">
                            {formatTime(s.startsAt, "pt")}–{formatTime(s.endsAt, "pt")}
                          </div>
                          <Link href={`/admin/applications/${s.booking.applicationId}`} className="block truncate text-xs hover:underline">
                            {s.booking.name}
                          </Link>
                        </div>
                        {s.meetUrl && (
                          <Button asChild size="icon-xs" variant="ghost" aria-label="Abrir sala">
                            <a href={s.meetUrl} target="_blank" rel="noreferrer">
                              <Video />
                            </a>
                          </Button>
                        )}
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label="Libertar reserva"
                          title="Libertar reserva"
                          disabled={pending}
                          onClick={() => {
                            if (confirm(`Libertar a reserva de ${s.booking!.name}? O horário volta a ficar disponível.`))
                              exec(() => releaseBooking({ slotId: s.id }), "Reserva libertada");
                          }}
                        >
                          <Undo2 />
                        </Button>
                      </div>
                    ) : (
                      <div key={s.id} className="flex items-center gap-1 rounded-lg border bg-card py-1.5 pl-3 pr-1.5 text-sm tabular-nums">
                        {formatTime(s.startsAt, "pt")}–{formatTime(s.endsAt, "pt")}
                        <Button size="icon-xs" variant="ghost" aria-label="Apagar horário" disabled={pending} onClick={() => exec(() => deleteSlots({ ids: [s.id] }), "Horário apagado")}>
                          <X />
                        </Button>
                      </div>
                    ),
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
