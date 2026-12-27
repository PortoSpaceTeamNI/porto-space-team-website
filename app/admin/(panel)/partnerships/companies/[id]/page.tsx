import { eq } from "drizzle-orm";
import { ArrowLeft, CheckCircle2, Circle, Globe, Linkedin, MapPin, Mail, Phone, Tag, User } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { idSchema } from "../../../../_lib/action";
import { requirePage } from "../../../../_lib/guard";
import { dateFmt } from "../../../../_lib/labels";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { KIND_LABEL, PHASE_LABEL, PHASE_STYLE, SUPPORT_LABEL, TIER_LABEL, eur, type PartnerConfig, type SponsorshipRow } from "../../constants";
import { getCommunications, getContacts, getCounterparts, getNeeds, getPartnerConfig, getSponsorships, getTasks } from "../../data";
import { CommItem, Muted, Section, StageBadge, TaskItem } from "../../shared";
import { CompanyHeaderActions } from "./actions";

export const metadata = { title: "Dashboard · Empresa" };

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("partnerships:read");
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [c] = await db.select().from(schema.partnerCompany).where(eq(schema.partnerCompany.id, id)).limit(1);
  if (!c) notFound();
  const [comms, phases, tasks, needs, owner, contacts, sponsorships, counterparts, config] = await Promise.all([
    getCommunications({ companyId: id, limit: 200 }),
    getCommunications({ companyId: id, limit: 200, kind: "phase" }),
    getTasks({ companyId: id, limit: 200 }),
    getNeeds({ companyId: id }),
    c.ownerId ? db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, c.ownerId)).limit(1) : Promise.resolve([]),
    getContacts(id),
    getSponsorships(id),
    getCounterparts(id),
    getPartnerConfig(),
  ]);
  const row = {
    id: c.id, name: c.name, kind: c.kind, sector: c.sector, website: c.website, contactName: c.contactName, contactEmail: c.contactEmail,
    contactPhone: c.contactPhone, stage: c.stage, ownerId: c.ownerId, nextStep: c.nextStep, nextStepAt: c.nextStepAt?.toISOString() ?? null,
    valueCents: c.valueCents, season: c.season, notes: c.notes, archivedAt: c.archivedAt?.toISOString() ?? null,
    tags: c.tags, origin: c.origin, city: c.city, about: c.about, lastContactAt: c.lastContactAt?.toISOString() ?? null,
  };
  const info = [
    { icon: Globe, v: c.website?.replace(/^https?:\/\//, ""), href: c.website },
    { icon: MapPin, v: c.city, href: null },
  ].filter((i) => i.v);
  const projectName = (pid: string | null) => config.projects.find((p) => p.id === pid)?.nome ?? pid ?? "—";

  return (
    <>
      <Link href="/admin/partnerships/companies" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Empresas</Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{c.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <StageBadge stage={c.stage} />
            <span>{KIND_LABEL[c.kind as keyof typeof KIND_LABEL] ?? c.kind}{c.sector ? ` · ${c.sector}` : ""}{c.season ? ` · ${c.season}` : ""}</span>
            {c.archivedAt && <span className="rounded bg-muted px-1.5 py-0.5 text-xs">Arquivada</span>}
          </div>
        </div>
        <CompanyHeaderActions company={row} />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {sponsorships.length > 0 && (
            <Section title={`Patrocínios e apoios (${sponsorships.length})`}>
              <ul className="space-y-2">{sponsorships.map((sp) => <SponsorshipItem key={sp.id} sp={sp} projectName={projectName(sp.project)} config={config} />)}</ul>
            </Section>
          )}
          {contacts.length > 0 && (
            <Section title={`Contactos (${contacts.length})`}>
              <ul className="grid gap-2 sm:grid-cols-2">
                {contacts.map((p) => (
                  <li key={p.id} className="rounded-xl border bg-card p-3.5 text-sm">
                    <p className="flex items-center gap-1.5 font-medium"><User className="size-3.5 text-muted-foreground" /> <span className="break-all">{p.name}</span></p>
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
            </Section>
          )}
          {counterparts.length > 0 && (
            <Section title="Contrapartidas">
              <ul className="space-y-2">
                {counterparts.map((k) => (
                  <li key={k.id} className="flex items-start gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 text-sm">
                    {k.doneAt ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                    <div className="min-w-0">
                      <p className={cn(k.doneAt && "text-muted-foreground line-through")}>{k.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {[k.category, k.project ? projectName(k.project) : null, k.ownerName, k.doneAt ? `feita em ${dateFmt(k.doneAt)}` : k.dueAt ? `até ${dateFmt(k.dueAt)}` : null].filter(Boolean).join(" · ")}
                      </p>
                      {(k.deliveryNote || k.note) && <p className="mt-0.5 text-xs text-muted-foreground">{[k.deliveryNote, k.note].filter(Boolean).join(" · ")}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title="Comunicação">
            {comms.length === 0 ? <Muted>Sem comunicações registadas.</Muted> : <ul className="space-y-2">{comms.map((m) => <CommItem key={m.id} c={m} showCompany={false} />)}</ul>}
          </Section>
          <Section title="Tarefas">
            {tasks.length === 0 ? <Muted>Sem tarefas.</Muted> : <ul className="space-y-2">{tasks.map((t) => <TaskItem key={t.id} t={t} showCompany={false} />)}</ul>}
          </Section>
          {phases.length > 0 && (
            <Section title="Histórico de fases">
              <ul className="space-y-1.5 rounded-xl border bg-card p-3.5 text-sm">
                {phases.map((h) => (
                  <li key={h.id} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-xs tabular-nums text-muted-foreground">{dateFmt(h.occurredAt)}</span>
                    <span>{h.summary}</span>
                    {h.authorName && <span className="text-xs text-muted-foreground">· {h.authorName}</span>}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {needs.length > 0 && (
            <Section title="Necessidades que pode cobrir">
              <ul className="space-y-2">
                {needs.map((n) => (
                  <li key={n.id} className="rounded-xl border bg-card px-3.5 py-2.5 text-sm">
                    <span className="font-medium">{n.title}</span> <span className="text-muted-foreground">· {n.area ?? "—"}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-4 text-sm">
            <dl className="space-y-3">
              <div><dt className="text-xs text-muted-foreground">Responsável</dt><dd>{owner[0]?.name ?? "—"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Valor</dt><dd className="tabular-nums">{eur(c.valueCents)}</dd></div>
              <div>
                <dt className="text-xs text-muted-foreground">Próximo passo</dt>
                <dd>{c.nextStep ?? "—"}{c.nextStepAt && <span className="text-muted-foreground"> · {dateFmt(c.nextStepAt)}</span>}</dd>
              </div>
            </dl>
          </div>
          {info.length > 0 && (
            <ul className="space-y-2 rounded-xl border bg-card p-4 text-sm">
              {info.map((i, k) => (
                <li key={k} className="flex items-center gap-2 break-all">
                  <i.icon className="size-4 shrink-0 text-muted-foreground" />
                  {i.href ? <a href={i.href} target={i.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="hover:text-primary hover:underline">{i.v}</a> : i.v}
                </li>
              ))}
            </ul>
          )}
          {(c.tags.length > 0 || c.origin || c.lastContactAt) && (
            <div className="space-y-2 rounded-xl border bg-card p-4 text-sm">
              {c.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="size-3.5 text-muted-foreground" />
                  {c.tags.map((t) => <Badge key={t} variant="secondary" className="font-normal">{t}</Badge>)}
                </div>
              )}
              {c.lastContactAt && <p className="text-xs text-muted-foreground">Último contacto: {dateFmt(c.lastContactAt)}</p>}
              {c.origin && <p className="text-xs text-muted-foreground">Origem: {c.origin}</p>}
            </div>
          )}
          {c.about && (
            <div className="rounded-xl border bg-card p-4 text-sm">
              <p className="mb-1 text-xs text-muted-foreground">Sobre / porquê</p>
              <p className="whitespace-pre-wrap">{c.about}</p>
            </div>
          )}
          {c.notes && (
            <div className="rounded-xl border bg-card p-4 text-sm">
              <p className="mb-1 text-xs text-muted-foreground">Notas</p>
              <p className="whitespace-pre-wrap">{c.notes}</p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function SponsorshipItem({ sp, projectName, config }: { sp: SponsorshipRow; projectName: string; config: PartnerConfig }) {
  const phase = sp.phase as keyof typeof PHASE_LABEL;
  const money = [
    sp.askedCents ? `pedido ${eur(sp.askedCents)}` : null,
    sp.cashCents ? `dinheiro ${eur(sp.cashCents)}` : null,
    sp.inKindCents ? `espécie ${eur(sp.inKindCents)}` : null,
  ].filter(Boolean);
  const tier = sp.tier ? (config.tiers.find((t) => t.id === sp.tier)?.nome ?? TIER_LABEL[sp.tier] ?? sp.tier) : null;
  return (
    <li className="rounded-xl border bg-card p-3.5 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium">{projectName}</span>
        <Badge className={cn("border-0 font-medium", PHASE_STYLE[phase] ?? "bg-muted")}>{PHASE_LABEL[phase] ?? sp.phase}</Badge>
        {tier && <Badge variant="outline" className="font-normal">{tier}</Badge>}
        {sp.supportKinds.map((k) => <Badge key={k} variant="secondary" className="font-normal">{SUPPORT_LABEL[k] ?? k}</Badge>)}
        {sp.toConfirm && <Badge variant="outline" className="border-amber-500/50 font-normal text-amber-700 dark:text-amber-300">Por confirmar</Badge>}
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
}
