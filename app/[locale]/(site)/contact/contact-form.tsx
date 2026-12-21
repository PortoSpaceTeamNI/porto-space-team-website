"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { submitContact, type ContactState } from "./actions";

const SUBJECTS = ["sponsorship", "partnership", "media", "other"] as const;

export function ContactForm() {
  const [n, setN] = useState(0);
  return <ContactFormInner key={n} onReset={() => setN((v) => v + 1)} />;
}

function ContactFormInner({ onReset }: { onReset: () => void }) {
  const t = useTranslations("contact");
  const [state, action, pending] = useActionState<ContactState, FormData>(submitContact, { status: "idle" });
  const [len, setLen] = useState(0);

  if (state.status === "success") {
    return (
      <div className="surface flex flex-col items-start p-8 sm:p-10" role="status">
        <span className="mb-5 grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
          <CheckCircle2 className="size-6" aria-hidden />
        </span>
        <h2 className="text-2xl font-semibold tracking-tight">{t("success.title")}</h2>
        <p className="mt-2 text-muted-foreground">{t("success.body")}</p>
        <p className="mt-6 rounded-xl border bg-muted/50 px-4 py-3 text-sm">
          {t("success.ticket")} <span className="font-mono font-semibold">{state.ticket}</span>
        </p>
        <p className="mt-3 text-sm text-muted-foreground">{t("success.email")}</p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={onReset}
        >
          {t("success.again")}
        </Button>
      </div>
    );
  }

  const fields = state.status === "error" ? (state.fields ?? {}) : {};
  const values = state.status === "error" ? state.values : undefined;
  const shownLen = values && len === 0 ? values.message.length : len;
  const err = (k: keyof typeof fields) => (fields[k] ? t(`errors.${fields[k]}`) : null);

  return (
    <form action={action} noValidate className="surface space-y-5 p-6 sm:p-8">
      {/* honeypot: invisível para pessoas */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          {t("form.website")}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.status === "error" && state.form && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {t(`failure.${state.form}`)}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label={t("form.name")} error={err("name")}>
          <Input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" defaultValue={values?.name} placeholder={t("form.namePh")} aria-invalid={!!fields.name} aria-describedby={fields.name ? "name-error" : undefined} />
        </Field>
        <Field id="email" label={t("form.email")} error={err("email")}>
          <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={values?.email} placeholder={t("form.emailPh")} aria-invalid={!!fields.email} aria-describedby={fields.email ? "email-error" : undefined} />
        </Field>
      </div>

      <Field id="subject" label={t("form.subject")} error={err("subject")}>
        <select
          id="subject"
          name="subject"
          required
          defaultValue={values?.subject ?? ""}
          aria-invalid={!!fields.subject}
          aria-describedby={fields.subject ? "subject-error" : undefined}
          className={cn(
            "h-10 w-full rounded-xl border border-input bg-transparent px-3 text-sm outline-none transition-colors dark:bg-input/30",
            "focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 aria-invalid:border-destructive",
          )}
        >
          <option value="" disabled>
            {t("form.subjectPh")}
          </option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s} className="bg-background text-foreground">
              {t(`subjects.${s}`)}
            </option>
          ))}
        </select>
      </Field>

      <Field id="message" label={t("form.message")} error={err("message")}>
        <Textarea
          id="message"
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          defaultValue={values?.message}
          placeholder={t("form.messagePh")}
          onChange={(e) => setLen(e.target.value.length)}
          aria-invalid={!!fields.message}
          aria-describedby={fields.message ? "message-error" : "message-count"}
          className="min-h-36 text-sm"
        />
        <p id="message-count" className="mt-1.5 text-right text-xs text-muted-foreground">
          {shownLen}/5000 {t("form.characters")}
        </p>
      </Field>

      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? t("form.sending") : t("form.send")} {!pending && <Send />}
      </Button>
    </form>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error: string | null; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
