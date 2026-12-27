"use client";

import { ArrowRightLeft, CalendarDays } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { lisbonToday } from "@/lib/interviews/lisbon-time";
import { cn } from "@/lib/utils";
import { setCompanyStage } from "../../../_actions/partnerships";
import { dateFmt } from "../../../_lib/labels";
import { STAGES, STAGE_DOT, STAGE_LABEL, eur, isOverdue, type CompanyRow, type Stage } from "../constants";
import { usePartnerships } from "../provider";
import { DropdownMenuItem, MoreMenu } from "../shared";

export function PipelineBoard({ items }: { items: CompanyRow[] }) {
  const { canWrite, userName } = usePartnerships();
  const router = useRouter();
  const [local, setLocal] = useState(items);
  const [seen, setSeen] = useState(items);
  if (seen !== items) {
    setSeen(items);
    setLocal(items);
  }
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const today = lisbonToday();

  async function move(id: string, stage: Stage) {
    const cur = local.find((c) => c.id === id);
    if (!cur || cur.stage === stage) return;
    const prev = local;
    setLocal(local.map((c) => (c.id === id ? { ...c, stage } : c)));
    const r = await setCompanyStage(id, stage).catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
    if (!r.ok) {
      toast.error(r.error);
      setLocal(prev);
    } else {
      toast.success(`${cur.name} → ${STAGE_LABEL[stage]}`);
      router.refresh();
    }
  }

  return (
    <div className="-mx-4 snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <div className="grid min-w-max grid-cols-6 gap-3 lg:min-w-0 [&>*]:w-64 [&>*]:snap-start lg:[&>*]:w-auto">
        {STAGES.map((s) => {
          const col = local.filter((c) => c.stage === s);
          const total = col.reduce((a, c) => a + (c.valueCents ?? 0), 0);
          return (
            <section
              key={s}
              aria-label={STAGE_LABEL[s]}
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
              className={cn("flex min-h-64 flex-col rounded-xl border bg-muted/30 p-2 transition-colors", over === s && "border-primary bg-primary/5")}
            >
              <header className="mb-2 px-1.5 pt-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className={cn("size-2 rounded-full", STAGE_DOT[s])} />
                  {STAGE_LABEL[s]}
                  <span className="ml-auto rounded-full bg-background px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">{col.length}</span>
                </div>
                <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{eur(total)}</p>
              </header>
              <ul className="flex flex-1 flex-col gap-2">
                {col.map((c) => {
                  // com apoios, a fase deriva deles: muda-se no separador do projeto
                  const movable = canWrite && !c.supports?.length;
                  const owners = Array.from(new Set((c.supports ?? []).map((x) => x.ownerName).filter(Boolean)));
                  return (
                  <li
                    key={c.id}
                    draggable={movable}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", c.id);
                      setDragId(c.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOver(null);
                    }}
                    className={cn("rounded-lg border bg-card p-3 shadow-xs", movable && "cursor-grab active:cursor-grabbing", dragId === c.id && "opacity-40")}
                  >
                    <div className="flex items-start gap-1">
                      <Link href={`/admin/partnerships/companies/${c.id}`} className="min-w-0 flex-1 text-sm font-medium leading-snug hover:text-primary hover:underline">{c.name}</Link>
                      {movable && (
                        <MoreMenu>
                          {STAGES.filter((x) => x !== s).map((x) => (
                            <DropdownMenuItem key={x} onSelect={() => void move(c.id, x)}><ArrowRightLeft /> Mover para {STAGE_LABEL[x]}</DropdownMenuItem>
                          ))}
                        </MoreMenu>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="truncate">{c.ownerId ? userName(c.ownerId) : (c.ownerName ?? owners.join(", ")) || "Sem responsável"}</span>
                      {c.valueCents != null && <span className="tabular-nums">{eur(c.valueCents)}</span>}
                    </div>
                    {c.nextStepAt && (
                      <p className={cn("mt-1.5 flex items-center gap-1 text-xs text-muted-foreground", isOverdue(c.nextStepAt, today) && "text-destructive")}>
                        <CalendarDays className="size-3" /> {dateFmt(c.nextStepAt)}
                      </p>
                    )}
                  </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
