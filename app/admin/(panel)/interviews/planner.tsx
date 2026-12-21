"use client";

import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDayParts, formatTime } from "@/lib/applications-shared";
import { addDays, lisbonDayKey, lisbonMinutesOfDay, lisbonToday, minToTime, weekdayOf } from "@/lib/interviews/lisbon-time";
import { cn } from "@/lib/utils";
import { SlotComposer, defaultValues } from "./composer";
import { STATE_STYLE, range, slotState, type Dept, type SlotRow } from "./shared";

const HOUR_PX = 56;
const SNAP = 15;

type Positioned = { slot: SlotRow; top: number; height: number; lane: number; lanes: number };

/** Distribui horários sobrepostos (só acontece na vista "Todos") por faixas lado a lado. */
function layout(list: SlotRow[], startMin: number): Positioned[] {
  const items = list
    .map((slot) => {
      const a = lisbonMinutesOfDay(slot.startsAt);
      const dur = Math.max(10, Math.round((new Date(slot.endsAt).getTime() - new Date(slot.startsAt).getTime()) / 60_000));
      return { slot, a, b: a + dur };
    })
    .sort((x, y) => x.a - y.a || x.b - y.b);
  const laneEnds: number[] = [];
  const placed = items.map((it) => {
    let lane = laneEnds.findIndex((end) => end <= it.a);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = it.b;
    return { ...it, lane };
  });
  const lanes = Math.max(1, laneEnds.length);
  return placed.map((p) => ({
    slot: p.slot,
    top: ((p.a - startMin) / 60) * HOUR_PX,
    height: Math.max(20, ((p.b - p.a) / 60) * HOUR_PX - 2),
    lane: p.lane,
    lanes,
  }));
}

const snap = (m: number) => Math.round(m / SNAP) * SNAP;

export function Planner({
  week,
  dept,
  departments,
  slots,
  onOpen,
}: {
  week: string;
  dept: string;
  departments: Dept[];
  slots: SlotRow[];
  onOpen: (s: SlotRow) => void;
}) {
  const now = Date.now();
  const today = lisbonToday(now);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const deptCode = (id: string) => departments.find((d) => d.id === id)?.code ?? "";

  const byDay = useMemo(() => {
    const m = new Map<string, SlotRow[]>();
    for (const s of slots) {
      const k = lisbonDayKey(s.startsAt);
      if (k >= days[0] && k <= days[6]) m.set(k, [...(m.get(k) ?? []), s]);
    }
    return m;
  }, [slots, days]);

  // intervalo de horas visível: 8h–20h, alargado se houver horários fora disso
  const [startMin, endMin] = useMemo(() => {
    let lo = 8 * 60;
    let hi = 20 * 60;
    for (const list of byDay.values())
      for (const s of list) {
        const a = lisbonMinutesOfDay(s.startsAt);
        const b = a + Math.round((new Date(s.endsAt).getTime() - new Date(s.startsAt).getTime()) / 60_000);
        lo = Math.min(lo, Math.floor(a / 60) * 60);
        hi = Math.max(hi, Math.min(24 * 60, Math.ceil(b / 60) * 60));
      }
    return [lo, hi];
  }, [byDay]);
  const hours = (endMin - startMin) / 60;

  // criação por clique/arrasto
  const [drag, setDrag] = useState<{ day: string; a: number; b: number } | null>(null);
  const dragRef = useRef<typeof drag>(null);
  const [create, setCreate] = useState<{ day: string; start: number; end: number; key: number } | null>(null);
  const defaultDept = dept !== "all" ? dept : (departments[0]?.id ?? "");

  const minuteAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(endMin, Math.max(startMin, snap(startMin + ((e.clientY - r.top) / HOUR_PX) * 60)));
  };
  const onDown = (day: string) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-chip]")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const m = minuteAt(e);
    dragRef.current = { day, a: m, b: m };
    setDrag(dragRef.current);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = { ...dragRef.current, b: minuteAt(e) };
    setDrag(dragRef.current);
  };
  const onUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    let lo = Math.min(d.a, d.b);
    let hi = Math.max(d.a, d.b);
    if (hi - lo < SNAP) hi = Math.min(endMin, lo + 60); // clique simples → 1 hora
    if (hi - lo < SNAP) lo = Math.max(startMin, hi - 60);
    setCreate({ day: d.day, start: lo, end: hi, key: Date.now() });
  };

  const openCreate = (day: string, start = 14 * 60, end = 18 * 60) => setCreate({ day, start, end, key: Date.now() });

  return (
    <>
      {/* ------------------------- Desktop: grelha semanal ------------------------- */}
      <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
        <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] border-b bg-muted/40">
          <div />
          {days.map((d) => {
            const list = byDay.get(d) ?? [];
            const free = list.filter((s) => slotState(s, now) === "free").length;
            const booked = list.filter((s) => s.booking).length;
            const p = formatDayParts(`${d}T12:00:00Z`, "pt");
            return (
              <div key={d} className={cn("min-w-0 border-l px-2 py-2 text-center", d === today && "bg-primary/10")}>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{p.weekday}</p>
                <p className={cn("text-lg font-semibold leading-tight tabular-nums", d === today && "text-primary")}>{p.day}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {list.length === 0 ? "—" : `${free} livres · ${booked} res.`}
                </p>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))]">
          <div className="relative" style={{ height: hours * HOUR_PX }} aria-hidden>
            {Array.from({ length: hours }, (_, i) => (
              <span key={i} className="absolute right-1.5 -translate-y-1/2 text-[11px] tabular-nums text-muted-foreground" style={{ top: i * HOUR_PX, display: i === 0 ? "none" : undefined }}>
                {minToTime(startMin + i * 60)}
              </span>
            ))}
          </div>
          {days.map((d) => {
            const placed = layout(byDay.get(d) ?? [], startMin);
            const sel = drag?.day === d ? drag : null;
            return (
              <div
                key={d}
                role="group"
                aria-label={`Horários de ${formatDayParts(`${d}T12:00:00Z`, "pt").weekday} ${d.slice(8)}`}
                onPointerDown={onDown(d)}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={() => {
                  dragRef.current = null;
                  setDrag(null);
                }}
                className={cn("relative min-w-0 cursor-crosshair touch-pan-y select-none border-l", d === today && "bg-primary/[0.03]")}
                style={{
                  height: hours * HOUR_PX,
                  backgroundImage: "linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
                  backgroundSize: `100% ${HOUR_PX}px`,
                }}
              >
                {placed.map(({ slot, top, height, lane, lanes }) => {
                  const st = slotState(slot, now);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      data-chip
                      onClick={() => onOpen(slot)}
                      title={slot.booking ? `${range(slot)} · ${slot.booking.name}` : range(slot)}
                      className={cn(
                        "absolute flex flex-col overflow-hidden rounded-md border px-1.5 py-0.5 text-left text-[11px] leading-tight outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                        STATE_STYLE[st],
                      )}
                      style={{ top, height, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}
                    >
                      <span className="truncate font-medium tabular-nums">
                        {formatTime(slot.startsAt, "pt")}
                        {dept === "all" && <span className="ml-1 font-normal opacity-70">{deptCode(slot.departmentId)}</span>}
                      </span>
                      {slot.booking && height >= 34 && <span className="truncate">{slot.booking.name}</span>}
                    </button>
                  );
                })}
                {sel && (
                  <div
                    className="pointer-events-none absolute inset-x-0.5 rounded-md border-2 border-primary bg-primary/20 text-center text-[11px] font-medium text-primary"
                    style={{ top: ((Math.min(sel.a, sel.b) - startMin) / 60) * HOUR_PX, height: Math.max(8, (Math.abs(sel.b - sel.a) / 60) * HOUR_PX) }}
                  >
                    {minToTime(Math.min(sel.a, sel.b))}–{minToTime(Math.max(sel.a, sel.b))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="border-t bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          Clica ou arrasta numa coluna para criar horários nesse intervalo. Clica num horário para gerir.
        </p>
      </div>

      {/* ------------------------- Mobile: lista por dia ------------------------- */}
      <div className="space-y-3 md:hidden">
        {days.map((d) => {
          const list = (byDay.get(d) ?? []).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
          const p = formatDayParts(`${d}T12:00:00Z`, "pt");
          return (
            <section key={d} className={cn("rounded-xl border bg-card p-3", d === today && "border-primary/50")} aria-label={`${p.weekday} ${p.day}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold capitalize">
                  {p.weekday} {p.day} {p.month}
                  {d === today && <span className="ml-2 text-xs font-normal text-primary">hoje</span>}
                </h3>
                <Button size="xs" variant="ghost" onClick={() => openCreate(d)} aria-label={`Adicionar horários a ${p.weekday} ${p.day}`}>
                  <Plus /> Adicionar
                </Button>
              </div>
              {list.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">Sem horários.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {list.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onOpen(s)}
                      className={cn("min-h-9 min-w-0 rounded-lg border px-2.5 py-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring", STATE_STYLE[slotState(s, now)])}
                    >
                      <span className="block font-medium tabular-nums">
                        {range(s)}
                        {dept === "all" && <span className="ml-1.5 text-xs font-normal opacity-70">{deptCode(s.departmentId)}</span>}
                      </span>
                      {s.booking && <span className="block max-w-[11rem] truncate text-xs">{s.booking.name}</span>}
                    </button>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <Dialog open={!!create} onOpenChange={(o) => !o && setCreate(null)}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Criar horários</DialogTitle>
            <DialogDescription>Horas em Lisboa. Ajusta o intervalo, a duração e a pausa — vês o resultado antes de criar.</DialogDescription>
          </DialogHeader>
          {create && (
            <SlotComposer
              key={create.key}
              departments={departments}
              slots={slots}
              initial={{
                ...defaultValues(defaultDept),
                from: create.day,
                to: create.day,
                windowStart: minToTime(create.start),
                windowEnd: minToTime(create.end),
                weekdays: [weekdayOf(create.day)],
              }}
              onDone={() => setCreate(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
