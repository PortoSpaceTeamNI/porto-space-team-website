"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, Clock, Globe, RefreshCw, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { dayKey, formatDayParts, formatLongDay, formatTime, type SlotDTO } from "@/lib/applications-shared";
import { lisbonOffsetMs } from "@/lib/interviews/lisbon-time";
import { canChangeBooking } from "@/lib/interviews/rules";
import { cn } from "@/lib/utils";

/** "UTC+1" / "UTC+0" — o fuso de Lisboa no instante do horário. */
function lisbonUtcLabel(iso: string) {
  const h = lisbonOffsetMs(new Date(iso).getTime()) / 3_600_000;
  return `UTC${h >= 0 ? "+" : "−"}${Math.abs(h)}`;
}

/** Se o fuso do dispositivo for diferente do de Lisboa, devolve a hora local para ajudar. */
function deviceTime(iso: string, locale: string): { zone: string; time: string } | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const d = new Date(iso);
    const f = (tz?: string) =>
      new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "pt-PT", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d);
    const local = f();
    return local === f("Europe/Lisbon") ? null : { zone, time: local };
  } catch {
    return null;
  }
}

const minutesBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60_000);

/**
 * Seletor de horários em 2 passos: (1) dia + hora, (2) confirmação.
 * Horas sempre em Lisboa, com nota visível do fuso. Radiogroups com setas do teclado.
 * Sem alturas fixas; a faixa de dias faz scroll no seu próprio contentor (min-w-0).
 */
export function SlotPicker({
  slots,
  locale,
  pending,
  error,
  onBook,
  onRefresh,
  refreshing,
}: {
  slots: SlotDTO[];
  locale: string;
  pending: boolean;
  error?: string | null;
  onBook: (slotId: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const t = useTranslations("apply.interview");

  const days = useMemo(() => {
    const map = new Map<string, SlotDTO[]>();
    for (const s of slots) {
      const k = dayKey(s.startsAt);
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()].map(([key, list]) => ({ key, list }));
  }, [slots]);

  const [dayChoice, setDayChoice] = useState<string | null>(null);
  const [slotChoice, setSlotChoice] = useState<string | null>(null);
  const [step, setStep] = useState<"pick" | "confirm">("pick");
  const confirmRef = useRef<HTMLDivElement>(null);

  const activeKey = days.some((d) => d.key === dayChoice) ? dayChoice! : days[0]?.key;
  const active = days.find((d) => d.key === activeKey);
  const chosen = slots.find((s) => s.id === slotChoice) ?? null;
  const inConfirm = step === "confirm" && !!chosen;

  useEffect(() => {
    if (inConfirm) confirmRef.current?.focus();
  }, [inConfirm]);

  // roving focus com setas dentro de um radiogroup
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next].focus();
    items[next].click();
  };

  if (!active) {
    return (
      <div className="rounded-2xl border border-dashed p-6 text-center" role="status">
        <CalendarDays className="mx-auto size-6 text-muted-foreground" aria-hidden />
        <p className="mt-3 font-medium">{t("emptyTitle")}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{t("noSlots")}</p>
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? <Spinner /> : <RefreshCw />} {t("checkAgain")}
        </Button>
      </div>
    );
  }

  const tz = lisbonUtcLabel(chosen?.startsAt ?? active.list[0].startsAt);

  if (inConfirm && chosen) {
    const dev = deviceTime(chosen.startsAt, locale);
    const locked = !canChangeBooking(new Date(chosen.startsAt));
    return (
      <div className="min-w-0 space-y-4">
        <div ref={confirmRef} tabIndex={-1} className="rounded-2xl border border-primary/40 bg-primary/5 p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
          <p className="eyebrow">{t("confirmTitle")}</p>
          <p className="mt-2 text-lg font-semibold tracking-tight first-letter:capitalize">{formatLongDay(chosen.startsAt, locale)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Clock className="size-4 text-primary" aria-hidden />
              {formatTime(chosen.startsAt, locale)}–{formatTime(chosen.endsAt, locale)}
            </span>
            <span className="text-muted-foreground">{t("minutes", { n: minutesBetween(chosen.startsAt, chosen.endsAt) })}</span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
            <Globe className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {t("tzNote", { tz })}
            {dev && <span> · {t("deviceTime", { time: dev.time, zone: dev.zone })}</span>}
          </p>
        </div>
        {locked && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="note">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden /> {t("lockedWarning")}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={pending} onClick={() => onBook(chosen.id)}>
            {pending ? (
              <>
                <Spinner /> {t("booking")}
              </>
            ) : (
              t("confirm")
            )}
          </Button>
          <Button type="button" variant="outline" disabled={pending} onClick={() => setStep("pick")}>
            {t("back")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t("cutoffExplain")}</p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="min-w-0">
        <p id="day-label" className="mb-2 flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
          <span>{t("pickDay")}</span>
          <span>{t("slotsCount", { count: slots.length })}</span>
        </p>
        <div
          role="radiogroup"
          aria-labelledby="day-label"
          onKeyDown={arrows}
          className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2"
        >
          {days.map(({ key, list }) => {
            const p = formatDayParts(list[0].startsAt, locale);
            const on = key === activeKey;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                aria-label={`${formatLongDay(list[0].startsAt, locale)} · ${t("slotsCount", { count: list.length })}`}
                onClick={() => {
                  setDayChoice(key);
                  setSlotChoice(null);
                }}
                className={cn(
                  "flex w-[4.5rem] shrink-0 snap-start flex-col items-center rounded-2xl border px-2 py-2.5 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card hover:bg-muted",
                )}
              >
                <span className="text-[11px] uppercase tracking-wide opacity-80">{p.weekday}</span>
                <span className="text-xl font-semibold leading-tight tabular-nums">{p.day}</span>
                <span className="text-[11px] opacity-80">{p.month}</span>
                <span className={cn("mt-1 rounded-full px-1.5 text-[10px] tabular-nums", on ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground")}>{list.length}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p id="time-label" className="mb-2 text-xs font-medium text-muted-foreground">
          {t("pickTime")} · <span className="capitalize">{formatLongDay(active.list[0].startsAt, locale)}</span>
        </p>
        <div role="radiogroup" aria-labelledby="time-label" onKeyDown={arrows} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {active.list.map((s, i) => {
            const on = s.id === slotChoice;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on || (!slotChoice && i === 0) ? 0 : -1}
                onClick={() => setSlotChoice(s.id)}
                className={cn(
                  "h-11 rounded-xl border font-mono text-sm tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card hover:bg-muted",
                )}
              >
                {formatTime(s.startsAt, locale)}
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
          <Globe className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {t("tzNote", { tz })}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="button" disabled={!chosen} onClick={() => setStep("confirm")} className="w-full sm:w-auto">
        {chosen ? t("continueAt", { time: formatTime(chosen.startsAt, locale) }) : t("selectATime")}
      </Button>
    </div>
  );
}
