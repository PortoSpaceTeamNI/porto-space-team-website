"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { choicesSchema, type ApplicationView, type DepartmentOption } from "@/lib/applications-shared";
import {
  MAX_TOTAL_FILE_BYTES,
  activeFields,
  loc,
  typeDef,
  validateFields,
  type FieldValue,
  type FormFieldDTO,
} from "@/lib/form-fields";
import { cn } from "@/lib/utils";
import { submitApplication } from "./actions";
import { DepartmentRanker } from "./department-ranker";
import { useErrorText } from "./status-panel";

const DRAFT_KEY = "pst-apply-draft-v1";

type StepKey = "personal" | "departments" | "files" | "review";
type Values = Record<string, FieldValue>;
type Draft = { step: number; values: Record<string, string>; choices: string[] };

const noopSubscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function readDraft(validIds: Set<string>, textKeys: Set<string>): Draft {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    if (d) {
      const values: Record<string, string> = {};
      for (const [k, v] of Object.entries(d.values ?? {})) if (textKeys.has(k) && typeof v === "string") values[k] = v;
      return {
        step: Math.min(Math.max(d.step ?? 0, 0), 2),
        values,
        choices: (d.choices ?? []).filter((id) => validIds.has(id)),
      };
    }
  } catch {}
  return { step: 0, values: {}, choices: [] };
}

export function ApplyForm(props: Props) {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="surface h-96 animate-pulse" aria-hidden />;
  return <FormInner {...props} />;
}

type Props = {
  locale: string;
  fields: FormFieldDTO[];
  departments: DepartmentOption[];
  onSubmitted: (view: ApplicationView | null, ref: string, email: string) => void;
};

function FormInner({ locale, fields: allFields, departments, onSubmitted }: Props) {
  const t = useTranslations("apply");
  const errText = useErrorText();
  const fields = activeFields(allFields);
  const detailFields = fields.filter((f) => !typeDef(f).upload);
  const fileFields = fields.filter((f) => typeDef(f).upload);
  const steps: StepKey[] = ["personal", "departments", ...(fileFields.length ? (["files"] as const) : []), "review"];
  const stepOf = (k: StepKey) => steps.indexOf(k);
  const lastDraftStep = steps.length - 2;
  const [initial] = useState(() =>
    readDraft(new Set(departments.map((d) => d.id)), new Set(detailFields.map((f) => f.key))),
  );
  const [step, setStep] = useState(Math.min(initial.step, lastDraftStep));
  const [values, setValues] = useState<Values>(initial.values);
  const [choices, setChoices] = useState<string[]>(initial.choices);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);
  const current = steps[step];

  /** Só o texto vai para o rascunho (ficheiros nunca ficam guardados). */
  const textOnly = (v: Values) => Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "string")) as Record<string, string>;
  const persist = (next: Partial<Draft>) => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step: Math.min(step, lastDraftStep), values: textOnly(values), choices, ...next }));
    } catch {}
  };
  const clearErr = (k: string) =>
    setErrors((e) => {
      const n = { ...e };
      delete n[k];
      return n;
    });
  const setValue = (k: string, v: FieldValue) => {
    const nv = { ...values, [k]: v };
    setValues(nv);
    persist({ values: textOnly(nv) });
    clearErr(k);
  };
  const vmsg = (code?: string, key?: string) => {
    if (!code) return undefined;
    const f = key ? fields.find((x) => x.key === key) : undefined;
    return (t as unknown as (k: string, v?: object) => string)(`validation.${code}`, {
      max: 3,
      size: f?.maxMb ?? 4,
      total: MAX_TOTAL_FILE_BYTES / 1_000_000,
    });
  };

  const validate = (k: StepKey): boolean => {
    let e: Record<string, string> = {};
    if (k === "personal") e = validateFields(detailFields, values).errors;
    else if (k === "departments") {
      const r = choicesSchema.safeParse(choices);
      if (!r.success) e = { choices: r.error.issues[0].message };
    } else if (k === "files") {
      e = validateFields(fileFields, values).errors;
      const withFile = fileFields.filter((f) => values[f.key] instanceof File);
      const total = withFile.reduce((n, f) => n + (values[f.key] as File).size, 0);
      const last = withFile.at(-1);
      if (total > MAX_TOTAL_FILE_BYTES && last && !e[last.key]) e[last.key] = "totalSize";
    } else if (!consent) e = { consent: "consent" };
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const go = (n: number) => {
    setStep(n);
    persist({ step: Math.min(n, lastDraftStep) });
    setFormError(null);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const stepForErrors = (m: Record<string, string>) => {
    if (m.choices) return stepOf("departments");
    if (fileFields.some((f) => m[f.key])) return stepOf("files");
    return stepOf("personal");
  };

  const submit = () => {
    if (!steps.every((k, i) => validate(k) || (go(i), false))) return;
    const fd = new FormData();
    for (const f of fields) {
      const v = values[f.key];
      if (v instanceof File) fd.set(`field:${f.key}`, v);
      else if (typeof v === "string") fd.set(`field:${f.key}`, v);
    }
    for (const c of choices) fd.append("choices", c);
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
          onSubmitted(r.view, r.ref, String(values.email ?? "").trim().toLowerCase());
          return;
        }
        if (r.code === "validation" && r.fields) {
          setErrors(r.fields);
          go(stepForErrors(r.fields));
        }
        setFormError(errText(r.code, r.retryAfterSec));
        if (r.code === "badDepartments") go(stepOf("departments"));
        if (r.code === "totalTooLarge") go(stepOf("files"));
      } catch {
        setFormError(errText("unknown"));
      }
    });
  };

  const renderField = (f: FormFieldDTO) => {
    const def = typeDef(f);
    const id = `f-${f.key}`;
    const help = [loc(f.help, locale), def.describe?.(f, locale)].filter(Boolean).join(" · ");
    return (
      <div key={f.key} className={cn("min-w-0", (def.wide || f.key === "name" || f.key === "email") && "sm:col-span-2")}>
        <Field
          id={id}
          label={`${loc(f.label, locale)}${f.required ? "" : ` (${t("personal.optional")})`}`}
          hint={help || undefined}
          error={vmsg(errors[f.key], f.key)}
        >
          <def.Control
            field={f}
            locale={locale}
            id={id}
            value={values[f.key]}
            onChange={(v) => setValue(f.key, v)}
            invalid={!!errors[f.key]}
            placeholder={loc(f.placeholder, locale) || (f.type === "select" ? t("personal.yearPlaceholder") : undefined)}
          />
        </Field>
      </div>
    );
  };

  const err = (k: string) => vmsg(errors[k], k);

  return (
    <div ref={topRef} className="scroll-mt-24">
      {/* progresso */}
      <nav aria-label={t("steps.progress", { current: step + 1, total: steps.length })} className="mb-6">
        <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((k, i) => (
            <li key={k} className="min-w-0" aria-current={i === step ? "step" : undefined}>
              <div className={cn("h-1.5 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-border")} />
              <p className={cn("mt-2 truncate text-xs", i === step ? "font-medium" : "text-muted-foreground")}>
                <span className="font-mono">{i + 1}</span>
                <span className="hidden sm:inline"> · {t(`steps.${k}`)}</span>
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-1 text-xs text-muted-foreground sm:hidden">{t(`steps.${current}`)}</p>
      </nav>

      <div className="surface p-5 sm:p-8">
        {current === "personal" && (
          <fieldset className="space-y-5">
            <legend className="mb-1 text-xl font-semibold tracking-tight">{t("personal.title")}</legend>
            <p className="-mt-3 text-sm text-muted-foreground">{t("personal.subtitle")}</p>
            <div className="grid gap-5 sm:grid-cols-2">{detailFields.map(renderField)}</div>
          </fieldset>
        )}

        {current === "departments" && (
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

        {current === "files" && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{t("files.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("files.subtitle")}</p>
            </div>
            {fileFields.map(renderField)}
          </div>
        )}

        {current === "review" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{t("review.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("review.subtitle")}</p>
            </div>
            <ReviewBlock title={t("steps.personal")} onEdit={() => go(stepOf("personal"))} editLabel={t("review.edit")}>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {detailFields
                  .map((f) => {
                    const v = String(values[f.key] ?? "");
                    const shown = f.type === "select" ? loc(f.options?.find((o) => o.value === v)?.label, locale) : v;
                    return [f.key, loc(f.label, locale), shown] as const;
                  })
                  .filter(([, , v]) => v)
                  .map(([key, k, v]) => (
                    <div key={key} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{k}</dt>
                      <dd className="break-words">{v}</dd>
                    </div>
                  ))}
              </dl>
            </ReviewBlock>
            <ReviewBlock title={t("steps.departments")} onEdit={() => go(stepOf("departments"))} editLabel={t("review.edit")}>
              <ol className="space-y-1.5 text-sm">
                {choices.map((id, i) => (
                  <li key={id} className="flex items-center gap-2">
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary font-mono text-xs text-primary-foreground">{i + 1}</span>
                    {departments.find((d) => d.id === id)?.name}
                  </li>
                ))}
              </ol>
            </ReviewBlock>
            {fileFields.length > 0 && (
              <ReviewBlock title={t("steps.files")} onEdit={() => go(stepOf("files"))} editLabel={t("review.edit")}>
                <ul className="space-y-1 text-sm">
                  {fileFields.map((f) => (
                    <li key={f.key} className="break-all">
                      <span className="text-xs text-muted-foreground">{loc(f.label, locale)}: </span>
                      {values[f.key] instanceof File ? (values[f.key] as File).name : "—"}
                    </li>
                  ))}
                </ul>
              </ReviewBlock>
            )}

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
          {step < steps.length - 1 ? (
            <Button
              type="button"
              disabled={current === "departments" && departments.length === 0}
              onClick={() => validate(current) && go(step + 1)}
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
