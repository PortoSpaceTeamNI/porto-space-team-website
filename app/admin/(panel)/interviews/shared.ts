import { formatTime } from "@/lib/applications-shared";

export type Dept = { id: string; name: string; code: string };

export type SlotRow = {
  id: string;
  departmentId: string;
  startsAt: string;
  endsAt: string;
  meetUrl: string | null;
  booking: { applicationId: string; name: string; email: string } | null;
};

export const WEEKDAYS = [
  { n: 1, l: "Seg", long: "Segunda" },
  { n: 2, l: "Ter", long: "Terça" },
  { n: 3, l: "Qua", long: "Quarta" },
  { n: 4, l: "Qui", long: "Quinta" },
  { n: 5, l: "Sex", long: "Sexta" },
  { n: 6, l: "Sáb", long: "Sábado" },
  { n: 0, l: "Dom", long: "Domingo" },
] as const;

export const range = (s: Pick<SlotRow, "startsAt" | "endsAt">) => `${formatTime(s.startsAt, "pt")}–${formatTime(s.endsAt, "pt")}`;

export type SlotState = "free" | "booked" | "done" | "past";
/** free = livre e futuro; booked = reservado e futuro; done = reservado e já passou; past = livre e já passou */
export function slotState(s: SlotRow, now: number): SlotState {
  const ended = new Date(s.endsAt).getTime() <= now;
  if (s.booking) return ended ? "done" : "booked";
  return ended ? "past" : "free";
}

export const STATE_STYLE: Record<SlotState, string> = {
  free: "border-emerald-500/50 bg-emerald-500/10 text-emerald-900 hover:bg-emerald-500/20 dark:text-emerald-100",
  booked: "border-violet-500/50 bg-violet-500/15 text-violet-900 hover:bg-violet-500/25 dark:text-violet-100",
  done: "border-border bg-muted text-muted-foreground hover:bg-muted/70",
  past: "border-dashed border-border bg-transparent text-muted-foreground/70 hover:bg-muted/50",
};
export const STATE_LABEL: Record<SlotState, string> = { free: "Livre", booked: "Reservado", done: "Realizada", past: "Passado" };
