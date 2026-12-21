/**
 * Partilhado entre cliente e servidor (sem `server-only`): constantes, schemas
 * zod, tipos de vista e formatação de datas em hora de Lisboa.
 * As mensagens dos schemas são CÓDIGOS (traduzidos no cliente: apply.validation.*).
 */
import { z } from "zod";
import type { ChoiceStatus } from "@/db/schema";

export const MAX_CHOICES = 3;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/**
 * O Vercel limita o corpo de um pedido a 4,5 MB. Com CV + carta no mesmo pedido
 * limitamos a soma dos dois ficheiros para o pedido nunca ser rejeitado antes de chegar à action.
 */
export const MAX_TOTAL_BYTES = 4_200_000;
export const DOC_EXTENSIONS = ["pdf", "doc", "docx"] as const;
export const YEARS = ["1", "2", "3", "4", "5", "msc", "phd", "other"] as const;
/** Só se pode remarcar/cancelar com pelo menos esta antecedência (ver lib/interviews/rules.ts). */
export { CHANGE_CUTOFF_MS, MIN_BOOK_LEAD_MS } from "@/lib/interviews/rules";
export { TIMEZONE } from "@/lib/interviews/lisbon-time";
import { TIMEZONE } from "@/lib/interviews/lisbon-time";

const urlish = z
  .string()
  .trim()
  .max(300, "tooLong")
  .refine((v) => {
    if (!v) return true;
    try {
      const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      return u.hostname.includes(".");
    } catch {
      return false;
    }
  }, "url");

export const personalSchema = z.object({
  name: z.string().trim().min(2, "required").max(120, "tooLong"),
  email: z.string().trim().toLowerCase().pipe(z.email("email")).refine((v) => v.length <= 200, "tooLong"),
  course: z.string().trim().min(2, "required").max(120, "tooLong"),
  yearOfStudy: z.enum(YEARS, "required"),
  linkedin: urlish.optional().default(""),
  github: urlish.optional().default(""),
  experience: z.string().trim().max(2000, "tooLong").optional().default(""),
});

export const choicesSchema = z
  .array(z.string().min(1))
  .min(1, "chooseOne")
  .max(MAX_CHOICES, "tooMany")
  .refine((a) => new Set(a).size === a.length, "duplicates");

export const submitSchema = personalSchema.extend({
  choices: choicesSchema,
  locale: z.enum(["pt", "en"]),
  consent: z.literal(true, "consent"),
});

export type PersonalValues = z.input<typeof personalSchema>;

/** Converte as issues do zod num mapa campo → código. */
export function issuesToMap(issues: z.core.$ZodIssue[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Tipos de vista (serializáveis, vão para o cliente)                   */
/* ------------------------------------------------------------------ */

export type SlotDTO = { id: string; startsAt: string; endsAt: string };
export type BookingDTO = {
  slotId: string;
  startsAt: string;
  endsAt: string;
  meetUrl: string | null;
  /** Ainda faltam ≥ 24h: pode remarcar/cancelar */
  canChange: boolean;
  /** A entrevista já terminou */
  ended: boolean;
};
export type ChoiceView = {
  departmentId: string;
  slug: string;
  code: string;
  name: string;
  preference: number;
  status: ChoiceStatus;
  slots: SlotDTO[];
  booking: BookingDTO | null;
};
export type ApplicationView = {
  ref: string;
  email: string;
  name: string;
  createdAt: string;
  archived: boolean;
  choices: ChoiceView[];
};

export type DepartmentOption = { id: string; slug: string; code: string; name: string; description: string };

/** Códigos de erro devolvidos pelas actions (traduzidos em apply.errors.*). */
export type ActionError =
  | "validation"
  | "rateLimited"
  | "duplicate"
  | "closed"
  | "badDepartments"
  | "badFile"
  | "fileTooLarge"
  | "totalTooLarge"
  | "uploadFailed"
  | "notFound"
  | "notInterview"
  | "slotTaken"
  | "tooLate"
  | "alreadyBooked"
  | "archived"
  | "overlap"
  | "unknown";

/* ------------------------------------------------------------------ */
/* Datas em hora de Lisboa                                              */
/* ------------------------------------------------------------------ */

const loc = (l: string) => (l === "en" ? "en-GB" : "pt-PT");

export function dayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date(iso));
}
export function formatTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(loc(locale), { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
export function formatDayParts(iso: string, locale: string) {
  const d = new Date(iso);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc(locale), { timeZone: TIMEZONE, ...o }).format(d);
  return { weekday: f({ weekday: "short" }), day: f({ day: "numeric" }), month: f({ month: "short" }) };
}
export function formatLongDay(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(loc(locale), { timeZone: TIMEZONE, weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
}
export function formatWhen(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(loc(locale), {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}
