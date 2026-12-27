import { eq } from "drizzle-orm";
import { ArrowLeft, Globe, MapPin, Tag } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { can } from "@/lib/authz";
import { idSchema } from "../../../../_lib/action";
import { requirePage } from "../../../../_lib/guard";
import { dateFmt } from "../../../../_lib/labels";
import { Badge } from "@/components/ui/badge";
import { KIND_LABEL, eur } from "../../constants";
import { getCommunications, getContacts, getCounterparts, getNeeds, getPartnerConfig, getSponsorships, getTasks } from "../../data";
import { CommItem, Muted, Section, StageBadge, TaskItem } from "../../shared";
import { CompanyHeaderActions } from "./actions";
import { ContactsPanel, CounterpartsPanel, SponsorshipsPanel } from "./sections";

export const metadata = { title: "Dashboard · Empresa" };

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePage("partnerships:read");
  const canWrite = can(session.role, "partnerships:write");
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
    contactPhone: c.contactPhone, stage: c.stage, ownerId: c.ownerId, ownerName: c.ownerName, nextStep: c.nextStep, nextStepAt: c.nextStepAt?.toISOString() ?? null,
    valueCents: c.valueCents, season: c.season, notes: c.notes, archivedAt: c.archivedAt?.toISOString() ?? null,
    tags: c.tags, origin: c.origin, city: c.city, about: c.about, lastContactAt: c.lastContactAt?.toISOString() ?? null,
    supports: sponsorships.map((x) => ({ project: x.project, phase: x.phase, ownerName: x.ownerName })),
  };
  const info = [
    { icon: Globe, v: c.website?.replace(/^https?:\/\//, ""), href: c.website },
    { icon: MapPin, v: c.city, href: null },
  ].filter((i) => i.v);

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
          <SponsorshipsPanel companyId={c.id} items={sponsorships} config={config} canWrite={canWrite} />
          <ContactsPanel companyId={c.id} items={contacts} canWrite={canWrite} />
          <CounterpartsPanel companyId={c.id} items={counterparts} config={config} canWrite={canWrite} />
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
              <div><dt className="text-xs text-muted-foreground">Responsável</dt><dd>{(owner[0]?.name ?? c.ownerName ?? Array.from(new Set(sponsorships.map((x) => x.ownerName).filter(Boolean))).join(", ")) || "—"}</dd></div>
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
