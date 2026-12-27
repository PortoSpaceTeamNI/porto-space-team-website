"use client";

import { Archive, ArchiveRestore, Building2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { lisbonToday } from "@/lib/interviews/lisbon-time";
import { cn } from "@/lib/utils";
import { archiveCompany } from "../../../_actions/partnerships";
import { EmptyState } from "../../../_components/page-header";
import { useAction } from "../../../_components/use-action";
import { dateFmt } from "../../../_lib/labels";
import { KINDS, KIND_LABEL, STAGES, STAGE_LABEL, eur, isOverdue, type CompanyRow } from "../constants";
import { Pick, usePartnerships } from "../provider";
import { UNASSIGNED, UNASSIGNED_LABEL, peopleOptions } from "../people";
import { SearchPick } from "../search-pick";
import { DropdownMenuItem, DropdownMenuSeparator, MoreMenu, StageBadge } from "../shared";
import { DeleteCompanyDialog } from "../delete-company";
import { CompanyImportDialog } from "./import-dialog";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Responsáveis de uma empresa: o da ficha e quem trata de cada apoio. */
const ownersOf = (c: CompanyRow, userName: (id: string) => string) =>
  Array.from(new Set([c.ownerId ? userName(c.ownerId) : c.ownerName, ...(c.supports ?? []).map((x) => x.ownerName?.trim())].filter((n): n is string => !!n)));

/** Sem responsável na ficha e com algum apoio (ou nenhum) por atribuir. */
const isUnassigned = (c: CompanyRow) => !c.ownerId && !c.ownerName && (!c.supports?.length || c.supports.some((x) => !x.ownerName));

export function CompaniesView({ items, projects, initialStage, initialOwner }: { items: CompanyRow[]; projects: { id: string; nome: string }[]; initialStage: string | null; initialOwner: string | null }) {
  const { canWrite, people, userName, openCompany } = usePartnerships();
  const { run } = useAction();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [stage, setStage] = useState<string | null>(STAGES.includes(initialStage as never) ? initialStage : null);
  const [kind, setKind] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(initialOwner ? userName(initialOwner) : null);
  const [project, setProject] = useState<string | null>(null);
  const owners = useMemo(() => [{ value: UNASSIGNED, label: UNASSIGNED_LABEL }, ...peopleOptions(people, items.flatMap((c) => ownersOf(c, userName)))], [items, people, userName]);
  const [season, setSeason] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [del, setDel] = useState<{ id: string; name: string } | null>(null);
  const today = lisbonToday();
  const seasons = useMemo(() => Array.from(new Set(items.map((c) => c.season).filter((s): s is string => !!s))).sort().reverse(), [items]);

  const list = useMemo(() => {
    const n = norm(dq.trim());
    return items.filter(
      (c) =>
        (archived || !c.archivedAt) &&
        (!stage || c.stage === stage) &&
        (!kind || c.kind === kind) &&
        (!owner || (owner === UNASSIGNED ? isUnassigned(c) : ownersOf(c, userName).includes(owner))) &&
        (!project || c.supports?.some((x) => x.project === project)) &&
        (!season || c.season === season) &&
        (!n || norm(`${c.name} ${c.sector ?? ""} ${c.contactName ?? ""} ${c.contactEmail ?? ""} ${c.city ?? ""} ${c.tags.join(" ")}`).includes(n)),
    );
  }, [items, dq, stage, kind, owner, project, season, archived, userName]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Pesquisar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pesquisar" />
        </div>
        <div className="w-40"><Pick value={stage} onChange={setStage} allowNone placeholder="Todos os estados" options={STAGES.map((v) => ({ value: v, label: STAGE_LABEL[v] }))} /></div>
        <div className="w-36"><Pick value={kind} onChange={setKind} allowNone placeholder="Todos os tipos" options={KINDS.map((v) => ({ value: v, label: KIND_LABEL[v] }))} /></div>
        <div className="w-56"><SearchPick value={owner} onChange={setOwner} placeholder="Todos os responsáveis" emptyLabel="Todos os responsáveis" searchPlaceholder="Pesquisar membro…" options={owners} /></div>
        <div className="w-40"><Pick value={project} onChange={setProject} allowNone placeholder="Todos os projetos" options={projects.map((p) => ({ value: p.id, label: p.nome }))} /></div>
        {seasons.length > 0 && <div className="w-32"><Pick value={season} onChange={setSeason} allowNone placeholder="Épocas" options={seasons.map((s) => ({ value: s, label: s }))} /></div>}
        <Label className="flex items-center gap-2 text-sm font-normal"><Checkbox checked={archived} onCheckedChange={(v) => setArchived(v === true)} /> Arquivadas</Label>
        {canWrite && (
          <div className="ml-auto flex gap-2">
            <CompanyImportDialog />
            <Button onClick={() => openCompany()}><Plus /> Nova empresa</Button>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{list.length} resultado{list.length === 1 ? "" : "s"}</p>

      {list.length === 0 ? (
        <EmptyState icon={Building2} title="Sem empresas" description="Cria uma empresa ou importa uma lista de um Excel." />
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Responsável</TableHead>
                <TableHead>Próximo passo</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Última comunicação</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c) => (
                <TableRow key={c.id} className={cn(c.archivedAt && "opacity-60")}>
                  <TableCell>
                    <Link href={`/admin/partnerships/companies/${c.id}`} className="font-medium hover:text-primary hover:underline">{c.name}</Link>
                    <p className="text-xs text-muted-foreground">{KIND_LABEL[c.kind as keyof typeof KIND_LABEL] ?? c.kind}{c.sector ? ` · ${c.sector}` : ""}{c.archivedAt ? " · arquivada" : ""}</p>
                  </TableCell>
                  <TableCell><StageBadge stage={c.stage} /></TableCell>
                  <TableCell className="text-sm">{ownersOf(c, userName).join(", ") || <span className="italic text-muted-foreground">Não atribuído</span>}</TableCell>
                  <TableCell className="max-w-56 text-sm">
                    {c.nextStep || c.nextStepAt ? (
                      <span className={cn(isOverdue(c.nextStepAt, today) && "text-destructive")}>
                        <span className="line-clamp-1">{c.nextStep ?? "—"}</span>
                        {c.nextStepAt && <span className="text-xs text-muted-foreground">{dateFmt(c.nextStepAt)}</span>}
                      </span>
                    ) : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{eur(c.valueCents)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{c.lastCommAt ? dateFmt(c.lastCommAt) : "—"}</TableCell>
                  <TableCell>
                    {canWrite && (
                      <MoreMenu>
                        <DropdownMenuItem onSelect={() => openCompany(c)}><Pencil /> Editar</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => run(() => archiveCompany(c.id, !c.archivedAt), c.archivedAt ? "Empresa restaurada" : "Empresa arquivada")}>
                          {c.archivedAt ? <><ArchiveRestore /> Restaurar</> : <><Archive /> Arquivar</>}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setDel({ id: c.id, name: c.name })}><Trash2 /> Apagar</DropdownMenuItem>
                      </MoreMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <DeleteCompanyDialog company={del} onClose={() => setDel(null)} />
    </div>
  );
}
