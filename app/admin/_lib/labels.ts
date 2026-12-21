import type { ChoiceStatus } from "@/db/schema";

export const CHOICE_STATUSES: ChoiceStatus[] = ["new", "reviewing", "interview", "accepted", "rejected"];

export const STATUS_LABEL: Record<ChoiceStatus, string> = {
  new: "Nova",
  reviewing: "Em análise",
  interview: "Entrevista",
  accepted: "Aceite",
  rejected: "Rejeitada",
};

/** Classes de cor para badges de estado (funcionam em claro e escuro). */
export const STATUS_STYLE: Record<ChoiceStatus, string> = {
  new: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  reviewing: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  interview: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  accepted: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
};

export const CONTACT_STATUS_LABEL = { new: "Novo", read: "Lido", replied: "Respondido" } as const;
export const CONTACT_STATUS_STYLE = {
  new: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  read: "bg-muted text-muted-foreground",
  replied: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
} as const;

export const SUBJECT_LABEL = {
  sponsorship: "Patrocínio",
  partnership: "Parceria",
  media: "Media",
  other: "Outro",
} as const;

export const YEAR_LABEL: Record<string, string> = {
  "1": "1.º ano",
  "2": "2.º ano",
  "3": "3.º ano",
  "4": "4.º ano",
  "5": "5.º ano",
  msc: "Mestrado",
  phd: "Doutoramento",
  other: "Outro",
};

export const dateTimeFmt = (d: Date | string | null | undefined) =>
  d
    ? new Intl.DateTimeFormat("pt-PT", {
        timeZone: "Europe/Lisbon",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(d))
    : "—";

export const dateFmt = (d: Date | string | null | undefined) =>
  d
    ? new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "short", year: "numeric" }).format(
        new Date(d),
      )
    : "—";
