"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { ApplicationView, DepartmentOption } from "@/lib/applications-shared";
import type { FormFieldDTO } from "@/lib/form-fields";
import { ApplyForm } from "./apply-form";
import { LookupForm } from "./lookup-form";
import { StatusPanel } from "./status-panel";

type Mode = "apply" | "status";

export function ApplyShell({
  locale,
  fields,
  departments,
  initialRef,
}: {
  locale: string;
  fields: FormFieldDTO[];
  departments: DepartmentOption[];
  initialRef?: string;
}) {
  const t = useTranslations("apply");
  const [mode, setMode] = useState<Mode>(initialRef ? "status" : "apply");
  const [view, setView] = useState<ApplicationView | null>(null);
  const [fresh, setFresh] = useState<{ ref: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);

  return (
    <div className="mx-auto w-full max-w-3xl">
      {mode === "apply" && (
        <ApplyForm
          locale={locale}
          fields={fields}
          departments={departments}
          onSubmitted={(v, ref, email) => {
            setView(v);
            setFresh({ ref, email });
            setMode("status");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}

      {mode === "status" && (
        <div className="space-y-6">
          {fresh && view && (
            <div className="surface space-y-3 border-primary/30 p-5 sm:p-6" role="status">
              <p className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                <Check className="size-5 text-primary" /> {t("success.title")}
              </p>
              <p className="text-sm text-muted-foreground">{t("success.body", { email: fresh.email })}</p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-muted-foreground">{t("success.refLabel")}</span>
                <code className="rounded-lg bg-muted px-3 py-1.5 font-mono text-sm">{fresh.ref}</code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(fresh.ref).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    });
                  }}
                >
                  {copied ? <Check /> : <Copy />} {copied ? t("success.copied") : t("success.copy")}
                </Button>
              </div>
            </div>
          )}
          {view ? (
            <StatusPanel
              view={view}
              locale={locale}
              onView={setView}
              onReset={() => {
                setView(null);
                setFresh(null);
              }}
            />
          ) : (
            <LookupForm locale={locale} initialRef={initialRef} onFound={setView} />
          )}
        </div>
      )}
    </div>
  );
}
