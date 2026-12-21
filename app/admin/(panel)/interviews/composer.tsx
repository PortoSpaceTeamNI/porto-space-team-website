"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatTime } from "@/lib/applications-shared";
import { addDays, lisbonToday, mondayOf } from "@/lib/interviews/lisbon-time";
import { generateSlots, partitionConflicts } from "@/lib/interviews/slots";
import { cn } from "@/lib/utils";
import { createSlotsBulk, type CreateResult } from "../../_actions/interviews";
import { WEEKDAYS, type Dept, type SlotRow } from "./shared";

export type ComposerValues = {
  departmentId: string;
  from: string;
  to: string;
  windowStart: string;
  windowEnd: string;
  durationMin: number;
  gapMin: number;
  weekdays: number[];
};

const DURATIONS = [15, 20, 30, 45, 60];

/** Modelos rápidos: preenchem o formulário (a pré-visualização mostra o resultado antes de criar). */
function templates(today: string) {
  const mon = mondayOf(today);
  const thisFrom = today > mon ? today : mon;
  const mk = (label: string, weekOffset: 0 | 1, windowStart: string, windowEnd: string) => {
    const monday = addDays(mon, weekOffset * 7);
    return {
      label,
      values: {
        from: weekOffset === 0 ? thisFrom : monday,
        to: addDays(monday, 4),
        windowStart,
        windowEnd,
        durationMin: 30,
        gapMin: 0,
        weekdays: [1, 2, 3, 4, 5],
      },
    };
  };
  return [
    mk("Esta semana · 14h–18h · 30 min", 0, "14:00", "18:00"),
    mk("Esta semana · 10h–13h · 30 min", 0, "10:00", "13:00"),
    mk("Próxima semana · 14h–18h · 30 min", 1, "14:00", "18:00"),
    mk("Próxima semana · 10h–13h · 30 min", 1, "10:00", "13:00"),
  ];
}

export function SlotComposer({
  departments,
  slots,
  initial,
  withTemplates,
  onDone,
}: {
  departments: Dept[];
  slots: SlotRow[];
  initial: ComposerValues;
  withTemplates?: boolean;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [v, setV] = useState<ComposerValues>(initial);
  const set = <K extends keyof ComposerValues>(k: K, val: ComposerValues[K]) => setV((s) => ({ ...s, [k]: val }));

  const preview = useMemo(() => {
    const gen = generateSlots(v);
    if (!gen.ok) return { error: gen.error } as const;
    const existing = slots
      .filter((s) => s.departmentId === v.departmentId)
      .map((s) => ({ start: new Date(s.startsAt), end: new Date(s.endsAt) }));
    const { fresh, conflicts, duplicates } = partitionConflicts(gen.ranges, existing);
    return { fresh, conflicts: conflicts.length, duplicates, past: gen.past, nonexistent: gen.nonexistent } as const;
  }, [v, slots]);

  const submit = () =>
    start(async () => {
      const r = await createSlotsBulk(v);
      if (!r.ok) return void toast.error(r.error);
      toast.success(summary(r));
      onDone();
      router.refresh();
    });

  const labelFor = "text-xs text-muted-foreground";
  return (
    <div className="space-y-4">
      {withTemplates && (
        <div className="space-y-1.5">
          <p className={labelFor}>Modelos rápidos</p>
          <div className="flex flex-wrap gap-1.5">
            {templates(lisbonToday()).map((t) => (
              <Button key={t.label} type="button" size="xs" variant="outline" onClick={() => setV((s) => ({ ...s, ...t.values }))}>
                {t.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="cmp-dept">Departamento</Label>
        <Select value={v.departmentId} onValueChange={(x) => set("departmentId", x)}>
          <SelectTrigger id="cmp-dept" className="w-full">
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
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="cmp-from">De</Label>
          <Input id="cmp-from" type="date" value={v.from} onChange={(e) => set("from", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cmp-to">Até</Label>
          <Input id="cmp-to" type="date" value={v.to} min={v.from} onChange={(e) => set("to", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cmp-ws">Início do dia</Label>
          <Input id="cmp-ws" type="time" step={300} value={v.windowStart} onChange={(e) => set("windowStart", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cmp-we">Fim do dia</Label>
          <Input id="cmp-we" type="time" step={300} value={v.windowEnd} onChange={(e) => set("windowEnd", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cmp-dur">Duração (min)</Label>
          <Input id="cmp-dur" type="number" min={10} max={240} step={5} value={v.durationMin} onChange={(e) => set("durationMin", Number(e.target.value))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cmp-gap">Pausa entre (min)</Label>
          <Input id="cmp-gap" type="number" min={0} max={120} step={5} value={v.gapMin} onChange={(e) => set("gapMin", Number(e.target.value))} />
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5" aria-label="Durações habituais">
        {DURATIONS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => set("durationMin", d)}
            aria-pressed={v.durationMin === d}
            className={cn("rounded-md border px-2 py-0.5 text-xs", v.durationMin === d ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}
          >
            {d} min
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <Label>Dias da semana</Label>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((w) => {
            const on = v.weekdays.includes(w.n);
            return (
              <button
                key={w.n}
                type="button"
                aria-pressed={on}
                aria-label={w.long}
                onClick={() => set("weekdays", on ? v.weekdays.filter((x) => x !== w.n) : [...v.weekdays, w.n])}
                className={cn("rounded-md border px-3 py-1.5 text-sm transition-colors", on ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}
              >
                {w.l}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border bg-muted/40 p-3 text-sm" aria-live="polite">
        {"error" in preview ? (
          <p className="flex items-start gap-2 text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" /> {preview.error}
          </p>
        ) : (
          <>
            <p className="font-medium">
              {preview.fresh.length === 0 ? "Nenhum horário novo" : `${preview.fresh.length} ${preview.fresh.length === 1 ? "horário novo" : "horários novos"}`}
              {preview.fresh.length > 0 && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {formatTime(preview.fresh[0].start.toISOString(), "pt")}
                  {preview.fresh.length > 1 && `…${formatTime(preview.fresh[preview.fresh.length - 1].end.toISOString(), "pt")}`}
                </span>
              )}
            </p>
            {(preview.conflicts > 0 || preview.past > 0 || preview.nonexistent > 0) && (
              <ul className="mt-1.5 space-y-0.5 text-xs text-amber-700 dark:text-amber-300">
                {preview.duplicates > 0 && <li>{preview.duplicates} já existem exatamente iguais (ignorados)</li>}
                {preview.conflicts - preview.duplicates > 0 && <li>{preview.conflicts - preview.duplicates} sobrepõem-se a horários existentes (ignorados)</li>}
                {preview.past > 0 && <li>{preview.past} já passaram (ignorados)</li>}
                {preview.nonexistent > 0 && <li>{preview.nonexistent} dia(s) caem na hora que não existe na mudança de hora (ignorados)</li>}
              </ul>
            )}
          </>
        )}
      </div>

      <Button className="w-full" disabled={pending || "error" in preview || preview.fresh.length === 0} onClick={submit}>
        {pending && <Loader2 className="animate-spin" />} {"error" in preview || preview.fresh.length === 0 ? "Criar horários" : `Criar ${preview.fresh.length} ${preview.fresh.length === 1 ? "horário" : "horários"}`}
      </Button>
    </div>
  );
}

export function summary(r: CreateResult): string {
  const skipped = r.duplicates + r.conflicts + r.past + r.nonexistent;
  return `${r.created} ${r.created === 1 ? "horário criado" : "horários criados"}${skipped ? ` (${skipped} ignorados: já existiam, sobrepunham-se ou já passaram)` : ""}`;
}

export function defaultValues(departmentId: string): ComposerValues {
  const today = lisbonToday();
  return { departmentId, from: today, to: today, windowStart: "14:00", windowEnd: "18:00", durationMin: 30, gapMin: 0, weekdays: [1, 2, 3, 4, 5] };
}

/** Botão + diálogo "Adicionar horários" com modelos rápidos. */
export function AddSlotsDialog({ departments, slots, defaultDepartmentId }: { departments: Dept[]; slots: SlotRow[]; defaultDepartmentId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={departments.length === 0}>
          <CalendarPlus /> Adicionar horários
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Adicionar horários</DialogTitle>
          <DialogDescription>Horas em Lisboa. Horários repetidos ou sobrepostos são ignorados.</DialogDescription>
        </DialogHeader>
        {open && <SlotComposer departments={departments} slots={slots} initial={defaultValues(defaultDepartmentId)} withTemplates onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
