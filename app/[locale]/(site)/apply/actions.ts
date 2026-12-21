"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { DOC_TYPES, MAX_DOC_SIZE, uploadPrivate } from "@/lib/storage";
import { notifyAddress } from "@/lib/env";
import { sendEmail } from "@/lib/email/send";
import {
  applicationInternalEmail,
  applicationReceivedEmail,
  interviewBookedEmail,
  interviewBookedInternalEmail,
  interviewCancelledEmail,
  interviewCancelledInternalEmail,
} from "@/lib/email/messages";
import {
  bookInterviewSlot,
  cancelInterviewSlot,
  findApplication,
  generateRef,
  getActiveCycle,
  getApplicationView,
} from "@/lib/applications";
import {
  DOC_EXTENSIONS,
  MAX_TOTAL_BYTES,
  formatWhen,
  issuesToMap,
  submitSchema,
  type ActionError,
  type ApplicationView,
} from "@/lib/applications-shared";

type Locale = "pt" | "en";
const toLocale = (v: unknown): Locale => (v === "en" ? "en" : "pt");

export type SubmitResult =
  | { ok: true; view: ApplicationView | null; ref: string }
  | { ok: false; code: ActionError; fields?: Record<string, string>; retryAfterSec?: number };

export type ViewResult =
  | { ok: true; view: ApplicationView }
  | { ok: false; code: ActionError; retryAfterSec?: number };

const HOUR = 3600_000;
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

async function ip() {
  return clientIp(await headers());
}

/* ------------------------------------------------------------------ */
/* Ficheiros                                                           */
/* ------------------------------------------------------------------ */

function extOf(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

/** Confirma o conteúdo real (assinatura), não só o nome/MIME declarados. */
async function looksLikeDoc(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...b: number[]) => b.every((x, i) => head[i] === x);
  const ext = extOf(file.name);
  if (ext === "pdf") return starts(0x25, 0x50, 0x44, 0x46); // %PDF
  if (ext === "docx") return starts(0x50, 0x4b); // PK (zip)
  if (ext === "doc") return starts(0xd0, 0xcf, 0x11, 0xe0); // OLE2
  return false;
}

async function checkFile(file: unknown): Promise<ActionError | null> {
  if (!(file instanceof File) || file.size === 0) return "badFile";
  if (file.size > MAX_DOC_SIZE) return "fileTooLarge";
  if (!(DOC_EXTENSIONS as readonly string[]).includes(extOf(file.name))) return "badFile";
  if (file.type && file.type !== "application/octet-stream" && !DOC_TYPES.includes(file.type)) return "badFile";
  if (!(await looksLikeDoc(file))) return "badFile";
  return null;
}

/* ------------------------------------------------------------------ */
/* Submeter candidatura                                                */
/* ------------------------------------------------------------------ */

export async function submitApplication(formData: FormData): Promise<SubmitResult> {
  // honeypot: bots preenchem; fingimos sucesso
  if (String(formData.get("website") ?? "").trim()) {
    return { ok: true, ref: generateRef(), view: null };
  }

  const rl = await rateLimit(`apply:${await ip()}`, 3, HOUR);
  if (!rl.ok) return { ok: false, code: "rateLimited", retryAfterSec: rl.retryAfterSec };

  const raw = {
    name: formData.get("name"),
    email: formData.get("email"),
    course: formData.get("course"),
    yearOfStudy: formData.get("yearOfStudy"),
    linkedin: formData.get("linkedin") ?? "",
    github: formData.get("github") ?? "",
    experience: formData.get("experience") ?? "",
    choices: formData.getAll("choices").map(String),
    locale: formData.get("locale"),
    consent: formData.get("consent") === "on" || formData.get("consent") === "true",
  };
  const parsed = submitSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: "validation", fields: issuesToMap(parsed.error.issues) };
  const data = parsed.data;
  const locale = data.locale;

  // ficheiros
  const cv = formData.get("cv");
  const letter = formData.get("letter");
  const fileErr = (await checkFile(cv)) ?? (await checkFile(letter));
  if (fileErr) return { ok: false, code: fileErr };
  const cvFile = cv as File;
  const letterFile = letter as File;
  if (cvFile.size + letterFile.size > MAX_TOTAL_BYTES) return { ok: false, code: "totalTooLarge" };

  // departamentos: têm de existir, estar abertos e visíveis
  const validIds = data.choices.filter(isUuid);
  if (validIds.length !== data.choices.length) return { ok: false, code: "badDepartments" };
  const depts = await db
    .select()
    .from(schema.department)
    .where(
      and(
        inArray(schema.department.id, validIds),
        eq(schema.department.open, true),
        eq(schema.department.visible, true),
      ),
    );
  if (depts.length !== data.choices.length) return { ok: false, code: "badDepartments" };

  // ciclo ativo
  const cycle = await getActiveCycle();
  const now = new Date();
  if (cycle && ((cycle.opensAt && cycle.opensAt > now) || (cycle.closesAt && cycle.closesAt < now))) {
    return { ok: false, code: "closed" };
  }

  // duplicados no ciclo ativo (não arquivados)
  const [dup] = await db
    .select({ id: schema.application.id })
    .from(schema.application)
    .where(
      and(
        sql`lower(${schema.application.email}) = ${data.email}`,
        isNull(schema.application.archivedAt),
        cycle ? eq(schema.application.cycleId, cycle.id) : isNull(schema.application.cycleId),
      ),
    )
    .limit(1);
  if (dup) return { ok: false, code: "duplicate" };

  // uploads (privados; guardamos o pathname)
  const ref = generateRef();
  let cvPath: string;
  let letterPath: string;
  try {
    [cvPath, letterPath] = await Promise.all([
      uploadPrivate(cvFile, `applications/${ref}/cv`),
      uploadPrivate(letterFile, `applications/${ref}/letter`),
    ]);
  } catch (e) {
    console.error("[apply] upload falhou:", e);
    return { ok: false, code: "uploadFailed" };
  }

  const applicationId = crypto.randomUUID();
  try {
    await db.batch([
      db.insert(schema.application).values({
        id: applicationId,
        ref,
        cycleId: cycle?.id ?? null,
        name: data.name,
        email: data.email,
        course: data.course,
        yearOfStudy: data.yearOfStudy,
        linkedin: data.linkedin || null,
        github: data.github || null,
        experience: data.experience || null,
        cvPath,
        letterPath,
        locale,
      }),
      db.insert(schema.applicationChoice).values(
        data.choices.map((departmentId, i) => ({ applicationId, departmentId, preference: i + 1 })),
      ),
    ]);
  } catch (e) {
    console.error("[apply] insert falhou:", e);
    return { ok: false, code: "unknown" };
  }

  // Emails: exatamente um por destinatário, idempotentes. Falhas nunca falham a submissão.
  const byId = new Map(depts.map((d) => [d.id, d]));
  const ordered = data.choices.map((id) => byId.get(id)!);
  after(async () => {
    const received = applicationReceivedEmail({
      locale,
      name: data.name,
      ref,
      departments: ordered.map((d) => d.name[locale] ?? d.name.pt),
    });
    const internal = applicationInternalEmail({
      name: data.name,
      email: data.email,
      ref,
      course: data.course,
      year: data.yearOfStudy,
      departments: ordered.map((d) => d.name.pt),
      id: applicationId,
    });
    await Promise.all([
      sendEmail({
        to: data.email,
        template: "application-received",
        ...received,
        dedupeKey: `application-received:${ref}`,
        applicationId,
      }),
      sendEmail({
        to: notifyAddress(),
        template: "application-internal",
        ...internal,
        dedupeKey: `application-internal:${ref}`,
        applicationId,
        replyTo: data.email,
      }),
    ]);
  });

  const view = await getApplicationView(ref, data.email, locale).catch(() => null);
  return { ok: true, ref, view };
}

/* ------------------------------------------------------------------ */
/* Consultar estado                                                    */
/* ------------------------------------------------------------------ */

const refOk = (v: unknown): v is string => typeof v === "string" && /^APP-[A-Z0-9]+-[A-F0-9]{8}$/i.test(v.trim());
const emailOk = (v: unknown): v is string => typeof v === "string" && v.length <= 200 && /^\S+@\S+\.\S+$/.test(v.trim());

export async function lookupApplication(input: { ref: string; email: string; locale: string }): Promise<ViewResult> {
  const id = await ip();
  const rl = await rateLimit(`apply-lookup:${id}`, 10, 10 * 60_000);
  if (!rl.ok) return { ok: false, code: "rateLimited", retryAfterSec: rl.retryAfterSec };
  if (!refOk(input.ref) || !emailOk(input.email)) return { ok: false, code: "notFound" };
  const rl2 = await rateLimit(`apply-lookup-ref:${input.ref.trim().toUpperCase()}`, 10, HOUR);
  if (!rl2.ok) return { ok: false, code: "rateLimited", retryAfterSec: rl2.retryAfterSec };

  const view = await getApplicationView(input.ref, input.email, toLocale(input.locale));
  return view ? { ok: true, view } : { ok: false, code: "notFound" };
}

/* ------------------------------------------------------------------ */
/* Entrevistas                                                         */
/* ------------------------------------------------------------------ */

type AuthResult =
  | { error: Extract<ViewResult, { ok: false }>; app?: undefined }
  | { app: NonNullable<Awaited<ReturnType<typeof findApplication>>>; error?: undefined };

async function authorize(input: { ref: string; email: string }, bucket: string, max: number): Promise<AuthResult> {
  const rl = await rateLimit(`${bucket}:${await ip()}`, max, HOUR);
  if (!rl.ok) return { error: { ok: false, code: "rateLimited", retryAfterSec: rl.retryAfterSec } as const };
  if (!refOk(input.ref) || !emailOk(input.email)) return { error: { ok: false, code: "notFound" } as const };
  const app = await findApplication(input.ref, input.email);
  if (!app) return { error: { ok: false, code: "notFound" } as const };
  return { app };
}

export async function bookSlot(input: {
  ref: string;
  email: string;
  departmentId: string;
  slotId: string;
  locale: string;
}): Promise<ViewResult> {
  const locale = toLocale(input.locale);
  const auth = await authorize(input, "apply-book", 20);
  if (auth.error) return auth.error;
  const app = auth.app;

  if (!isUuid(String(input.departmentId)) || !isUuid(String(input.slotId))) return { ok: false, code: "notFound" };
  const [dept] = await db
    .select()
    .from(schema.department)
    .innerJoin(
      schema.applicationChoice,
      and(eq(schema.applicationChoice.departmentId, schema.department.id), eq(schema.applicationChoice.applicationId, app.id)),
    )
    .where(eq(schema.department.id, String(input.departmentId)))
    .limit(1);
  if (!dept) return { ok: false, code: "notFound" };
  const department = dept.department;

  let result;
  try {
    result = await bookInterviewSlot({
      applicationId: app.id,
      departmentId: department.id,
      departmentSlug: department.slug,
      slotId: String(input.slotId),
    });
  } catch (e) {
    console.error("[apply] book falhou:", e);
    return { ok: false, code: "unknown" };
  }

  if (!result.ok) {
    // devolve sempre a vista atual para a UI refletir slots já ocupados
    return { ok: false, code: result.code };
  }

  const slot = result.slot;
  const bookedKey = `${slot.id}:${slot.bookedAt?.getTime() ?? Date.now()}`;
  after(async () => {
    const meetUrl = slot.meetUrl ?? "";
    const startsIso = slot.startsAt.toISOString();
    const mail = interviewBookedEmail({
      locale: toLocale(app.locale),
      name: app.name,
      ref: app.ref,
      department: department.name[toLocale(app.locale)] ?? department.name.pt,
      when: formatWhen(startsIso, app.locale),
      meetUrl,
    });
    const internal = interviewBookedInternalEmail({
      name: app.name,
      email: app.email,
      department: department.name.pt,
      when: formatWhen(startsIso, "pt"),
      meetUrl,
      id: app.id,
      rescheduled: !!result.replacedSlotId,
    });
    await Promise.all([
      sendEmail({ to: app.email, template: "interview-booked", ...mail, dedupeKey: `interview-booked:${bookedKey}`, applicationId: app.id }),
      sendEmail({
        to: notifyAddress(),
        template: "interview-booked-internal",
        ...internal,
        dedupeKey: `interview-booked-internal:${bookedKey}`,
        applicationId: app.id,
        replyTo: app.email,
      }),
    ]);
  });

  const view = await getApplicationView(app.ref, app.email, locale);
  return view ? { ok: true, view } : { ok: false, code: "unknown" };
}

export async function cancelSlot(input: {
  ref: string;
  email: string;
  departmentId: string;
  locale: string;
}): Promise<ViewResult> {
  const locale = toLocale(input.locale);
  const auth = await authorize(input, "apply-cancel", 20);
  if (auth.error) return auth.error;
  const app = auth.app;

  if (!isUuid(String(input.departmentId))) return { ok: false, code: "notFound" };
  const res = await cancelInterviewSlot({ applicationId: app.id, departmentId: String(input.departmentId) });
  if (!res.ok) return { ok: false, code: res.code };

  const cancelled = res.slot;
  after(async () => {
    const [department] = await db.select().from(schema.department).where(eq(schema.department.id, cancelled.departmentId)).limit(1);
    const startsIso = cancelled.startsAt.toISOString();
    const key = `${cancelled.id}:${cancelled.bookedAt?.getTime() ?? 0}`;
    const mail = interviewCancelledEmail({
      locale: toLocale(app.locale),
      name: app.name,
      ref: app.ref,
      department: department?.name[toLocale(app.locale)] ?? department?.name.pt ?? "",
      when: formatWhen(startsIso, app.locale),
      byTeam: false,
    });
    const internal = interviewCancelledInternalEmail({
      name: app.name,
      email: app.email,
      department: department?.name.pt ?? "",
      when: formatWhen(startsIso, "pt"),
      id: app.id,
    });
    await Promise.all([
      sendEmail({ to: app.email, template: "interview-cancelled", ...mail, dedupeKey: `interview-cancelled:${key}`, applicationId: app.id }),
      sendEmail({
        to: notifyAddress(),
        template: "interview-cancelled-internal",
        ...internal,
        dedupeKey: `interview-cancelled-internal:${key}`,
        applicationId: app.id,
        replyTo: app.email,
      }),
    ]);
  });

  const view = await getApplicationView(app.ref, app.email, locale);
  return view ? { ok: true, view } : { ok: false, code: "unknown" };
}

/** Slots livres atualizados (a UI usa-o quando um slot foi ocupado entretanto). */
export async function refreshView(input: { ref: string; email: string; locale: string }): Promise<ViewResult> {
  const auth = await authorize(input, "apply-refresh", 60);
  if (auth.error) return auth.error;
  const view = await getApplicationView(auth.app.ref, auth.app.email, toLocale(input.locale));
  return view ? { ok: true, view } : { ok: false, code: "notFound" };
}
