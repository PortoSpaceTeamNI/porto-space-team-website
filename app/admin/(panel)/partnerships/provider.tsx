"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { lisbonDayKey, lisbonTimeOfDay } from "@/lib/interviews/lisbon-time";
import { saveCommunication, saveCompany, saveNeed, saveTask, type CommInput, type CompanyInput, type NeedInput, type TaskInput } from "../../_actions/partnerships";
import { FormDialog } from "../../_components/form-dialog";
import { SearchPick } from "./search-pick";
import { peopleOptions, type Person } from "./people";
import { useAction } from "../../_components/use-action";
import {
  CHANNELS, CHANNEL_LABEL, DIRECTIONS, DIRECTION_LABEL, KINDS, KIND_LABEL, NEED_STATUSES, NEED_STATUS_LABEL,
  PRIORITIES, PRIORITY_LABEL, SUPPORT_LABEL, STAGES, STAGE_LABEL, dayOf,
  type CommRow, type CompanyOpt, type CompanyRow, type NeedRow, type TaskRow, type UserOpt,
} from "./constants";

type Ctx = {
  canWrite: boolean;
  meId: string;
  users: UserOpt[];
  companies: CompanyOpt[];
  /** Membros da equipa que podem ser responsáveis, já ordenados. */
  people: Person[];
  projects: { id: string; nome: string }[];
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
  canWrite, meId, users, companies, people = [], projects = [], children,
}: { canWrite: boolean; meId: string; users: UserOpt[]; companies: CompanyOpt[]; people?: Person[]; projects?: { id: string; nome: string }[]; children: React.ReactNode }) {
  const [company, setCompany] = useState<Partial<CompanyRow> | null>(null);
  const [task, setTask] = useState<Partial<TaskRow> | null>(null);
  const [comm, setComm] = useState<Partial<CommRow> | null>(null);
  const [need, setNeed] = useState<Partial<NeedRow> | null>(null);

  const userName = useCallback((id: string | null | undefined) => users.find((u) => u.id === id)?.name ?? "—", [users]);
  const companyName = useCallback((id: string | null | undefined) => companies.find((c) => c.id === id)?.name ?? "—", [companies]);

  const value = useMemo<Ctx>(
    () => ({
      canWrite, meId, users, companies, people, projects, userName, companyName,
      openCompany: (c) => canWrite && setCompany(c ?? {}),
      openTask: (t) => canWrite && setTask(t ?? {}),
      openComm: (c) => canWrite && setComm(c ?? {}),
      openNeed: (n) => canWrite && setNeed(n ?? {}),
    }),
    [canWrite, meId, users, companies, people, projects, userName, companyName],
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

/** O responsável escolhe-se pelo nome; se essa pessoa tiver conta, fica ligado à conta (e aparece-lhe em «as minhas»). */
function splitPerson(name: string | null, users: UserOpt[]) {
  const account = name ? users.find((u) => u.name.trim().toLowerCase() === name.trim().toLowerCase()) : undefined;
  return { id: account?.id ?? null, name: account ? null : name };
}

function CompanyDialog({ init, onClose }: { init: Partial<CompanyRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const { users, people, userName, meId } = usePartnerships();
  const [f, setF] = useState({
    name: init.name ?? "",
    kind: init.kind ?? "company",
    stage: init.stage ?? "prospect",
    sector: init.sector ?? "",
    website: init.website ?? "",
    contactName: init.contactName ?? "",
    contactEmail: init.contactEmail ?? "",
    contactPhone: init.contactPhone ?? "",
    owner: (init.id ? (init.ownerId ? userName(init.ownerId) : init.ownerName) : userName(meId)) ?? null,
    nextStep: init.nextStep ?? "",
    nextStepAt: dayOf(init.nextStepAt),
    value: init.valueCents != null ? String(init.valueCents / 100) : "",
    season: init.season ?? "2026/27",
    notes: init.notes ?? "",
    city: init.city ?? "",
    origin: init.origin ?? "",
    about: init.about ?? "",
    tags: (init.tags ?? []).join(", "),
  });
  // com apoios, fase/valor/próximo passo gerem-se em cada apoio; os contactos têm lista própria na ficha
  const derived = !!init.supports?.length;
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
          () => saveCompany({ id: init.id, ...f, ownerId: splitPerson(f.owner, users).id, ownerName: splitPerson(f.owner, users).name, tags: Array.from(new Set(f.tags.split(",").map((t) => t.trim()).filter(Boolean))), valueEuros: num(f.value) } as CompanyInput),
          init.id ? "Empresa atualizada" : "Empresa criada",
          onClose,
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Nome" className="sm:col-span-2"><Input value={f.name} onChange={(e) => set("name", e.target.value)} autoFocus required maxLength={160} /></F>
        <F label="Tipo"><Pick value={f.kind} onChange={(v) => set("kind", v ?? "company")} options={opts(KINDS, KIND_LABEL)} /></F>
        {!derived && <F label="Estado"><Pick value={f.stage} onChange={(v) => set("stage", v ?? "prospect")} options={opts(STAGES, STAGE_LABEL)} /></F>}
        <F label="Setor"><Input value={f.sector} onChange={(e) => set("sector", e.target.value)} /></F>
        <F label="Website"><Input value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="empresa.pt" /></F>
        <F label="Cidade / região"><Input value={f.city} onChange={(e) => set("city", e.target.value)} maxLength={120} /></F>
        <F label="Etiquetas"><Input value={f.tags} onChange={(e) => set("tags", e.target.value)} placeholder="Renovar, Sem resposta" /></F>
        <F label="Origem"><Input value={f.origin} onChange={(e) => set("origin", e.target.value)} maxLength={200} /></F>
        {!init.id && <>
        <F label="Contacto (nome)"><Input value={f.contactName} onChange={(e) => set("contactName", e.target.value)} /></F>
        <F label="Email"><Input type="email" value={f.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} /></F>
        <F label="Telefone"><Input value={f.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} /></F>
        </>}
        <F label="Responsável">
          <SearchPick value={f.owner} onChange={(v) => set("owner", v)} placeholder="Não atribuído" emptyLabel="Não atribuído" searchPlaceholder="Pesquisar membro…" options={peopleOptions(people, [...users.map((u) => u.name), f.owner])} />
        </F>
        {!derived && <>
        <F label="Próximo passo"><Input value={f.nextStep} onChange={(e) => set("nextStep", e.target.value)} /></F>
        <F label="Data do próximo passo"><Input type="date" value={f.nextStepAt} onChange={(e) => set("nextStepAt", e.target.value)} /></F>
        <F label="Valor (€)"><Input inputMode="decimal" value={f.value} onChange={(e) => set("value", e.target.value)} placeholder="0" /></F>
        </>}
        <F label="Época"><Input value={f.season} onChange={(e) => set("season", e.target.value)} placeholder="2026/27" /></F>
        <F label="Sobre / porquê" className="sm:col-span-2"><Textarea rows={3} value={f.about} onChange={(e) => set("about", e.target.value)} maxLength={4000} /></F>
        <F label="Notas" className="sm:col-span-2"><Textarea rows={4} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></F>
      </div>
    </FormDialog>
  );
}

function TaskDialog({ init, onClose }: { init: Partial<TaskRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const { users, companies, meId, people, userName } = usePartnerships();
  const initWho = (init.id ? (init.assigneeId ? userName(init.assigneeId) : init.assigneeName) : userName(init.assigneeId ?? meId)) ?? null;
  const [f, setF] = useState({
    title: init.title ?? "",
    companyId: init.companyId ?? null,
    who: initWho,
    priority: init.priority ?? "medium",
    status: init.status === "doing" ? "doing" : "todo",
    notes: init.notes ?? "",
    dueAt: dayOf(init.dueAt),
  });
  const whoOptions = peopleOptions(people, [...users.map((u) => u.name), initWho]);
  return (
    <FormDialog
      open
      onClose={onClose}
      pending={pending}
      title={init.id ? "Editar tarefa" : "Nova tarefa"}
      onSubmit={() =>
        run(
          () =>
            saveTask({
              id: init.id,
              title: f.title,
              companyId: f.companyId,
              assigneeId: splitPerson(f.who, users).id,
              assigneeName: splitPerson(f.who, users).name,
              priority: f.priority as TaskInput["priority"],
              status: f.status as TaskInput["status"],
              notes: f.notes,
              dueAt: f.dueAt,
            }),
          init.id ? "Tarefa atualizada" : "Tarefa criada",
          onClose,
        )
      }
    >
      <F label="Tarefa"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus required maxLength={300} /></F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Empresa"><Pick value={f.companyId} onChange={(v) => setF({ ...f, companyId: v })} allowNone placeholder="Sem empresa" options={companies.map((c) => ({ value: c.id, label: c.name }))} /></F>
        <F label="Responsável"><SearchPick value={f.who} onChange={(v) => setF({ ...f, who: v })} placeholder="Não atribuído" options={whoOptions} searchPlaceholder="Pesquisar membro…" /></F>
        <F label="Data limite"><Input type="date" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} /></F>
        <F label="Prioridade"><Pick value={f.priority} onChange={(v) => setF({ ...f, priority: v ?? "medium" })} options={opts(PRIORITIES, PRIORITY_LABEL)} /></F>
        <F label="Estado"><Pick value={f.status} onChange={(v) => setF({ ...f, status: v ?? "todo" })} options={[{ value: "todo", label: "Por fazer" }, { value: "doing", label: "Em curso" }]} /></F>
      </div>
      <F label="Notas"><Textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={4000} /></F>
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
  const { companies, projects, people } = usePartnerships();
  const [f, setF] = useState({
    title: init.title ?? "",
    description: init.description ?? "",
    area: init.area ?? "",
    priority: init.priority ?? "medium",
    status: init.status ?? "open",
    companyId: init.companyId ?? null,
    project: init.project ?? null,
    supportKind: init.supportKind ?? null,
    quantity: init.quantity ?? "",
    estimated: init.estimatedCents != null ? String(init.estimatedCents / 100) : "",
    dueAt: dayOf(init.dueAt),
    requestedBy: init.requestedBy ?? null,
    notes: init.notes ?? "",
  });
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      pending={pending}
      title={init.id ? "Editar necessidade" : "Nova necessidade"}
      onSubmit={() => run(() => saveNeed({ id: init.id, ...f, estimatedEuros: f.estimated.trim() === "" ? null : Number(f.estimated.replace(",", ".")) } as NeedInput), init.id ? "Necessidade atualizada" : "Necessidade criada", onClose)}
    >
      <F label="Título"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus required maxLength={200} /></F>
      <F label="Descrição"><Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Departamento"><Input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} /></F>
        <F label="Empresa candidata"><Pick value={f.companyId} onChange={(v) => setF({ ...f, companyId: v })} allowNone placeholder="Nenhuma" options={companies.map((c) => ({ value: c.id, label: c.name }))} /></F>
        <F label="Prioridade"><Pick value={f.priority} onChange={(v) => setF({ ...f, priority: v ?? "medium" })} options={opts(PRIORITIES, PRIORITY_LABEL)} /></F>
        <F label="Estado"><Pick value={f.status} onChange={(v) => setF({ ...f, status: v ?? "open" })} options={opts(NEED_STATUSES, NEED_STATUS_LABEL)} /></F>
        <F label="Projeto"><Pick value={f.project} onChange={(v) => setF({ ...f, project: v })} allowNone placeholder="Nenhum" options={projects.map((p) => ({ value: p.id, label: p.nome }))} /></F>
        <F label="Tipo de apoio"><Pick value={f.supportKind} onChange={(v) => setF({ ...f, supportKind: v })} allowNone placeholder="Nenhum" options={Object.entries(SUPPORT_LABEL).map(([value, label]) => ({ value, label }))} /></F>
        <F label="Quantidade"><Input value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} maxLength={80} /></F>
        <F label="Valor estimado (€)"><Input inputMode="decimal" value={f.estimated} onChange={(e) => setF({ ...f, estimated: e.target.value })} /></F>
        <F label="Prazo"><Input type="date" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} /></F>
        <F label="Pedido por"><SearchPick value={f.requestedBy} onChange={(v) => setF({ ...f, requestedBy: v })} placeholder="Não atribuído" searchPlaceholder="Pesquisar membro…" options={peopleOptions(people, [init.requestedBy])} /></F>
      </div>
      <F label="Notas"><Textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={4000} /></F>
    </FormDialog>
  );
}
