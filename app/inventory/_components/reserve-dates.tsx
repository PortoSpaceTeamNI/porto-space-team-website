"use client";

import { Input } from "@/components/ui/input";
import { FormRow } from "./action-sheet";
import { dayInLisbon } from "./format";

export type ReserveDatesValue = { startsOn: string; until: string };
export const NO_DATES: ReserveDatesValue = { startsOn: "", until: "" };

/** Datas de uma reserva, ambas opcionais. */
export function ReserveDates({ value, onChange }: { value: ReserveDatesValue; onChange: (v: ReserveDatesValue) => void }) {
  const today = dayInLisbon();
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-3">
        <FormRow label="De" htmlFor="res-from">
          <Input
            id="res-from"
            type="date"
            min={today}
            value={value.startsOn}
            // mudar o início para depois do fim limpa o fim
            onChange={(e) => onChange({ startsOn: e.target.value, until: value.until && value.until < e.target.value ? "" : value.until })}
            className="h-11"
          />
        </FormRow>
        <FormRow label="Até" htmlFor="res-until">
          <Input id="res-until" type="date" min={value.startsOn || today} value={value.until} onChange={(e) => onChange({ ...value, until: e.target.value })} className="h-11" />
        </FormRow>
      </div>
      <p className="text-xs text-muted-foreground">Sem início, começa já. Sem fim, fica reservado até alguém libertar.</p>
    </div>
  );
}
