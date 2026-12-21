"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { lisbonDayKey, lisbonTimeOfDay } from "@/lib/interviews/lisbon-time";
import { saveCommunication, saveCompany, saveNeed, saveTask, type CommInput, type CompanyInput, type NeedInput } from "../../_actions/partnerships";
import { FormDialog } from "../../_components/form-dialog";
import { useAction } from "../../_components/use-action";
import {
  CHANNELS, CHANNEL_LABEL, DIRECTIONS, DIRECTION_LABEL, KINDS, KIND_LABEL, NEED_STATUSES, NEED_STATUS_LABEL,
  PRIORITIES, PRIORITY_LABEL, STAGES, STAGE_LABEL, dayOf,
  type CommRow, type CompanyOpt, type CompanyRow, type NeedRow, type TaskRow, type UserOpt,
} from "./constants";

type Ctx = {
  canWrite: boolean;
  meId: string;
  users: UserOpt[];
  companies: CompanyOpt[];
  userName: (id: string | null | undefined) => string;
  companyName: (id: string | null | undefined) => string;
  openCompany: (c?: Partial<CompanyRow>) => void;
  openTask: (t?: Partial<TaskRow>) => void;
  openComm: (c?: Partial<CommRow>) => void;
  openNeed: (n?: Partial<NeedRow>) => void;
};
const PCtx = createContext<Ctx | null>(null);
export function usePartnerships() {
  const c = useContext(PCtx);
  if (!c) throw new Error("usePartnerships fora do PartnershipsProvider");
  return c;
}

const NONE = "__none";
export function Pick({
  value, onChange, options, placeholder = "—", allowNone, id,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  allowNone?: boolean;
  id?: string;
}) {
  return (
    <Select value={value ?? (allowNone ? NONE : "")} onValueChange={(v) => onChange(v === NONE ? null : v)}>
      <SelectTrigger id={id} className="w-full"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {allowNone && <SelectItem value={NONE}>{placeholder}</SelectItem>}
        {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function F({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <div className={`space-y-1.5 ${className ?? ""}`}><Label>{label}</Label>{children}</div>;
}

export function PartnershipsProvider({
  canWrite, meId, users, companies, children,
}: { canWrite: boolean; meId: string; users: UserOpt[]; companies: CompanyOpt[]; children: React.ReactNode }) {
  const [company, setCompany] = useState<Partial<CompanyRow> | null>(null);
  const [task, setTask] = useState<Partial<TaskRow> | null>(null);
  const [comm, setComm] = useState<Partial<CommRow> | null>(null);
  const [need, setNeed] = useState<Partial<NeedRow> | null>(null);

  const userName = useCallback((id: string | null | undefined) => users.find((u) => u.id === id)?.name ?? "—", [users]);
  const companyName = useCallback((id: string | null | undefined) => companies.find((c) => c.id === id)?.name ?? "—", [companies]);

  const value = useMemo<Ctx>(
    () => ({
      canWrite, meId, users, companies, userName, companyName,
      openCompany: (c) => canWrite && setCompany(c ?? {}),
      openTask: (t) => canWrite && setTask(t ?? {}),
      openComm: (c) => canWrite && setComm(c ?? {}),
      openNeed: (n) => canWrite && setNeed(n ?? {}),
    }),
    [canWrite, meId, users, companies, userName, companyName],
  );

  return (
    <PCtx.Provider value={value}>
      {children}
      {canWrite && company && <CompanyDialog key={company.id ?? "new"} init={company} onClose={() => setCompany(null)} />}
      {canWrite && task && <TaskDialog key={task.id ?? "new"} init={task} onClose={() => setTask(null)} />}
      {canWrite && comm && <CommDialog key={comm.id ?? "new"} init={comm} onClose={() => setComm(null)} />}
      {canWrite && need && <NeedDialog key={need.id ?? "new"} init={need} onClose={() => setNeed(null)} />}
    </PCtx.Provider>
  );
}

const opts = <T extends string>(list: readonly T[], labels: Record<T, string>) => list.map((v) => ({ value: v, label: labels[v] }));

function CompanyDialog({ init, onClose }: { init: Partial<CompanyRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const { users, meId } = usePartnerships();
  const [f, setF] = useState({
    name: init.name ?? "",
    kind: init.kind ?? "company",
    stage: init.stage ?? "prospect",
    sector: init.sector ?? "",
    website: init.website ?? "",
    contactName: init.contactName ?? "",
    contactEmail: init.contactEmail ?? "",
    contactPhone: init.contactPhone ?? "",
    ownerId: (init.id ? init.ownerId : (init.ownerId ?? meId)) ?? null,
    nextStep: init.nextStep ?? "",
    nextStepAt: dayOf(init.nextStepAt),
    value: init.valueCents != null ? String(init.valueCents / 100) : "",
    season: init.season ?? "2026/27",
    notes: init.notes ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  return (
    <FormDialog
      wide
      open
      onClose={onClose}
      pending={pending}
      title={init.id ? "Editar empresa" : "Nova empresa"}
      onSubmit={() =>
        run(
          () => saveCompany({ id: init.id, ...f, valueEuros: num(f.value) } as CompanyInput),
          init.id ? "Empresa atualizada" : "Empresa criada",
          onClose,
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Nome" className="sm:col-span-2"><Input value={f.name} onChange={(e) => set("name", e.target.value)} autoFocus required maxLength={160} /></F>
        <F label="Tipo"><Pick value={f.kind} onChange={(v) => set("kind", v ?? "company")} options={opts(KINDS, KIND_LABEL)} /></F>
        <F label="Estado"><Pick value={f.stage} onChange={(v) => set("stage", v ?? "prospect")} options={opts(STAGES, STAGE_LABEL)} /></F>
        <F label="Setor"><Input value={f.sector} onChange={(e) => set("sector", e.target.value)} /></F>
        <F label="Website"><Input value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="empresa.pt" /></F>
        <F label="Contacto (nome)"><Input value={f.contactName} onChange={(e) => set("contactName", e.target.value)} /></F>
        <F label="Email"><Input type="email" value={f.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} /></F>
        <F label="Telefone"><Input value={f.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} /></F>
        <F label="Responsável">
          <Pick value={f.ownerId} onChange={(v) => set("ownerId", v)} allowNone placeholder="Sem responsável" options={users.map((u) => ({ value: u.id, label: u.name }))} />
        </F>
        <F label="Próximo passo"><Input value={f.nextStep} onChange={(e) => set("nextStep", e.target.value)} /></F>
        <F label="Data do próximo passo"><Input type="date" value={f.nextStepAt} onChange={(e) => set("nextStepAt", e.target.value)} /></F>
        <F label="Valor (€)"><Input inputMode="decimal" value={f.value} onChange={(e) => set("value", e.target.value)} placeholder="0" /></F>
        <F label="Época"><Input value={f.season} onChange={(e) => set("season", e.target.value)} placeholder="2026/27" /></F>
        <F label="Notas" className="sm:col-span-2"><Textarea rows={4} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></F>
      </div>
    </FormDialog>
  );
}

function TaskDialog({ init, onClose }: { init: Partial<TaskRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const { users, companies, meId } = usePartnerships();
  const [f, setF] = useState({
    title: init.title ?? "",
    companyId: init.companyId ?? null,
    assigneeId: (init.id ? init.assigneeId : (init.assigneeId ?? meId)) ?? null,
    dueAt: dayOf(init.dueAt),
  });
  return (
    <FormDialog
      open
      onClose={onClose}
      pending={pending}
      title={init.id ? "Editar tarefa" : "Nova tarefa"}
      onSubmit={() => run(() => saveTask({ id: init.id, ...f }), init.id ? "Tarefa atualizada" : "Tarefa criada", onClose)}
    >
      <F label="Tarefa"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus required maxLength={300} /></F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Empresa"><Pick value={f.companyId} onChange={(v) => setF({ ...f, companyId: v })} allowNone placeholder="Sem empresa" options={companies.map((c) => ({ value: c.id, label: c.name }))} /></F>
        <F label="Responsável"><Pick value={f.assigneeId} onChange={(v) => setF({ ...f, assigneeId: v })} allowNone placeholder="Ninguém" options={users.map((u) => ({ value: u.id, label: u.name }))} /></F>
        <F label="Data limite"><Input type="date" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} /></F>
      </div>
    </FormDialog>
  );
}

function CommDialog({ init, onClose }: { init: Partial<CommRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const { companies } = usePartnerships();
  const [f, setF] = useState(() => {
    const when = init.occurredAt ?? new Date().toISOString();
    return {
      companyId: init.companyId ?? null,
      channel: init.channel ?? "email",
      direction: init.direction ?? "out",
      summary: init.summary ?? "",
      onBehalfOf: init.onBehalfOf ?? "",
      occurredAt: `${lisbonDayKey(when)}T${lisbonTimeOfDay(when)}`,
    };
  });
  return (
    <FormDialog
      open
      onClose={onClose}
      pending={pending}
      title={init.id ? "Editar comunicação" : "Registar comunicação"}
      onSubmit={() => {
        if (!f.companyId) return run(async () => ({ ok: false as const, error: "Escolhe a empresa" }));
        run(() => saveCommunication({ id: init.id, ...f, companyId: f.companyId! } as CommInput), init.id ? "Comunicação atualizada" : "Comunicação registada", onClose);
      }}
    >
      <F label="Empresa"><Pick value={f.companyId} onChange={(v) => setF({ ...f, companyId: v })} placeholder="Escolher empresa" options={companies.map((c) => ({ value: c.id, label: c.name }))} /></F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Canal"><Pick value={f.channel} onChange={(v) => setF({ ...f, channel: v ?? "email" })} options={opts(CHANNELS, CHANNEL_LABEL)} /></F>
        <F label="Sentido"><Pick value={f.direction} onChange={(v) => setF({ ...f, direction: v ?? "out" })} options={opts(DIRECTIONS, DIRECTION_LABEL)} /></F>
        <F label="Data e hora (Lisboa)"><Input type="datetime-local" value={f.occurredAt} onChange={(e) => setF({ ...f, occurredAt: e.target.value })} required /></F>
        <F label="Em nome de (projeto/área)"><Input value={f.onBehalfOf} onChange={(e) => setF({ ...f, onBehalfOf: e.target.value })} placeholder="ex.: Invictus" /></F>
      </div>
      <F label="Resumo"><Textarea rows={5} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} required maxLength={4000} /></F>
    </FormDialog>
  );
}

function NeedDialog({ init, onClose }: { init: Partial<NeedRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const { companies } = usePartnerships();
  const [f, setF] = useState({
    title: init.title ?? "",
    description: init.description ?? "",
    area: init.area ?? "",
    priority: init.priority ?? "medium",
    status: init.status ?? "open",
    companyId: init.companyId ?? null,
  });
  return (
    <FormDialog
      open
      onClose={onClose}
      pending={pending}
      title={init.id ? "Editar necessidade" : "Nova necessidade"}
      onSubmit={() => run(() => saveNeed({ id: init.id, ...f } as NeedInput), init.id ? "Necessidade atualizada" : "Necessidade criada", onClose)}
    >
      <F label="Título"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus required maxLength={200} /></F>
      <F label="Descrição"><Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Área / projeto"><Input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} /></F>
        <F label="Empresa candidata"><Pick value={f.companyId} onChange={(v) => setF({ ...f, companyId: v })} allowNone placeholder="Nenhuma" options={companies.map((c) => ({ value: c.id, label: c.name }))} /></F>
        <F label="Prioridade"><Pick value={f.priority} onChange={(v) => setF({ ...f, priority: v ?? "medium" })} options={opts(PRIORITIES, PRIORITY_LABEL)} /></F>
        <F label="Estado"><Pick value={f.status} onChange={(v) => setF({ ...f, status: v ?? "open" })} options={opts(NEED_STATUSES, NEED_STATUS_LABEL)} /></F>
      </div>
    </FormDialog>
  );
}
