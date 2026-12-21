"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Check, FileText, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  DOC_EXTENSIONS,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  YEARS,
  choicesSchema,
  issuesToMap,
  personalSchema,
  type ApplicationView,
  type DepartmentOption,
} from "@/lib/applications-shared";
import { cn } from "@/lib/utils";
import { submitApplication } from "./actions";
import { DepartmentRanker } from "./department-ranker";
import { useErrorText } from "./status-panel";

const DRAFT_KEY = "pst-apply-draft-v1";
const STEP_KEYS = ["personal", "departments", "files", "review"] as const;

type Values = {
  name: string;
  email: string;
  course: string;
  yearOfStudy: string;
  linkedin: string;
  github: string;
  experience: string;
};
type Draft = { step: number; values: Values; choices: string[] };
const EMPTY: Values = { name: "", email: "", course: "", yearOfStudy: "", linkedin: "", github: "", experience: "" };

const noopSubscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function readDraft(validIds: Set<string>): Draft {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    if (d) {
      return {
        step: Math.min(Math.max(d.step ?? 0, 0), 2),
        values: { ...EMPTY, ...d.values },
        choices: (d.choices ?? []).filter((id) => validIds.has(id)),
      };
    }
  } catch {}
  return { step: 0, values: EMPTY, choices: [] };
}

export function ApplyForm(props: Props) {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="surface h-96 animate-pulse" aria-hidden />;
  return <FormInner {...props} />;
}

type Props = {
  locale: string;
  departments: DepartmentOption[];
  onSubmitted: (view: ApplicationView | null, ref: string, email: string) => void;
};

function extOf(n: string) {
  return n.split(".").pop()?.toLowerCase() ?? "";
}

function FormInner({ locale, departments, onSubmitted }: Props) {
  const t = useTranslations("apply");
  const errText = useErrorText();
  const [initial] = useState(() => readDraft(new Set(departments.map((d) => d.id))));
  const [step, setStep] = useState(initial.step);
  const [values, setValues] = useState<Values>(initial.values);
  const [choices, setChoices] = useState<string[]>(initial.choices);
  const [cv, setCv] = useState<File | null>(null);
  const [letter, setLetter] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);

  const persist = (next: Partial<Draft>) => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, values, choices, ...next }));
    } catch {}
  };
  const clearErr = (k: string) =>
    setErrors((e) => {
      const n = { ...e };
      delete n[k];
      return n;
    });
  const setValue = (k: keyof Values, v: string) => {
    const nv = { ...values, [k]: v };
    setValues(nv);
    persist({ values: nv });
    clearErr(k);
  };
  const vmsg = (code?: string) => (code ? (t as unknown as (k: string, v?: object) => string)(`validation.${code}`, { max: 3 }) : undefined);

  const fileError = (f: File | null, other: File | null): string | undefined => {
    if (!f) return "fileRequired";
    if (!(DOC_EXTENSIONS as readonly string[]).includes(extOf(f.name))) return "fileType";
    if (f.size > MAX_FILE_BYTES) return "fileSize";
    if (f.size + (other?.size ?? 0) > MAX_TOTAL_BYTES) return "totalSize";
  };

  const validate = (s: number): boolean => {
    let e: Record<string, string> = {};
    if (s === 0) {
      const r = personalSchema.safeParse(values);
      if (!r.success) e = issuesToMap(r.error.issues);
    } else if (s === 1) {
      const r = choicesSchema.safeParse(choices);
      if (!r.success) e = { choices: r.error.issues[0].message };
    } else if (s === 2) {
      const a = fileError(cv, letter);
      const b = fileError(letter, cv);
      if (a) e.cv = a;
      if (b) e.letter = b;
    } else if (!consent) e = { consent: "consent" };
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const go = (n: number) => {
    setStep(n);
    persist({ step: Math.min(n, 2) });
    setFormError(null);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submit = () => {
    if (![0, 1, 2, 3].every((s) => validate(s) || (go(s), false))) return;
    const fd = new FormData();
    for (const [k, v] of Object.entries(values)) fd.set(k, v);
    for (const c of choices) fd.append("choices", c);
    fd.set("cv", cv!);
    fd.set("letter", letter!);
    fd.set("locale", locale);
    fd.set("consent", "on");
    fd.set("website", (document.getElementById("hp-website") as HTMLInputElement | null)?.value ?? "");
    setFormError(null);
    start(async () => {
      try {
        const r = await submitApplication(fd);
        if (r.ok) {
          try {
            sessionStorage.removeItem(DRAFT_KEY);
          } catch {}
          onSubmitted(r.view, r.ref, values.email.trim().toLowerCase());
          return;
        }
        if (r.code === "validation" && r.fields) {
          setErrors(r.fields);
          go(r.fields.choices ? 1 : r.fields.cv || r.fields.letter ? 2 : 0);
        }
        setFormError(errText(r.code, r.retryAfterSec));
        if (r.code === "badDepartments") go(1);
      } catch {
        setFormError(errText("unknown"));
      }
    });
  };

  const err = (k: string) => vmsg(errors[k]);

  return (
    <div ref={topRef} className="scroll-mt-24">
      {/* progresso */}
      <nav aria-label={t("steps.progress", { current: step + 1, total: 4 })} className="mb-6">
        <ol className="grid grid-cols-4 gap-2">
          {STEP_KEYS.map((k, i) => (
            <li key={k} className="min-w-0" aria-current={i === step ? "step" : undefined}>
              <div className={cn("h-1.5 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-border")} />
              <p className={cn("mt-2 truncate text-xs", i === step ? "font-medium" : "text-muted-foreground")}>
                <span className="font-mono">{i + 1}</span>
                <span className="hidden sm:inline"> · {t(`steps.${k}`)}</span>
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-1 text-xs text-muted-foreground sm:hidden">{t(`steps.${STEP_KEYS[step]}`)}</p>
      </nav>

      <div className="surface p-5 sm:p-8">
        {step === 0 && (
          <fieldset className="space-y-5">
            <legend className="mb-1 text-xl font-semibold tracking-tight">{t("personal.title")}</legend>
            <p className="-mt-3 text-sm text-muted-foreground">{t("personal.subtitle")}</p>
            <Field id="name" label={t("personal.name")} error={err("name")}>
              <Input id="name" autoComplete="name" value={values.name} onChange={(e) => setValue("name", e.target.value)} aria-invalid={!!errors.name} />
            </Field>
            <Field id="email" label={t("personal.email")} hint={t("personal.emailHint")} error={err("email")}>
              <Input id="email" type="email" autoComplete="email" value={values.email} onChange={(e) => setValue("email", e.target.value)} aria-invalid={!!errors.email} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-[1fr_180px]">
              <Field id="course" label={t("personal.course")} error={err("course")}>
                <Input id="course" value={values.course} onChange={(e) => setValue("course", e.target.value)} aria-invalid={!!errors.course} />
              </Field>
              <Field id="year" label={t("personal.year")} error={err("yearOfStudy")}>
                <select
                  id="year"
                  value={values.yearOfStudy}
                  onChange={(e) => setValue("yearOfStudy", e.target.value)}
                  aria-invalid={!!errors.yearOfStudy}
                  className="dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none focus-visible:ring-1"
                >
                  <option value="" disabled>
                    {t("personal.yearPlaceholder")}
                  </option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {t(`years.${y}`)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="linkedin" label={`${t("personal.linkedin")} (${t("personal.optional")})`} error={err("linkedin")}>
                <Input id="linkedin" inputMode="url" autoComplete="url" value={values.linkedin} onChange={(e) => setValue("linkedin", e.target.value)} aria-invalid={!!errors.linkedin} />
              </Field>
              <Field id="github" label={`${t("personal.github")} (${t("personal.optional")})`} error={err("github")}>
                <Input id="github" inputMode="url" value={values.github} onChange={(e) => setValue("github", e.target.value)} aria-invalid={!!errors.github} />
              </Field>
            </div>
            <Field id="experience" label={`${t("personal.experience")} (${t("personal.optional")})`} error={err("experience")}>
              <Textarea id="experience" rows={5} value={values.experience} placeholder={t("personal.experiencePlaceholder")} onChange={(e) => setValue("experience", e.target.value)} aria-invalid={!!errors.experience} />
            </Field>
          </fieldset>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{t("departments.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("departments.subtitle", { max: 3 })}</p>
            </div>
            <DepartmentRanker
              departments={departments}
              value={choices}
              onChange={(c) => {
                setChoices(c);
                persist({ choices: c });
                clearErr("choices");
              }}
              error={err("choices")}
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{t("files.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("files.subtitle")}</p>
            </div>
            <FilePick id="cv" label={t("files.cv")} file={cv} onFile={(f) => { setCv(f); clearErr("cv"); }} error={err("cv")} />
            <FilePick id="letter" label={t("files.letter")} file={letter} onFile={(f) => { setLetter(f); clearErr("letter"); }} error={err("letter")} />
            {initial.step === 2 && !cv && !letter && (
              <p className="text-xs text-muted-foreground">{t("files.reattach")}</p>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{t("review.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("review.subtitle")}</p>
            </div>
            <ReviewBlock title={t("steps.personal")} onEdit={() => go(0)} editLabel={t("review.edit")}>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {(
                  [
                    [t("personal.name"), values.name],
                    [t("personal.email"), values.email],
                    [t("personal.course"), values.course],
                    [t("personal.year"), values.yearOfStudy ? t(`years.${values.yearOfStudy as (typeof YEARS)[number]}`) : ""],
                    [t("personal.linkedin"), values.linkedin],
                    [t("personal.github"), values.github],
                  ] as const
                )
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{k}</dt>
                      <dd className="break-words">{v}</dd>
                    </div>
                  ))}
              </dl>
            </ReviewBlock>
            <ReviewBlock title={t("steps.departments")} onEdit={() => go(1)} editLabel={t("review.edit")}>
              <ol className="space-y-1.5 text-sm">
                {choices.map((id, i) => (
                  <li key={id} className="flex items-center gap-2">
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary font-mono text-xs text-primary-foreground">{i + 1}</span>
                    {departments.find((d) => d.id === id)?.name}
                  </li>
                ))}
              </ol>
            </ReviewBlock>
            <ReviewBlock title={t("steps.files")} onEdit={() => go(2)} editLabel={t("review.edit")}>
              <ul className="space-y-1 text-sm">
                <li className="break-all">{cv?.name}</li>
                <li className="break-all">{letter?.name}</li>
              </ul>
            </ReviewBlock>

            <div>
              <div className="flex items-start gap-3">
                <Checkbox id="consent" checked={consent} onCheckedChange={(v) => { setConsent(v === true); clearErr("consent"); }} aria-invalid={!!errors.consent} className="mt-0.5" />
                <Label htmlFor="consent" className="block text-sm font-normal leading-snug">
                  {t.rich("review.consent", {
                    link: () => (
                      <Link href="/privacy" target="_blank" className="font-medium underline underline-offset-4">
                        {t("review.privacy")}
                      </Link>
                    ),
                  })}
                </Label>
              </div>
              {err("consent") && <p role="alert" className="mt-2 text-sm text-destructive">{err("consent")}</p>}
            </div>
          </div>
        )}

        {/* honeypot */}
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="hp-website">Website</label>
          <input id="hp-website" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>

        {formError && (
          <p role="alert" className="mt-6 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {formError}
          </p>
        )}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" disabled={step === 0 || pending} onClick={() => go(step - 1)}>
            {t("nav.back")}
          </Button>
          {step < 3 ? (
            <Button
              type="button"
              disabled={step === 1 && departments.length === 0}
              onClick={() => validate(step) && go(step + 1)}
            >
              {t("nav.next")}
            </Button>
          ) : (
            <Button type="button" onClick={submit} disabled={pending}>
              {pending ? (
                <>
                  <Spinner /> {t("review.submitting")}
                </>
              ) : (
                <>
                  <Check /> {t("review.submit")}
                </>
              )}
            </Button>
          )}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">{t("draft.saved")}</p>
    </div>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function ReviewBlock({ title, onEdit, editLabel, children }: { title: string; onEdit: () => void; editLabel: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium">{title}</h3>
        <Button type="button" variant="ghost" size="xs" onClick={onEdit}>
          {editLabel}
        </Button>
      </div>
      {children}
    </section>
  );
}

function FilePick({ id, label, file, onFile, error }: { id: string; label: string; file: File | null; onFile: (f: File | null) => void; error?: string }) {
  const t = useTranslations("apply.files");
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <div className={cn("mt-2 flex min-w-0 items-center gap-3 rounded-2xl border border-dashed p-4", error && "border-destructive")}>
        <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-sm">{file ? file.name : <span className="text-muted-foreground">{t("none")}</span>}</p>
        <input
          ref={ref}
          id={id}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()}>
          <Upload /> {file ? t("replace") : t("choose")}
        </Button>
        {file && (
          <Button type="button" variant="ghost" size="icon-sm" aria-label={t("remove")} onClick={() => { onFile(null); if (ref.current) ref.current.value = ""; }}>
            <Trash2 />
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
