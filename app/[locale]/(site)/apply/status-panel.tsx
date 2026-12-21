"use client";

import { useState, useTransition } from "react";
import { Check, ExternalLink, RefreshCw, Video, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatWhen, type ActionError, type ApplicationView, type ChoiceView } from "@/lib/applications-shared";
import { cn } from "@/lib/utils";
import { bookSlot, cancelSlot, refreshView, type ViewResult } from "./actions";
import { SlotPicker } from "./slot-picker";

const STEPS = ["new", "reviewing", "interview"] as const;

/** Mensagem traduzida para um código de erro de action. */
export function useErrorText() {
  const t = useTranslations("apply.errors");
  return (code: ActionError, retryAfterSec?: number) =>
    t(code, { minutes: Math.max(1, Math.ceil((retryAfterSec ?? 60) / 60)) });
}

function Roadmap({ status }: { status: ChoiceView["status"] }) {
  const t = useTranslations("apply.status.label");
  const last = status === "rejected" ? "rejected" : "accepted";
  const steps = [...STEPS, last] as const;
  const current = status === "rejected" || status === "accepted" ? 3 : steps.indexOf(status as (typeof STEPS)[number]);

  return (
    <ol className="grid grid-cols-4 gap-1" aria-label={t(status)}>
      {steps.map((s, i) => {
        const done = i < current || (i === current && (status === "accepted" || status === "rejected"));
        const isCurrent = i === current;
        const bad = s === "rejected";
        return (
          <li key={s} className="min-w-0" aria-current={isCurrent ? "step" : undefined}>
            <div className="flex items-center">
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold",
                  done && !bad && "border-primary bg-primary text-primary-foreground",
                  done && bad && "border-destructive bg-destructive text-white",
                  isCurrent && !done && "border-primary text-primary ring-4 ring-primary/15",
                  !done && !isCurrent && "text-muted-foreground",
                )}
              >
                {done ? bad ? <X className="size-3" /> : <Check className="size-3" /> : i + 1}
              </span>
              {i < 3 && <span className={cn("ml-1 h-px flex-1", i < current ? "bg-primary" : "bg-border")} />}
            </div>
            <p className={cn("mt-1.5 break-words text-[11px] leading-tight", isCurrent ? "font-medium" : "text-muted-foreground")}>{t(s)}</p>
          </li>
        );
      })}
    </ol>
  );
}

function InterviewBlock({
  view,
  choice,
  locale,
  onView,
}: {
  view: ApplicationView;
  choice: ChoiceView;
  locale: string;
  onView: (v: ApplicationView) => void;
}) {
  const t = useTranslations("apply.interview");
  const errText = useErrorText();
  const [pending, start] = useTransition();
  const [changing, setChanging] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const b = choice.booking;
  const base = { ref: view.ref, email: view.email, departmentId: choice.departmentId, locale };

  const handle = (r: ViewResult, okMsg: string) => {
    if (r.ok) {
      onView(r.view);
      setChanging(false);
      setConfirmCancel(false);
      toast.success(okMsg);
      return;
    }
    toast.error(errText(r.code, r.retryAfterSec));
    if (r.code === "slotTaken" || r.code === "alreadyBooked") {
      refreshView({ ref: view.ref, email: view.email, locale }).then((x) => x.ok && onView(x.view));
    }
  };

  if (b && !changing) {
    return (
      <div className="rounded-2xl border bg-muted/40 p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Check className="size-4 text-primary" /> {t("booked")}
        </p>
        <p className="mt-2 text-sm first-letter:capitalize">{formatWhen(b.startsAt, locale)}</p>
        {b.meetUrl && (
          <Button asChild size="sm" className="mt-3">
            <a href={b.meetUrl} target="_blank" rel="noopener noreferrer">
              <Video /> {t("joinMeeting")} <ExternalLink />
            </a>
          </Button>
        )}
        <p className="mt-3 text-xs text-muted-foreground">{b.canChange ? t("changeNote") : t("lockedNote")}</p>
        {b.canChange &&
          (confirmCancel ? (
            <div className="mt-3 space-y-3" role="alert">
              <p className="text-sm">{t("confirmCancel")}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={pending}
                  onClick={() => start(async () => handle(await cancelSlot(base), t("cancelled")))}
                >
                  {pending ? (
                    <>
                      <Spinner /> {t("cancelling")}
                    </>
                  ) : (
                    t("cancel")
                  )}
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setConfirmCancel(false)}>
                  {t("keep")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setChanging(true)}>
                {t("change")}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmCancel(true)}>
                {t("cancel")}
              </Button>
            </div>
          ))}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <SlotPicker
        slots={choice.slots}
        locale={locale}
        pending={pending}
        onBook={(slotId) => start(async () => handle(await bookSlot({ ...base, slotId }), t("bookedOk")))}
      />
      {changing && (
        <Button type="button" variant="ghost" size="sm" className="mt-3" onClick={() => setChanging(false)}>
          {t("keep")}
        </Button>
      )}
    </div>
  );
}

function ChoiceCard({
  view,
  choice,
  locale,
  onView,
}: {
  view: ApplicationView;
  choice: ChoiceView;
  locale: string;
  onView: (v: ApplicationView) => void;
}) {
  const t = useTranslations("apply.status");
  return (
    <li className="surface min-w-0 space-y-5 p-5 sm:p-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="eyebrow">{t("choice", { n: choice.preference })}</p>
          <h3 className="mt-1 break-words text-lg font-semibold tracking-tight">{choice.name}</h3>
        </div>
        <span
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium",
            choice.status === "accepted" && "border-primary/30 bg-primary/10 text-primary",
            choice.status === "rejected" && "border-destructive/30 bg-destructive/10 text-destructive",
          )}
        >
          {t(`label.${choice.status}`)}
        </span>
      </div>
      <Roadmap status={choice.status} />
      <p className="text-sm text-muted-foreground">{t(`hint.${choice.status}`)}</p>
      {choice.status === "interview" && <InterviewBlock view={view} choice={choice} locale={locale} onView={onView} />}
    </li>
  );
}

export function StatusPanel({
  view,
  locale,
  onView,
  onReset,
}: {
  view: ApplicationView;
  locale: string;
  onView: (v: ApplicationView) => void;
  onReset: () => void;
}) {
  const t = useTranslations("apply.status");
  const [pending, start] = useTransition();
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "pt-PT", { dateStyle: "long", timeZone: "Europe/Lisbon" }).format(new Date(view.createdAt));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="break-words text-2xl font-semibold tracking-tight">{t("title", { name: view.name.split(" ")[0] })}</h2>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {t("ref", { ref: view.ref })} · {t("submitted", { date })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await refreshView({ ref: view.ref, email: view.email, locale });
                if (r.ok) onView(r.view);
              })
            }
          >
            {pending ? <Spinner /> : <RefreshCw />} {t("refresh")}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            {t("lookupAnother")}
          </Button>
        </div>
      </div>
      {view.archived && <p className="rounded-2xl border bg-muted/50 p-4 text-sm text-muted-foreground">{t("archived")}</p>}
      <ul className="space-y-4">
        {view.choices.map((c) => (
          <ChoiceCard key={c.departmentId} view={view} choice={c} locale={locale} onView={onView} />
        ))}
      </ul>
    </div>
  );
}
