"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { subscribeNewsletter, type SubscribeState } from "./actions";

export function SubscribeForm() {
  const t = useTranslations("newsletter");
  const locale = useLocale();
  const [state, action, pending] = useActionState<SubscribeState, FormData>(subscribeNewsletter, { status: "idle" });

  if (state.status === "success") {
    return (
      <div role="status" className="surface flex items-start gap-4 p-6 sm:p-8">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <CheckCircle2 className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{state.pending ? t("success.pendingTitle") : t("success.title")}</h2>
          <p className="mt-1 text-muted-foreground">{state.already ? t("success.already") : state.pending ? t("success.pendingBody") : t("success.body")}</p>
        </div>
      </div>
    );
  }

  const fields = state.status === "error" ? (state.fields ?? {}) : {};
  const values = state.status === "error" ? state.values : undefined;

  return (
    <form action={action} noValidate className="surface space-y-4 p-6 sm:p-8">
      <input type="hidden" name="locale" value={locale} />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          {t("form.website")}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.status === "error" && state.form && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {t(`errors.${state.form}`)}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="nl-name" className="text-sm font-medium">{t("form.name")}</Label>
          <Input id="nl-name" name="name" required maxLength={100} autoComplete="name" defaultValue={values?.name} placeholder={t("form.namePh")} aria-invalid={!!fields.name} aria-describedby={fields.name ? "nl-name-error" : undefined} />
          {fields.name && <p id="nl-name-error" role="alert" className="text-xs text-destructive">{t("errors.name")}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="nl-email" className="text-sm font-medium">{t("form.email")}</Label>
          <Input id="nl-email" name="email" type="email" required autoComplete="email" defaultValue={values?.email} placeholder={t("form.emailPh")} aria-invalid={!!fields.email} aria-describedby={fields.email ? "nl-email-error" : undefined} />
          {fields.email && <p id="nl-email-error" role="alert" className="text-xs text-destructive">{t("errors.email")}</p>}
        </div>
      </div>

      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? t("form.submitting") : t("form.submit")}
      </Button>
      <p className="text-xs text-muted-foreground">
        {t("form.consent")}{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
          {t("form.privacy")}
        </Link>
        .
      </p>
    </form>
  );
}
