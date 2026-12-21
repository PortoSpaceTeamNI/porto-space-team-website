"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Copy, Eye, Video } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { formatLongDay } from "@/lib/applications-shared";
import { lisbonDayKey, lisbonToday } from "@/lib/interviews/lisbon-time";
import { EmptyState } from "../../_components/page-header";
import { range, slotState, type Dept, type SlotRow } from "./shared";

/** Entrevistas marcadas, por dia: próximas (e, opcionalmente, realizadas nos últimos 30 dias). */
export function Agenda({ rows, departments, onOpen }: { rows: SlotRow[]; departments: Dept[]; onOpen: (s: SlotRow) => void }) {
  const [showDone, setShowDone] = useState(false);
  const now = Date.now();
  const today = lisbonToday(now);
  const deptOf = (id: string) => departments.find((d) => d.id === id);

  const { upcoming, done } = useMemo(() => {
    const up: SlotRow[] = [];
    const dn: SlotRow[] = [];
    for (const r of rows) (new Date(r.endsAt).getTime() > now ? up : dn).push(r);
    return { upcoming: up, done: dn.reverse() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const list = showDone ? done : upcoming;
  const groups = useMemo(() => {
    const m = new Map<string, SlotRow[]>();
    for (const r of list) m.set(lisbonDayKey(r.startsAt), [...(m.get(lisbonDayKey(r.startsAt)) ?? []), r]);
    return [...m.entries()];
  }, [list]);

  const todayCount = upcoming.filter((r) => lisbonDayKey(r.startsAt) === today).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {upcoming.length} {upcoming.length === 1 ? "entrevista marcada" : "entrevistas marcadas"}
          {todayCount > 0 && <span className="font-medium text-foreground"> · {todayCount} hoje</span>}
        </p>
        <Label className="gap-2 font-normal text-muted-foreground">
          <Checkbox checked={showDone} onCheckedChange={(v) => setShowDone(!!v)} /> Ver realizadas (30 dias)
        </Label>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title={showDone ? "Sem entrevistas realizadas" : "Sem entrevistas marcadas"}
          description={showDone ? "Nos últimos 30 dias não houve entrevistas." : "Quando um candidato marcar um horário, aparece aqui."}
        />
      ) : (
        <div className="space-y-4">
          {groups.map(([key, items]) => (
            <section key={key} aria-label={formatLongDay(items[0].startsAt, "pt")}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold capitalize">
                {formatLongDay(items[0].startsAt, "pt")}
                {key === today && <Badge>Hoje</Badge>}
              </h3>
              <ul className="divide-y rounded-xl border bg-card">
                {items.map((r) => {
                  const b = r.booking!;
                  const state = slotState(r, now);
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
                      <span className="w-28 shrink-0 font-mono text-sm tabular-nums">{range(r)}</span>
                      <div className="min-w-0 flex-1 basis-40">
                        <Link href={`/admin/applications/${b.applicationId}`} className="block truncate text-sm font-medium hover:underline">
                          {b.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {deptOf(r.departmentId)?.name ?? "—"} · {b.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {state === "done" && <Badge variant="secondary">Realizada</Badge>}
                        {r.meetUrl && state !== "done" && (
                          <>
                            <Button asChild size="icon-xs" variant="ghost" aria-label="Abrir sala" title="Abrir sala">
                              <a href={r.meetUrl} target="_blank" rel="noreferrer">
                                <Video />
                              </a>
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label="Copiar ligação"
                              title="Copiar ligação"
                              onClick={() => navigator.clipboard?.writeText(r.meetUrl!).then(() => toast.success("Ligação copiada"))}
                            >
                              <Copy />
                            </Button>
                          </>
                        )}
                        <Button size="xs" variant="outline" onClick={() => onOpen(r)}>
                          <Eye /> Gerir
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
