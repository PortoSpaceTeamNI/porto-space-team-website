"use client";

import { ArrowRightLeft, CalendarDays } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { lisbonToday } from "@/lib/interviews/lisbon-time";
import { cn } from "@/lib/utils";
import { setSponsorshipPhase } from "../../../_actions/partnerships";
import { dateFmt } from "../../../_lib/labels";
import { PHASES, PHASE_LABEL, PHASE_STYLE, TIER_LABEL, eur, isOverdue } from "../constants";
import type { ProjectCard } from "../data";
import { usePartnerships } from "../provider";
import { DropdownMenuItem, MoreMenu } from "../shared";

type Phase = (typeof PHASES)[number];

/** Pipeline de um projeto: cada cartão é o apoio de uma empresa a esse projeto. */
export function ProjectBoard({ items }: { items: ProjectCard[] }) {
  const { canWrite } = usePartnerships();
  const router = useRouter();
  const [local, setLocal] = useState(items);
  const [seen, setSeen] = useState(items);
  if (seen !== items) {
    setSeen(items);
    setLocal(items);
  }
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Phase | null>(null);
  const today = lisbonToday();

  async function move(id: string, phase: Phase) {
    const cur = local.find((c) => c.id === id);
    if (!cur || cur.phase === phase) return;
    const from = cur.phase;
    const place = (p: string) => setLocal((l) => l.map((c) => (c.id === id ? { ...c, phase: p } : c)));
    place(phase);
    const r = await setSponsorshipPhase(id, phase).catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
    if (!r.ok) {
      toast.error(r.error);
      place(from);
    } else {
      toast.success(`${cur.companyName} → ${PHASE_LABEL[phase]}`);
      router.refresh();
    }
  }

  return (
    <div className="-mx-4 snap-x overflow-x-auto overscroll-x-contain px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <div className="flex min-w-max gap-3">
        {PHASES.map((s) => {
          const col = local.filter((c) => c.phase === s);
          const total = col.reduce((a, c) => a + c.guaranteedCents, 0);
          return (
            <section
              key={s}
              aria-label={PHASE_LABEL[s]}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                setOver(s);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === s ? null : o));
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId) void move(dragId, s);
                setDragId(null);
                setOver(null);
              }}
              className={cn("flex min-h-64 w-60 snap-start flex-col rounded-xl border bg-muted/30 p-2 transition-colors", over === s && "border-primary bg-primary/5")}
            >
              <header className="mb-2 px-1.5 pt-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs", PHASE_STYLE[s])}>{PHASE_LABEL[s]}</span>
                  <span className="ml-auto rounded-full bg-background px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">{col.length}</span>
                </div>
                {total > 0 && <p className="mt-1 text-xs tabular-nums text-muted-foreground">{eur(total)}</p>}
              </header>
              <ul className="flex flex-1 flex-col gap-2">
                {col.map((c) => (
                  <li
                    key={c.id}
                    draggable={canWrite}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", c.id);
                      setDragId(c.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOver(null);
                    }}
                    className={cn("rounded-lg border bg-card p-3 shadow-xs", canWrite && "cursor-grab active:cursor-grabbing", dragId === c.id && "opacity-40")}
                  >
                    <div className="flex items-start gap-1">
                      <Link href={`/admin/partnerships/companies/${c.companyId}`} className="min-w-0 flex-1 text-sm font-medium leading-snug hover:text-primary hover:underline">{c.companyName}</Link>
                      {canWrite && (
                        <MoreMenu>
                          {PHASES.filter((x) => x !== s).map((x) => (
                            <DropdownMenuItem key={x} onSelect={() => void move(c.id, x)}><ArrowRightLeft /> Mover para {PHASE_LABEL[x]}</DropdownMenuItem>
                          ))}
                        </MoreMenu>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{[c.ownerName ?? "Sem responsável", c.tier ? (TIER_LABEL[c.tier] ?? c.tier) : null].filter(Boolean).join(" · ")}</p>
                    {c.nextStep && <p className="mt-1 line-clamp-2 text-xs">{c.nextStep}</p>}
                    {c.nextStepAt && (
                      <p className={cn("mt-1 flex items-center gap-1 text-xs text-muted-foreground", isOverdue(c.nextStepAt, today) && "text-destructive")}>
                        <CalendarDays className="size-3" /> {dateFmt(c.nextStepAt)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
