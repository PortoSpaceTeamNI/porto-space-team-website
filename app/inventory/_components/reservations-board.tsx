"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ReservationRow } from "@/lib/inventory/queries";
import { ReservationsList } from "./reservations-list";
import { EmptyState, Section } from "./states";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Todas as reservas por cumprir: as que estão a decorrer e as marcadas para mais tarde. */
export function ReservationsBoard({ reservations, me }: { reservations: ReservationRow[]; me: string }) {
  const [q, setQ] = useState("");
  const [mine, setMine] = useState(false);
  const shown = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    return reservations.filter((r) => {
      if (mine && r.userId !== me) return false;
      const text = fold([r.item?.name, r.item?.code, r.item?.where, r.label, r.note, r.userName].filter(Boolean).join(" "));
      return words.every((w) => text.includes(w));
    });
  }, [reservations, q, mine, me]);
  const now = shown.filter((r) => !r.upcoming);
  const later = shown.filter((r) => r.upcoming);

  if (reservations.length === 0)
    return (
      <EmptyState
        title="Não há nada reservado"
        description="Para reservar, abre um artigo e carrega em «Reservar» no lote ou na unidade que queres."
        action={<Button asChild className="h-11"><Link href="/inventory/items">Ver artigos</Link></Button>}
      />
    );
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Artigo, pessoa, departamento…" aria-label="Pesquisar reservas" className="h-11 text-base sm:max-w-sm md:text-sm" />
        <div className="flex items-center gap-3">
          <Switch id="res-mine" checked={mine} onCheckedChange={setMine} />
          <Label htmlFor="res-mine" className="min-h-11 items-center">Só as minhas</Label>
        </div>
      </div>
      {shown.length === 0 && <EmptyState title="Nenhuma reserva encontrada" description="Muda a pesquisa ou mostra as de toda a gente." />}
      {now.length > 0 && (
        <Section title={`A decorrer (${now.length})`}>
          <ReservationsList reservations={now} />
        </Section>
      )}
      {later.length > 0 && (
        <Section title={`Próximas (${later.length})`}>
          <ReservationsList reservations={later} />
        </Section>
      )}
    </div>
  );
}
