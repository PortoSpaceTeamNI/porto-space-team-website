import type { Person } from "./people";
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
export const DIRECTION_LABEL: Record<(typeof DIRECTIONS)[number], string> = { out: "PST → Empresa", in: "Empresa → PST" };

export const PRIORITIES = ["low", "medium", "high", "critical"] as const;
export const PRIORITY_LABEL: Record<(typeof PRIORITIES)[number], string> = { low: "Baixa", medium: "Média", high: "Alta", critical: "Crítica" };
export const PRIORITY_STYLE: Record<(typeof PRIORITIES)[number], string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  high: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  critical: "bg-rose-600 text-white",
};
export const NEED_STATUSES = ["open", "in_progress", "covered"] as const;
export const NEED_STATUS_LABEL: Record<(typeof NEED_STATUSES)[number], string> = { open: "Em aberto", in_progress: "Em curso", covered: "Coberta" };
export const NEED_STATUS_STYLE: Record<(typeof NEED_STATUSES)[number], string> = {
  open: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  in_progress: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  covered: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

/* Fases de cada patrocínio (por projeto). A fase da empresa no pipeline deriva da mais avançada. */
export const PHASES = ["prospeccao", "contactado", "conversa", "proposta", "negociacao", "parceiro", "pausa", "perdido"] as const;
export const PHASE_LABEL: Record<(typeof PHASES)[number], string> = {
  prospeccao: "Prospeção",
  contactado: "Contactado",
  conversa: "Em conversa",
  proposta: "Proposta",
  negociacao: "Negociação",
  parceiro: "Parceiro",
  pausa: "Em pausa",
  perdido: "Perdido",
};
export const PHASE_STYLE: Record<(typeof PHASES)[number], string> = {
  prospeccao: "bg-muted text-muted-foreground",
  contactado: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  conversa: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  proposta: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  negociacao: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  parceiro: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  pausa: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  perdido: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
};
export const SUPPORT_LABEL: Record<string, string> = {
  material: "Material",
  servico: "Serviço",
  financeiro: "Financeiro",
  mentoria: "Mentoria",
  software: "Software",
  logistica: "Logística",
  institucional: "Institucional",
  produto: "Produto",
};
export const TASK_STATUS_LABEL: Record<string, string> = { todo: "Por fazer", doing: "Em curso", done: "Concluída" };
export const TIER_LABEL: Record<string, string> = { diamante: "Diamante", ouro: "Ouro", prata: "Prata", bronze: "Bronze", white: "White", software: "Software", institucional: "Institucional" };

export type PartnerConfig = {
  season: string | null;
  email: string | null;
  about: string | null;
  projects: { id: string; nome: string }[];
  departments: string[];
  tiers: { id: string; nome: string; beneficios: string[] }[];
  /** Responsáveis possíveis, já ordenados (página Equipa). */
  people: Person[];
};

export type ContactRow = { id: string; companyId: string; name: string; role: string | null; email: string | null; phone: string | null; linkedin: string | null; notes: string | null };
export type SponsorshipRow = {
  id: string;
  companyId: string;
  project: string;
  phase: string;
  tier: string | null;
  departments: string[];
  supportKinds: string[];
  offering: string | null;
  askedCents: number | null;
  cashCents: number | null;
  inKindCents: number | null;
  ownerName: string | null;
  nextStep: string | null;
  nextStepAt: string | null;
  notes: string | null;
  declinedReason: string | null;
  toConfirm: boolean;
};
export type CounterpartRow = { id: string; companyId: string; description: string; category: string | null; project: string | null; dueAt: string | null; ownerName: string | null; note: string | null; deliveryNote: string | null; doneAt: string | null };
export type TemplateRow = { id: string; name: string; locale: string; category: string | null; subject: string; body: string };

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
  ownerName: string | null;
  nextStep: string | null;
  nextStepAt: string | null;
  valueCents: number | null;
  season: string | null;
  notes: string | null;
  archivedAt: string | null;
  tags: string[];
  origin: string | null;
  city: string | null;
  about: string | null;
  lastContactAt: string | null;
  /** Apoios da empresa por projeto (a fase da empresa deriva deles). */
  supports?: { project: string; phase: string; ownerName: string | null }[];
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
  authorName: string | null;
  kind: string;
};
export type TaskRow = {
  id: string;
  companyId: string | null;
  title: string;
  dueAt: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  status: string;
  priority: string;
  notes: string | null;
  number: number | null;
  createdByName: string | null;
  createdAt: string;
  doneAt: string | null;
};
export type NeedRow = {
  id: string;
  title: string;
  description: string | null;
  area: string | null;
  priority: string;
  status: string;
  companyId: string | null;
  project: string | null;
  supportKind: string | null;
  quantity: string | null;
  estimatedCents: number | null;
  dueAt: string | null;
  requestedBy: string | null;
  notes: string | null;
  number: number | null;
  createdByName: string | null;
  createdAt: string;
};

export const stageLabel = (s: string) => STAGE_LABEL[s as Stage] ?? s;
export const eur = (cents: number | null | undefined) =>
  cents == null ? "—" : new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
export const dayOf = (iso: string | null | undefined) => (iso ? lisbonDayKey(iso) : "");
export const isOverdue = (iso: string | null | undefined, today: string) => !!iso && lisbonDayKey(iso) < today;
