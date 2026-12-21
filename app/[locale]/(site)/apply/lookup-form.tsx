"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { ApplicationView } from "@/lib/applications-shared";
import { lookupApplication } from "./actions";
import { useErrorText } from "./status-panel";

export function LookupForm({
  locale,
  initialRef = "",
  initialEmail = "",
  onFound,
}: {
  locale: string;
  initialRef?: string;
  initialEmail?: string;
  onFound: (view: ApplicationView) => void;
}) {
  const t = useTranslations("apply.lookup");
  const errText = useErrorText();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="surface mx-auto max-w-lg space-y-5 p-6 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const r = await lookupApplication({ ref: String(fd.get("ref")), email: String(fd.get("email")), locale });
          if (r.ok) onFound(r.view);
          else setError(errText(r.code, r.retryAfterSec));
        });
      }}
    >
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{t("title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="lk-ref">{t("ref")}</Label>
        <Input id="lk-ref" name="ref" required defaultValue={initialRef} placeholder={t("refPlaceholder")} autoCapitalize="characters" autoComplete="off" spellCheck={false} className="font-mono" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lk-email">{t("email")}</Label>
        <Input id="lk-email" name="email" type="email" required defaultValue={initialEmail} autoComplete="email" />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <>
            <Spinner /> {t("submitting")}
          </>
        ) : (
          t("submit")
        )}
      </Button>
    </form>
  );
}
