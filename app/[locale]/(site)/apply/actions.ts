"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { uploadPrivate } from "@/lib/storage";
import { getFormFields } from "@/lib/data";
import {
  MAX_TOTAL_FILE_BYTES,
  SYSTEM_COLUMNS,
  activeFields,
  typeDef,
  validateFields,
  type FieldValue,
} from "@/lib/form-fields";
import { resolveRecipients } from "@/lib/notifications";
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
  formatWhen,
  issuesToMap,
  submitMetaSchema,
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
/* Submeter candidatura (dirigida pela configuração em form_field)      */
/* ------------------------------------------------------------------ */

const formKey = (key: string) => `field:${key}`;

export async function submitApplication(formData: FormData): Promise<SubmitResult> {
  // honeypot: bots preenchem; fingimos sucesso
  if (String(formData.get("website") ?? "").trim()) {
    return { ok: true, ref: generateRef(), view: null };
  }

  const [flag] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "recruitment")).limit(1);
  if ((flag?.value as { open?: boolean } | undefined)?.open === false) return { ok: false, code: "closed" };

  const rl = await rateLimit(`apply:${await ip()}`, 3, HOUR);
  if (!rl.ok) return { ok: false, code: "rateLimited", retryAfterSec: rl.retryAfterSec };

  const fields = activeFields(await getFormFields());
  const meta = submitMetaSchema.safeParse({
    choices: formData.getAll("choices").map(String),
    locale: formData.get("locale"),
    consent: formData.get("consent") === "on" || formData.get("consent") === "true",
  });
  const errors: Record<string, string> = meta.success ? {} : issuesToMap(meta.error.issues);

  // validação genérica (tipo → validador do registo) + verificação do conteúdo dos ficheiros
  const raw: Record<string, FieldValue> = {};
  for (const f of fields) raw[f.key] = formData.get(formKey(f.key)) as FieldValue;
  const checked = validateFields(fields, raw);
  Object.assign(errors, checked.errors);
  const files: Record<string, File> = {};
  let total = 0;
  for (const f of fields) {
    const def = typeDef(f);
    const v = raw[f.key];
    if (!def.upload || errors[f.key] || !(v instanceof File) || v.size === 0) continue;
    const bad = await def.validateUpload?.(f, v);
    if (bad) errors[f.key] = bad;
    else {
      files[f.key] = v;
      total += v.size;
    }
  }
  if (Object.keys(errors).length > 0 || !meta.success) return { ok: false, code: "validation", fields: errors };
  if (total > MAX_TOTAL_FILE_BYTES) return { ok: false, code: "totalTooLarge" };
  const { choices, locale } = meta.data;
  const text = checked.values;

  const name = text.name ?? "";
  const email = text.email ?? "";
  if (!name || !email) return { ok: false, code: "validation", fields: { name: "required" } };

  // departamentos: têm de existir, estar abertos e visíveis
  const validIds = choices.filter(isUuid);
  if (validIds.length !== choices.length) return { ok: false, code: "badDepartments" };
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
  if (depts.length !== choices.length) return { ok: false, code: "badDepartments" };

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
        sql`lower(${schema.application.email}) = ${email}`,
        isNull(schema.application.archivedAt),
        cycle ? eq(schema.application.cycleId, cycle.id) : isNull(schema.application.cycleId),
      ),
    )
    .limit(1);
  if (dup) return { ok: false, code: "duplicate" };

  // uploads (privados; guardamos o pathname)
  const ref = generateRef();
  const paths: Record<string, string> = {};
  try {
    await Promise.all(
      Object.entries(files).map(async ([key, file]) => {
        paths[key] = await uploadPrivate(file, `applications/${ref}/${key}`);
      }),
    );
  } catch (e) {
    console.error("[apply] upload falhou:", e);
    return { ok: false, code: "uploadFailed" };
  }

  // campos de origem → colunas de `application`; os restantes → application_answer
  const columns: Record<string, string | null> = {};
  const answers: (typeof schema.applicationAnswer.$inferInsert)[] = [];
  const applicationId = crypto.randomUUID();
  for (const f of fields) {
    const def = typeDef(f);
    const stored = def.upload ? (paths[f.key] ?? null) : text[f.key] ? (def.answerText?.(f, text[f.key]) ?? text[f.key]) : null;
    if (f.system && f.key in SYSTEM_COLUMNS) {
      // o valor "cru" (ex.: valor da opção) é o que se guarda nas colunas existentes
      columns[SYSTEM_COLUMNS[f.key as keyof typeof SYSTEM_COLUMNS]] = def.upload ? stored : text[f.key] || null;
    } else if (stored) {
      answers.push({
        applicationId,
        fieldKey: f.key,
        type: f.type,
        label: f.label,
        value: def.upload ? (files[f.key]?.name.slice(0, 200) ?? null) : stored,
        filePath: def.upload ? paths[f.key] : null,
        fileName: def.upload ? (files[f.key]?.name.slice(0, 200) ?? null) : null,
        fileSize: def.upload ? (files[f.key]?.size ?? null) : null,
      });
    }
  }
  const yearField = fields.find((f) => f.key === "yearOfStudy");
  const yearLabel = yearField ? (typeDef(yearField).answerText?.(yearField, text.yearOfStudy ?? "") ?? text.yearOfStudy) : "";

  try {
    await db.batch([
      db.insert(schema.application).values({
        id: applicationId,
        ref,
        cycleId: cycle?.id ?? null,
        name,
        email,
        course: columns.course ?? "",
        yearOfStudy: columns.yearOfStudy ?? "",
        linkedin: columns.linkedin ?? null,
        github: columns.github ?? null,
        experience: columns.experience ?? null,
        cvPath: columns.cvPath ?? null,
        letterPath: columns.letterPath ?? null,
        locale,
      }),
      db.insert(schema.applicationChoice).values(
        choices.map((departmentId, i) => ({ applicationId, departmentId, preference: i + 1 })),
      ),
      ...(answers.length ? [db.insert(schema.applicationAnswer).values(answers)] : []),
    ]);
  } catch (e) {
    console.error("[apply] insert falhou:", e);
    return { ok: false, code: "unknown" };
  }

  // Emails: exatamente um por destinatário, idempotentes. Falhas nunca falham a submissão.
  const byId = new Map(depts.map((d) => [d.id, d]));
  const ordered = choices.map((id) => byId.get(id)!);
  after(async () => {
    const received = applicationReceivedEmail({
      locale,
      name,
      ref,
      departments: ordered.map((d) => d.name[locale] ?? d.name.pt),
    });
    const internal = applicationInternalEmail({
      name,
      email,
      ref,
      course: columns.course ?? "",
      year: yearLabel ?? "",
      departments: ordered.map((d) => d.name.pt),
      id: applicationId,
    });
    await Promise.all([
      sendEmail({
        to: email,
        template: "application-received",
        ...received,
        dedupeKey: `application-received:${ref}`,
        applicationId,
      }),
      sendEmail({
        to: await resolveRecipients("application", { departmentSlugs: ordered.map((d) => d.slug) }),
        template: "application-internal",
        ...internal,
        dedupeKey: `application-internal:${ref}`,
        applicationId,
        replyTo: email,
      }),
    ]);
  });

  const view = await getApplicationView(ref, email, locale).catch(() => null);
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
        to: await resolveRecipients("interview-booked", { departmentSlugs: [department.slug] }),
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
        to: await resolveRecipients("interview-cancelled", { departmentSlugs: department ? [department.slug] : [] }),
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
