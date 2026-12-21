"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRightLeft, CalendarClock, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ChoiceStatus } from "@/db/schema";
import { cn } from "@/lib/utils";
import { setChoiceStatus } from "../../../_actions/applications";
import { CHOICE_STATUSES, STATUS_LABEL, STATUS_STYLE, YEAR_LABEL, dateTimeFmt } from "../../../_lib/labels";
import { useAction } from "../../../_components/use-action";

type Choice = { departmentId: string; code: string; name: string; preference: number; status: ChoiceStatus; interviewAt: string | null };
export type BoardApp = { id: string; name: string; course: string; yearOfStudy: string; cycleId: string | null; createdAt: string; choices: Choice[] };

/** Fase do cartão: a mais avançada entre as escolhas ativas (rejeitada só se todas o forem). */
const ORDER: ChoiceStatus[] = ["accepted", "interview", "reviewing", "new", "rejected"];
const stageOf = (a: BoardApp): ChoiceStatus => ORDER.find((s) => a.choices.some((c) => c.status === s)) ?? "new";

const COLUMN_HINT: Record<ChoiceStatus, string> = {
  new: "Por triar",
  reviewing: "A avaliar",
  interview: "Entrevistas",
  accepted: "Entram na equipa",
  rejected: "Não avançam",
};

/** Escolha sugerida para a mudança: a de maior preferência que ainda faz sentido mover. */
function suggest(a: BoardApp, target: ChoiceStatus): string {
  const pool = a.choices.filter((c) => c.status !== target);
  const pick =
    target === "accepted" || target === "rejected"
      ? (pool.find((c) => c.status === "interview") ?? pool.find((c) => c.status !== "rejected" && c.status !== "accepted"))
      : pool.find((c) => c.status !== "accepted" && c.status !== "rejected");
  return (pick ?? pool[0] ?? a.choices[0]).departmentId;
}

export function Board({
  apps,
  departments,
  cycles,
  freeSlots,
  canWrite,
}: {
  apps: BoardApp[];
  departments: { id: string; label: string }[];
  cycles: { id: string; name: string; active: boolean }[];
  freeSlots: Record<string, number>;
  canWrite: boolean;
}) {
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [cycle, setCycle] = useState(cycles.find((c) => c.active)?.id ?? "");
  const [move, setMove] = useState<{ app: BoardApp; target: ChoiceStatus } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<ChoiceStatus | null>(null);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return apps.filter(
      (a) =>
        (!t || a.name.toLowerCase().includes(t) || a.course.toLowerCase().includes(t)) &&
        (!cycle || a.cycleId === cycle) &&
        (!dept || a.choices.some((c) => c.departmentId === dept)),
    );
  }, [apps, q, dept, cycle]);

  const columns = CHOICE_STATUSES.map((s) => ({ status: s, items: shown.filter((a) => stageOf(a) === s) }));

  function drop(target: ChoiceStatus) {
    const a = apps.find((x) => x.id === dragging);
    setDragging(null);
    setOver(null);
    if (!a || !canWrite) return;
    if (stageOf(a) === target) return void toast.info("Esse cartão já está nesta fase.");
    setMove({ app: a, target });
  }

  const sel = "h-9 max-w-full min-w-0 rounded-md border bg-background px-2.5 text-sm";
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar nome ou curso" aria-label="Pesquisar" className="h-9 w-full sm:w-64" />
        <select aria-label="Departamento" className={sel} value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">Todos os departamentos</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
        <select aria-label="Ciclo" className={sel} value={cycle} onChange={(e) => setCycle(e.target.value)}>
          <option value="">Todos os ciclos</option>
          {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? " (ativo)" : ""}</option>)}
        </select>
        <span className="ml-auto text-sm text-muted-foreground">{shown.length} candidatura{shown.length === 1 ? "" : "s"}</span>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
        <div className="grid min-w-[72rem] grid-cols-5 gap-3">
          {columns.map(({ status, items }) => (
            <section
              key={status}
              aria-label={STATUS_LABEL[status]}
              onDragOver={(e) => {
                if (!canWrite) return;
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={() => setOver((o) => (o === status ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                drop(status);
              }}
              className={cn("flex min-h-[24rem] flex-col rounded-2xl border bg-muted/30 p-2 transition-colors", over === status && "border-primary bg-primary/5")}
            >
              <header className="flex items-center justify-between gap-2 px-2 pb-2 pt-1">
                <div>
                  <h2 className="text-sm font-semibold">{STATUS_LABEL[status]}</h2>
                  <p className="text-xs text-muted-foreground">{COLUMN_HINT[status]}</p>
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium tabular-nums", STATUS_STYLE[status])}>{items.length}</span>
              </header>
              <ul className="flex flex-1 flex-col gap-2">
                {items.map((a) => (
                  <li
                    key={a.id}
                    draggable={canWrite}
                    onDragStart={() => setDragging(a.id)}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    className={cn("rounded-xl border bg-card p-3 shadow-sm", canWrite && "cursor-grab active:cursor-grabbing", dragging === a.id && "opacity-50")}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/admin/applications/${a.id}`} className="min-w-0 text-sm font-medium leading-snug hover:text-primary">
                        {a.name}
                      </Link>
                      {canWrite && (
                        <Button type="button" variant="ghost" size="icon-xs" aria-label={`Mover ${a.name}`} title="Mover para outra fase" onClick={() => setMove({ app: a, target: nextStage(stageOf(a)) })}>
                          <ArrowRightLeft />
                        </Button>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{a.course} · {YEAR_LABEL[a.yearOfStudy] ?? a.yearOfStudy}</p>
                    <ul className="mt-2 space-y-1">
                      {a.choices.map((c) => (
                        <li key={c.departmentId} className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-mono text-[10px] text-muted-foreground">{c.preference}.º</span>
                          <span className="font-medium" title={c.name}>{c.code}</span>
                          <span className={cn("rounded-full px-1.5 py-0.5 text-[10px]", STATUS_STYLE[c.status])}>{STATUS_LABEL[c.status]}</span>
                          {c.interviewAt && (
                            <span className="inline-flex items-center gap-1 text-muted-foreground"><CalendarClock className="size-3" />{dateTimeFmt(c.interviewAt)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
                {items.length === 0 && <li className="grid flex-1 place-items-center px-2 py-8 text-center text-xs text-muted-foreground">Sem candidaturas</li>}
              </ul>
            </section>
          ))}
        </div>
      </div>

      {move && <MoveDialog key={`${move.app.id}-${move.target}`} app={move.app} initialTarget={move.target} freeSlots={freeSlots} onClose={() => setMove(null)} />}
    </>
  );
}

const nextStage = (s: ChoiceStatus): ChoiceStatus => CHOICE_STATUSES[Math.min(CHOICE_STATUSES.indexOf(s) + 1, CHOICE_STATUSES.length - 1)];

/** Pergunta qual o departamento (se houver vários) e a fase, mostra a disponibilidade, e só depois envia. */
function MoveDialog({ app, initialTarget, freeSlots, onClose }: { app: BoardApp; initialTarget: ChoiceStatus; freeSlots: Record<string, number>; onClose: () => void }) {
  const [target, setTarget] = useState(initialTarget);
  const [deptId, setDeptId] = useState(() => suggest(app, initialTarget));
  const [notify, setNotify] = useState(target !== "new");
  const { run, pending } = useAction();
  const multi = app.choices.length > 1;
  const choice = app.choices.find((c) => c.departmentId === deptId)!;
  const free = freeSlots[deptId] ?? 0;
  const noSlots = target === "interview" && free === 0;
  const canNotify = target !== "new";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Mover {app.name}</DialogTitle>
          <DialogDescription>
            {multi ? "Este candidato escolheu vários departamentos. Escolhe a qual se aplica a mudança antes de enviar." : "Confirma a mudança de fase."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mv-target">Nova fase</Label>
            <select
              id="mv-target"
              className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
              value={target}
              onChange={(e) => {
                const t = e.target.value as ChoiceStatus;
                setTarget(t);
                setDeptId(suggest(app, t));
                setNotify(t !== "new");
              }}
            >
              {CHOICE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Departamento</legend>
            {app.choices.map((c) => {
              const n = freeSlots[c.departmentId] ?? 0;
              const on = deptId === c.departmentId;
              return (
                <label key={c.departmentId} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors", on ? "border-primary bg-primary/5" : "hover:bg-muted/50")}>
                  <input type="radio" name="mv-dept" className="mt-1 accent-[var(--primary)]" checked={on} onChange={() => setDeptId(c.departmentId)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {c.preference}.ª opção · {c.name}
                      <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-normal", STATUS_STYLE[c.status])}>{STATUS_LABEL[c.status]}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {c.interviewAt ? `Entrevista marcada: ${dateTimeFmt(c.interviewAt)}. ` : ""}
                      {n > 0 ? `${n} horário${n === 1 ? "" : "s"} livre${n === 1 ? "" : "s"} para entrevista` : "Sem horários livres para entrevista"}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          {noSlots && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>
                {choice.name} não tem horários livres. O candidato recebe o convite mas não vai conseguir marcar até acrescentares disponibilidade em{" "}
                <Link href="/admin/interviews" className="underline">Entrevistas</Link>.
              </span>
            </p>
          )}

          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={notify && canNotify} disabled={!canNotify} onCheckedChange={(v) => setNotify(!!v)} className="mt-0.5" />
            <span>
              Enviar email ao candidato
              {target === "interview" && <span className="block text-xs text-muted-foreground">O email convida a escolher um dos horários livres de {choice.name}.</span>}
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={pending}>Cancelar</Button>
          <Button
            disabled={pending}
            onClick={() =>
              run(
                () => setChoiceStatus({ applicationId: app.id, departmentId: deptId, status: target, notify: notify && canNotify }),
                `${app.name} · ${choice.code} → ${STATUS_LABEL[target]}`,
                onClose,
              )
            }
          >
            {notify && canNotify ? "Mover e enviar email" : "Mover"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
