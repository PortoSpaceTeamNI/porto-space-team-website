import { lisbonDayKey } from "@/lib/interviews/lisbon-time";

export const STAGES = ["prospect", "contacted", "negotiating", "confirmed", "declined", "inactive"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  prospect: "Prospeção",
  contacted: "Contactado",
  negotiating: "Em negociação",
  confirmed: "Confirmado",
  declined: "Recusado",
  inactive: "Inativo",
};
export const STAGE_STYLE: Record<Stage, string> = {
  prospect: "bg-muted text-muted-foreground",
  contacted: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  negotiating: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  confirmed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  declined: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  inactive: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
};
export const STAGE_DOT: Record<Stage, string> = {
  prospect: "bg-zinc-400",
  contacted: "bg-sky-500",
  negotiating: "bg-amber-500",
  confirmed: "bg-emerald-500",
  declined: "bg-rose-500",
  inactive: "bg-zinc-500",
};

export const KINDS = ["company", "institute", "association"] as const;
export const KIND_LABEL: Record<(typeof KINDS)[number], string> = { company: "Empresa", institute: "Instituto", association: "Associação" };

export const CHANNELS = ["email", "phone", "whatsapp", "meeting", "other"] as const;
export const CHANNEL_LABEL: Record<(typeof CHANNELS)[number], string> = {
  email: "Email",
  phone: "Telefone",
  whatsapp: "WhatsApp",
  meeting: "Reunião",
  other: "Outro",
};
export const DIRECTIONS = ["out", "in"] as const;
export const DIRECTION_LABEL: Record<(typeof DIRECTIONS)[number], string> = { out: "Nós → empresa", in: "Empresa → nós" };

export const PRIORITIES = ["low", "medium", "high"] as const;
export const PRIORITY_LABEL: Record<(typeof PRIORITIES)[number], string> = { low: "Baixa", medium: "Média", high: "Alta" };
export const PRIORITY_STYLE: Record<(typeof PRIORITIES)[number], string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  high: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
};
export const NEED_STATUSES = ["open", "in_progress", "covered"] as const;
export const NEED_STATUS_LABEL: Record<(typeof NEED_STATUSES)[number], string> = { open: "Em aberto", in_progress: "Em curso", covered: "Coberta" };
export const NEED_STATUS_STYLE: Record<(typeof NEED_STATUSES)[number], string> = {
  open: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  in_progress: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  covered: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

export type UserOpt = { id: string; name: string; email: string };
export type CompanyOpt = { id: string; name: string };

export type CompanyRow = {
  id: string;
  name: string;
  kind: string;
  sector: string | null;
  website: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  stage: string;
  ownerId: string | null;
  nextStep: string | null;
  nextStepAt: string | null;
  valueCents: number | null;
  season: string | null;
  notes: string | null;
  archivedAt: string | null;
  lastCommAt?: string | null;
  openTasks?: number;
};
export type CommRow = {
  id: string;
  companyId: string;
  channel: string;
  direction: string;
  summary: string;
  onBehalfOf: string | null;
  occurredAt: string;
  authorId: string | null;
};
export type TaskRow = { id: string; companyId: string | null; title: string; dueAt: string | null; assigneeId: string | null; doneAt: string | null };
export type NeedRow = {
  id: string;
  title: string;
  description: string | null;
  area: string | null;
  priority: string;
  status: string;
  companyId: string | null;
};

export const stageLabel = (s: string) => STAGE_LABEL[s as Stage] ?? s;
export const eur = (cents: number | null | undefined) =>
  cents == null ? "—" : new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
export const dayOf = (iso: string | null | undefined) => (iso ? lisbonDayKey(iso) : "");
export const isOverdue = (iso: string | null | undefined, today: string) => !!iso && lisbonDayKey(iso) < today;
