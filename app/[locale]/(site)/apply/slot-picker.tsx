"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { dayKey, formatDayParts, formatLongDay, formatTime, type SlotDTO } from "@/lib/applications-shared";
import { cn } from "@/lib/utils";

/**
 * Seletor de horários: faixa de dias com scroll horizontal + lista de horas do dia
 * escolhido (hora de Lisboa). Sem alturas fixas; a faixa faz scroll dentro do
 * seu próprio contentor (min-w-0), por isso nunca alarga a página em 360px.
 */
export function SlotPicker({
  slots,
  locale,
  pending,
  onBook,
}: {
  slots: SlotDTO[];
  locale: string;
  pending: boolean;
  onBook: (slotId: string) => void;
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

  if (days.length === 0) {
    return <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">{t("noSlots")}</p>;
  }

  const activeKey = days.some((d) => d.key === dayChoice) ? dayChoice! : days[0].key;
  const active = days.find((d) => d.key === activeKey)!;
  const chosen = active.list.find((s) => s.id === slotChoice) ?? null;

  return (
    <div className="min-w-0 space-y-5">
      <div className="min-w-0">
        <p id="day-label" className="mb-2 text-xs font-medium text-muted-foreground">
          {t("pickDay")}
        </p>
        <div role="group" aria-labelledby="day-label" className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
          {days.map(({ key, list }) => {
            const p = formatDayParts(list[0].startsAt, locale);
            const on = key === activeKey;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setDayChoice(key);
                  setSlotChoice(null);
                }}
                className={cn(
                  "flex w-16 shrink-0 snap-start flex-col items-center rounded-2xl border px-2 py-2.5 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                )}
              >
                <span className="text-[11px] uppercase tracking-wide opacity-80">{p.weekday}</span>
                <span className="text-xl font-semibold leading-tight">{p.day}</span>
                <span className="text-[11px] opacity-80">{p.month}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          {t("pickTime")} · <span className="capitalize">{formatLongDay(active.list[0].startsAt, locale)}</span>
        </p>
        <div role="group" aria-label={t("pickTime")} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {active.list.map((s) => {
            const on = s.id === slotChoice;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => setSlotChoice(s.id)}
                className={cn(
                  "h-11 rounded-xl border font-mono text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                )}
              >
                {formatTime(s.startsAt, locale)}
              </button>
            );
          })}
        </div>
      </div>

      <Button type="button" disabled={!chosen || pending} onClick={() => chosen && onBook(chosen.id)} className="w-full sm:w-auto">
        {pending ? (
          <>
            <Spinner /> {t("booking")}
          </>
        ) : (
          t("book", { time: chosen ? formatTime(chosen.startsAt, locale) : "…" })
        )}
      </Button>
    </div>
  );
}
