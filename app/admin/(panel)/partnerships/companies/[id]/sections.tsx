"use client";

import { CheckCircle2, Circle, Linkedin, Mail, Pencil, Phone, Plus, Trash2, User } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  deleteContact,
  deleteCounterpart,
  deleteSponsorship,
  saveContact,
  saveCounterpart,
  saveSponsorship,
  setCounterpartDone,
  type ContactInput,
  type CounterpartInput,
  type SponsorshipInput,
} from "../../../../_actions/partnerships";
import { ConfirmDialog } from "../../../../_components/confirm-dialog";
import { FormDialog } from "../../../../_components/form-dialog";
import { useAction } from "../../../../_components/use-action";
import { dateFmt } from "../../../../_lib/labels";
import {
  PHASES,
  PHASE_LABEL,
  PHASE_STYLE,
  SUPPORT_LABEL,
  TIER_LABEL,
  dayOf,
  eur,
  type ContactRow,
  type CounterpartRow,
  type PartnerConfig,
  type SponsorshipRow,
} from "../../constants";
import { Pick } from "../../provider";
import { SearchPick } from "../../search-pick";
import { Muted, Section } from "../../shared";

const F = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => (
  <div className={cn("space-y-1.5", className)}>
    <Label>{label}</Label>
    {children}
  </div>
);
const euroStr = (cents: number | null) => (cents == null ? "" : String(cents / 100));
const euroNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
const projectLabel = (config: PartnerConfig, id: string | null) => config.projects.find((p) => p.id === id)?.nome ?? id ?? "—";

function Chips({ options, value, onChange }: { options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}
            className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors", on ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------ Patrocínios ------------------------------ */

export function SponsorshipsPanel({ companyId, items, config, canWrite }: { companyId: string; items: SponsorshipRow[]; config: PartnerConfig; canWrite: boolean }) {
  const { run } = useAction();
  const [edit, setEdit] = useState<Partial<SponsorshipRow> | null>(null);
  if (!canWrite && items.length === 0) return null;
  return (
    <Section
      title={`Patrocínios e apoios (${items.length})`}
      action={canWrite && <Button size="sm" variant="outline" onClick={() => setEdit({ phase: "prospeccao" })}><Plus /> Adicionar apoio</Button>}
    >
      {items.length === 0 ? (
        <Muted>Ainda não há apoios. Junta o primeiro: escolhe o projeto e a fase.</Muted>
      ) : (
        <ul className="space-y-2">
          {items.map((sp) => {
            const phase = sp.phase as keyof typeof PHASE_LABEL;
            const money = [sp.askedCents ? `pedido ${eur(sp.askedCents)}` : null, sp.cashCents ? `dinheiro ${eur(sp.cashCents)}` : null, sp.inKindCents ? `espécie ${eur(sp.inKindCents)}` : null].filter(Boolean);
            const tier = sp.tier ? (config.tiers.find((t) => t.id === sp.tier)?.nome ?? TIER_LABEL[sp.tier] ?? sp.tier) : null;
            return (
              <li key={sp.id} className="group rounded-xl border bg-card p-3.5 text-sm">
                <div className="flex items-start gap-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                    <span className="font-medium">{projectLabel(config, sp.project)}</span>
                    <Badge className={cn("border-0 font-medium", PHASE_STYLE[phase] ?? "bg-muted")}>{PHASE_LABEL[phase] ?? sp.phase}</Badge>
                    {tier && <Badge variant="outline" className="font-normal">{tier}</Badge>}
                    {sp.supportKinds.map((k) => <Badge key={k} variant="secondary" className="font-normal">{SUPPORT_LABEL[k] ?? k}</Badge>)}
                    {sp.toConfirm && <Badge variant="outline" className="border-amber-500/50 font-normal text-amber-700 dark:text-amber-300">Por confirmar</Badge>}
                  </div>
                  {canWrite && (
                    <div className="flex shrink-0 gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <Button size="icon" variant="ghost" className="size-8" aria-label="Editar" onClick={() => setEdit(sp)}><Pencil /></Button>
                      <ConfirmDialog
                        destructive
                        title="Apagar este apoio?"
                        description="A empresa deixa de estar associada a este projeto."
                        confirmLabel="Apagar"
                        onConfirm={() => run(() => deleteSponsorship(sp.id), "Apoio apagado")}
                        trigger={<Button size="icon" variant="ghost" className="size-8" aria-label="Apagar"><Trash2 /></Button>}
                      />
                    </div>
                  )}
                </div>
                {sp.offering && <p className="mt-1.5 whitespace-pre-wrap">{sp.offering}</p>}
                {sp.departments.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Departamentos: {sp.departments.join(", ")}</p>}
                {money.length > 0 && <p className="mt-1 text-xs tabular-nums text-muted-foreground">{money.join(" · ")}</p>}
                {(sp.nextStep || sp.ownerName) && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {sp.nextStep && <>Próximo passo: <span className="text-foreground">{sp.nextStep}</span>{sp.nextStepAt && ` (${dateFmt(sp.nextStepAt)})`}</>}
                    {sp.nextStep && sp.ownerName && " · "}
                    {sp.ownerName && <>Quem trata: {sp.ownerName}</>}
                  </p>
                )}
                {sp.declinedReason && <p className="mt-1 text-xs text-muted-foreground">Motivo: {sp.declinedReason}</p>}
                {sp.notes && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{sp.notes}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {edit && <SponsorshipDialog key={edit.id ?? "new"} companyId={companyId} init={edit} config={config} taken={items.filter((i) => i.id !== edit.id).map((i) => i.project)} onClose={() => setEdit(null)} />}
    </Section>
  );
}

function SponsorshipDialog({ companyId, init, config, taken, onClose }: { companyId: string; init: Partial<SponsorshipRow>; config: PartnerConfig; taken: string[]; onClose: () => void }) {
  const { run, pending } = useAction();
  const [f, setF] = useState({
    project: init.project ?? null,
    phase: init.phase ?? "prospeccao",
    tier: init.tier ?? null,
    departments: init.departments ?? [],
    supportKinds: init.supportKinds ?? [],
    offering: init.offering ?? "",
    asked: euroStr(init.askedCents ?? null),
    cash: euroStr(init.cashCents ?? null),
    inKind: euroStr(init.inKindCents ?? null),
    ownerName: init.ownerName ?? null,
    nextStep: init.nextStep ?? "",
    nextStepAt: dayOf(init.nextStepAt),
    notes: init.notes ?? "",
    declinedReason: init.declinedReason ?? "",
    toConfirm: init.toConfirm ?? false,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const projects = config.projects.filter((p) => !taken.includes(p.id) || p.id === init.project);
  const depts = Array.from(new Set([...config.departments, ...f.departments]));
  const kinds = Array.from(new Set([...Object.keys(SUPPORT_LABEL), ...f.supportKinds]));
  const people = Array.from(new Set([...config.team, ...(f.ownerName ? [f.ownerName] : [])])).sort((a, b) => a.localeCompare(b, "pt"));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      pending={pending}
      title={init.id ? "Editar apoio" : "Novo apoio"}
      onSubmit={() =>
        run(
          () =>
            saveSponsorship({
              id: init.id,
              companyId,
              project: f.project ?? "",
              phase: f.phase as SponsorshipInput["phase"],
              tier: f.tier,
              departments: f.departments,
              supportKinds: f.supportKinds,
              offering: f.offering,
              askedEuros: euroNum(f.asked),
              cashEuros: euroNum(f.cash),
              inKindEuros: euroNum(f.inKind),
              ownerName: f.ownerName,
              nextStep: f.nextStep,
              nextStepAt: f.nextStepAt,
              notes: f.notes,
              declinedReason: f.declinedReason,
              toConfirm: f.toConfirm,
            }),
          init.id ? "Apoio atualizado" : "Apoio criado",
          onClose,
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <F label="Projeto"><Pick value={f.project} onChange={(v) => set("project", v)} placeholder="Escolher…" options={projects.map((p) => ({ value: p.id, label: p.nome }))} /></F>
        <F label="Fase"><Pick value={f.phase} onChange={(v) => set("phase", v ?? "prospeccao")} options={PHASES.map((p) => ({ value: p, label: PHASE_LABEL[p] }))} /></F>
        <F label="Patamar"><Pick value={f.tier} onChange={(v) => set("tier", v)} allowNone placeholder="Sem patamar" options={config.tiers.map((t) => ({ value: t.id, label: t.nome }))} /></F>
      </div>
      <F label="O que dão / pedimos"><Textarea rows={2} value={f.offering} onChange={(e) => set("offering", e.target.value)} maxLength={2000} /></F>
      <F label="Tipo de apoio"><Chips value={f.supportKinds} onChange={(v) => set("supportKinds", v)} options={kinds.map((k) => ({ value: k, label: SUPPORT_LABEL[k] ?? k }))} /></F>
      <F label="Departamentos"><Chips value={f.departments} onChange={(v) => set("departments", v)} options={depts.map((d) => ({ value: d, label: d }))} /></F>
      <div className="grid gap-4 sm:grid-cols-3">
        <F label="Valor pedido (€)"><Input inputMode="decimal" value={f.asked} onChange={(e) => set("asked", e.target.value)} /></F>
        <F label="Garantido em dinheiro (€)"><Input inputMode="decimal" value={f.cash} onChange={(e) => set("cash", e.target.value)} /></F>
        <F label="Garantido em espécie (€)"><Input inputMode="decimal" value={f.inKind} onChange={(e) => set("inKind", e.target.value)} /></F>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <F label="Quem trata"><SearchPick value={f.ownerName} onChange={(v) => set("ownerName", v)} placeholder="Ninguém" options={people.map((n) => ({ value: n, label: n }))} searchPlaceholder="Pesquisar…" /></F>
        <F label="Próximo passo" className="sm:col-span-1"><Input value={f.nextStep} onChange={(e) => set("nextStep", e.target.value)} maxLength={300} /></F>
        <F label="Data do próximo passo"><Input type="date" value={f.nextStepAt} onChange={(e) => set("nextStepAt", e.target.value)} /></F>
      </div>
      <F label="Notas"><Textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} maxLength={4000} /></F>
      {(f.phase === "perdido" || f.phase === "pausa") && <F label="Motivo de não avançar"><Input value={f.declinedReason} onChange={(e) => set("declinedReason", e.target.value)} maxLength={300} /></F>}
      <label className="flex items-center gap-2 text-sm"><Switch checked={f.toConfirm} onCheckedChange={(v) => set("toConfirm", v)} /> Por confirmar com a empresa</label>
    </FormDialog>
  );
}

/* ------------------------------- Contactos ------------------------------- */

export function ContactsPanel({ companyId, items, canWrite }: { companyId: string; items: ContactRow[]; canWrite: boolean }) {
  const { run } = useAction();
  const [edit, setEdit] = useState<Partial<ContactRow> | null>(null);
  if (!canWrite && items.length === 0) return null;
  return (
    <Section title={`Contactos (${items.length})`} action={canWrite && <Button size="sm" variant="outline" onClick={() => setEdit({})}><Plus /> Adicionar contacto</Button>}>
      {items.length === 0 ? (
        <Muted>Sem contactos. Junta a pessoa com quem falam nesta empresa.</Muted>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((p) => (
            <li key={p.id} className="group rounded-xl border bg-card p-3.5 text-sm">
              <div className="flex items-start gap-1">
                <p className="flex min-w-0 flex-1 items-center gap-1.5 font-medium"><User className="size-3.5 shrink-0 text-muted-foreground" /> <span className="break-all">{p.name}</span></p>
                {canWrite && (
                  <div className="-mr-1.5 -mt-1 flex shrink-0 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Button size="icon" variant="ghost" className="size-8" aria-label="Editar" onClick={() => setEdit(p)}><Pencil /></Button>
                    <ConfirmDialog
                      destructive
                      title="Apagar este contacto?"
                      confirmLabel="Apagar"
                      onConfirm={() => run(() => deleteContact(p.id), "Contacto apagado")}
                      trigger={<Button size="icon" variant="ghost" className="size-8" aria-label="Apagar"><Trash2 /></Button>}
                    />
                  </div>
                )}
              </div>
              {p.role && <p className="text-xs text-muted-foreground">{p.role}</p>}
              <div className="mt-1.5 space-y-0.5 break-all text-xs">
                {p.email && <p className="flex items-center gap-1.5"><Mail className="size-3 shrink-0 text-muted-foreground" /><a href={`mailto:${p.email}`} className="hover:text-primary hover:underline">{p.email}</a></p>}
                {p.phone && <p className="flex items-center gap-1.5"><Phone className="size-3 shrink-0 text-muted-foreground" /><a href={`tel:${p.phone.replace(/\s/g, "")}`} className="hover:text-primary hover:underline">{p.phone}</a></p>}
                {p.linkedin && <p className="flex items-center gap-1.5"><Linkedin className="size-3 shrink-0 text-muted-foreground" /><a href={p.linkedin} target="_blank" rel="noreferrer" className="hover:text-primary hover:underline">LinkedIn</a></p>}
              </div>
              {p.notes && <p className="mt-1.5 whitespace-pre-wrap text-xs text-muted-foreground">{p.notes}</p>}
            </li>
          ))}
        </ul>
      )}
      {edit && <ContactDialog key={edit.id ?? "new"} companyId={companyId} init={edit} onClose={() => setEdit(null)} />}
    </Section>
  );
}

function ContactDialog({ companyId, init, onClose }: { companyId: string; init: Partial<ContactRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const [f, setF] = useState({ name: init.name ?? "", role: init.role ?? "", email: init.email ?? "", phone: init.phone ?? "", linkedin: init.linkedin ?? "", notes: init.notes ?? "" });
  return (
    <FormDialog open onClose={onClose} pending={pending} title={init.id ? "Editar contacto" : "Novo contacto"} onSubmit={() => run(() => saveContact({ id: init.id, companyId, ...f } as ContactInput), init.id ? "Contacto atualizado" : "Contacto criado", onClose)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={160} autoFocus /></F>
        <F label="Cargo"><Input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} maxLength={160} /></F>
        <F label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></F>
        <F label="Telefone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={60} /></F>
      </div>
      <F label="LinkedIn"><Input value={f.linkedin} onChange={(e) => setF({ ...f, linkedin: e.target.value })} placeholder="linkedin.com/in/…" /></F>
      <F label="Notas"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} /></F>
    </FormDialog>
  );
}

/* ----------------------------- Contrapartidas ----------------------------- */

export function CounterpartsPanel({ companyId, items, config, canWrite }: { companyId: string; items: CounterpartRow[]; config: PartnerConfig; canWrite: boolean }) {
  const { run, pending } = useAction();
  const [edit, setEdit] = useState<Partial<CounterpartRow> | null>(null);
  if (!canWrite && items.length === 0) return null;
  return (
    <Section title="Contrapartidas" action={canWrite && <Button size="sm" variant="outline" onClick={() => setEdit({})}><Plus /> Adicionar</Button>}>
      {items.length === 0 ? (
        <Muted>Sem contrapartidas. Regista o que prometemos a esta empresa (post, logótipo, relatório…).</Muted>
      ) : (
        <ul className="space-y-2">
          {items.map((k) => (
            <li key={k.id} className="group flex items-start gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 text-sm">
              <button
                type="button"
                disabled={!canWrite || pending}
                aria-label={k.doneAt ? "Marcar como por fazer" : "Marcar como feita"}
                onClick={() => run(() => setCounterpartDone(k.id, !k.doneAt), k.doneAt ? undefined : "Contrapartida feita")}
                className="mt-0.5 shrink-0 disabled:opacity-60"
              >
                {k.doneAt ? <CheckCircle2 className="size-4 text-emerald-600" /> : <Circle className="size-4 text-muted-foreground" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={cn(k.doneAt && "text-muted-foreground line-through")}>{k.description}</p>
                <p className="text-xs text-muted-foreground">
                  {[k.category, k.project ? projectLabel(config, k.project) : null, k.ownerName, k.doneAt ? `feita em ${dateFmt(k.doneAt)}` : k.dueAt ? `até ${dateFmt(k.dueAt)}` : null].filter(Boolean).join(" · ")}
                </p>
                {(k.deliveryNote || k.note) && <p className="mt-0.5 text-xs text-muted-foreground">{[k.deliveryNote, k.note].filter(Boolean).join(" · ")}</p>}
              </div>
              {canWrite && (
                <div className="flex shrink-0 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <Button size="icon" variant="ghost" className="size-8" aria-label="Editar" onClick={() => setEdit(k)}><Pencil /></Button>
                  <ConfirmDialog
                    destructive
                    title="Apagar esta contrapartida?"
                    confirmLabel="Apagar"
                    onConfirm={() => run(() => deleteCounterpart(k.id), "Contrapartida apagada")}
                    trigger={<Button size="icon" variant="ghost" className="size-8" aria-label="Apagar"><Trash2 /></Button>}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {edit && <CounterpartDialog key={edit.id ?? "new"} companyId={companyId} init={edit} config={config} onClose={() => setEdit(null)} />}
    </Section>
  );
}

function CounterpartDialog({ companyId, init, config, onClose }: { companyId: string; init: Partial<CounterpartRow>; config: PartnerConfig; onClose: () => void }) {
  const { run, pending } = useAction();
  const [f, setF] = useState({
    description: init.description ?? "",
    category: init.category ?? "",
    project: init.project ?? null,
    dueAt: dayOf(init.dueAt),
    ownerName: init.ownerName ?? null,
    deliveryNote: init.deliveryNote ?? "",
    note: init.note ?? "",
  });
  const people = Array.from(new Set([...config.team, ...(f.ownerName ? [f.ownerName] : [])])).sort((a, b) => a.localeCompare(b, "pt"));
  return (
    <FormDialog open onClose={onClose} pending={pending} title={init.id ? "Editar contrapartida" : "Nova contrapartida"} onSubmit={() => run(() => saveCounterpart({ id: init.id, companyId, ...f } as CounterpartInput), init.id ? "Contrapartida atualizada" : "Contrapartida criada", onClose)}>
      <F label="O que prometemos"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} required maxLength={500} autoFocus placeholder="Post no Instagram, logótipo no Rocket…" /></F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Categoria"><Input value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} maxLength={80} placeholder="Visibilidade…" /></F>
        <F label="Projeto"><Pick value={f.project} onChange={(v) => setF({ ...f, project: v })} allowNone placeholder="Nenhum" options={config.projects.map((p) => ({ value: p.id, label: p.nome }))} /></F>
        <F label="Prazo"><Input type="date" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} /></F>
        <F label="Responsável"><SearchPick value={f.ownerName} onChange={(v) => setF({ ...f, ownerName: v })} placeholder="Ninguém" options={people.map((n) => ({ value: n, label: n }))} /></F>
      </div>
      <F label="O que fazer na entrega"><Input value={f.deliveryNote} onChange={(e) => setF({ ...f, deliveryNote: e.target.value })} maxLength={1000} /></F>
      <F label="Nota"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={1000} /></F>
    </FormDialog>
  );
}
