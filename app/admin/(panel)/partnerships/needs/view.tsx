"use client";

import { Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { deleteNeed } from "../../../_actions/partnerships";
import { ConfirmDialog } from "../../../_components/confirm-dialog";
import { EmptyState } from "../../../_components/page-header";
import { dateFmt } from "../../../_lib/labels";
import { useAction } from "../../../_components/use-action";
import { NEED_STATUSES, NEED_STATUS_LABEL, NEED_STATUS_STYLE, PRIORITIES, PRIORITY_LABEL, PRIORITY_STYLE, SUPPORT_LABEL, eur, type NeedRow } from "../constants";
import { Pick, usePartnerships } from "../provider";
import { CompanyLink } from "../shared";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const RANK = { critical: 0, high: 1, medium: 2, low: 3 } as Record<string, number>;

export function NeedsView({ items, projects = [] }: { items: NeedRow[]; projects?: { id: string; nome: string }[] }) {
  const { canWrite, openNeed } = usePartnerships();
  const { run } = useAction();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [priority, setPriority] = useState<string | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const areas = useMemo(() => Array.from(new Set(items.map((n) => n.area).filter((a): a is string => !!a))).sort(), [items]);

  const list = useMemo(() => {
    const n = norm(q.trim());
    return items
      .filter((x) => (!status || x.status === status) && (!priority || x.priority === priority) && (!area || x.area === area) && (!n || norm(`${x.title} ${x.description ?? ""} ${x.area ?? ""} ${x.project ?? ""} ${x.notes ?? ""}`).includes(n)))
      .sort((a, b) => Number(a.status === "covered") - Number(b.status === "covered") || (RANK[a.priority] ?? 2) - (RANK[b.priority] ?? 2));
  }, [items, q, status, priority, area]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Pesquisar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pesquisar" />
        </div>
        <div className="w-40"><Pick value={status} onChange={setStatus} allowNone placeholder="Todos os estados" options={NEED_STATUSES.map((v) => ({ value: v, label: NEED_STATUS_LABEL[v] }))} /></div>
        <div className="w-40"><Pick value={priority} onChange={setPriority} allowNone placeholder="Qualquer prioridade" options={PRIORITIES.map((v) => ({ value: v, label: PRIORITY_LABEL[v] }))} /></div>
        {areas.length > 0 && <div className="w-44"><Pick value={area} onChange={setArea} allowNone placeholder="Todas as áreas" options={areas.map((a) => ({ value: a, label: a }))} /></div>}
        {canWrite && <Button className="ml-auto" onClick={() => openNeed()}><Plus /> Nova necessidade</Button>}
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Package} title="Sem necessidades" description="Regista o que a equipa precisa para ligar a possíveis parceiros." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((n) => (
            <li key={n.id} className={cn("flex flex-col gap-2 rounded-xl border bg-card p-4", n.status === "covered" && "opacity-70")}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium leading-snug">{n.number != null && <span className="mr-1.5 text-xs font-normal tabular-nums text-muted-foreground">#{n.number}</span>}{n.title}</h3>
                {canWrite && (
                  <div className="-mr-2 -mt-1 flex shrink-0">
                    <Button size="icon" variant="ghost" className="size-8" aria-label="Editar" onClick={() => openNeed(n)}><Pencil /></Button>
                    <ConfirmDialog
                      destructive
                      title="Apagar esta necessidade?"
                      confirmLabel="Apagar"
                      onConfirm={() => run(() => deleteNeed(n.id), "Necessidade apagada")}
                      trigger={<Button size="icon" variant="ghost" className="size-8" aria-label="Apagar"><Trash2 /></Button>}
                    />
                  </div>
                )}
              </div>
              {n.description && <p className="line-clamp-4 whitespace-pre-wrap text-sm text-muted-foreground">{n.description}</p>}
              {(n.quantity || n.estimatedCents || n.requestedBy || n.dueAt) && (
                <p className="text-xs text-muted-foreground">
                  {[n.quantity ? `Qtd. ${n.quantity}` : null, n.estimatedCents ? `≈ ${eur(n.estimatedCents)}` : null, n.requestedBy ? `Pedido por ${n.requestedBy}` : null, n.dueAt ? `até ${new Date(n.dueAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}` : null].filter(Boolean).join(" · ")}
                </p>
              )}
              {n.notes && <p className="line-clamp-3 whitespace-pre-wrap text-xs text-muted-foreground">{n.notes}</p>}
              <p className="mt-auto pt-1 text-xs text-muted-foreground">{n.createdByName ? `Criada por ${n.createdByName} · ${dateFmt(n.createdAt)}` : `Criada em ${dateFmt(n.createdAt)}`}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className={cn("border-0", NEED_STATUS_STYLE[n.status as keyof typeof NEED_STATUS_STYLE])}>{NEED_STATUS_LABEL[n.status as keyof typeof NEED_STATUS_LABEL] ?? n.status}</Badge>
                <Badge className={cn("border-0", PRIORITY_STYLE[n.priority as keyof typeof PRIORITY_STYLE])}>{PRIORITY_LABEL[n.priority as keyof typeof PRIORITY_LABEL] ?? n.priority}</Badge>
                {n.area && <Badge variant="outline" className="font-normal">{n.area}</Badge>}
                {n.project && <Badge variant="secondary" className="font-normal">{projects.find((p) => p.id === n.project)?.nome ?? n.project}</Badge>}
                {n.supportKind && <Badge variant="secondary" className="font-normal">{SUPPORT_LABEL[n.supportKind] ?? n.supportKind}</Badge>}
                {n.companyId && <span className="text-xs text-muted-foreground">· <CompanyLink id={n.companyId} className="text-xs" /></span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
