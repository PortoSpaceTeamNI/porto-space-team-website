"use client";

import { ExternalLink, FileCheck2, FileX2, Linkedin, Pencil, Plus, Trash2, User } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addTeamYear, deleteTeamMember, reorderTeam, saveTeamMember } from "../../_actions/team";
import { MembershipForm } from "./membership-form";
import { ImportDialog } from "./import-dialog";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { ImageUpload } from "../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { DragHandle, useSortable } from "../../_components/sortable";
import { useAction } from "../../_components/use-action";

type Item = {
  id: string;
  name: string;
  role: Localized;
  departmentId: string | null;
  photoUrl: string | null;
  linkedin: string | null;
  year: string | null;
  visible: boolean;
  membershipFormPath: string | null;
  membershipFormName: string | null;
  membershipFormAt: Date | string | null;
};
type Draft = Omit<Item, "id"> & { id?: string };
const blank = (): Draft => ({ name: "", role: emptyLocalized(), departmentId: null, photoUrl: null, linkedin: "", year: "", visible: true, membershipFormPath: null, membershipFormName: null, membershipFormAt: null });

const GROUPS = [
  { key: "all", label: "Todos" },
  { key: "direcao", label: "Direção" },
  { key: "operacoes", label: "Operações" },
  { key: "marketing", label: "Marketing" },
  { key: "icarus", label: "Icarus" },
  { key: "invictus", label: "Invictus" },
] as const;
type GroupKey = (typeof GROUPS)[number]["key"];

const currentYearKey = () => {
  const n = new Date();
  const s = n.getMonth() >= 8 ? n.getFullYear() : n.getFullYear() - 1;
  return `${s}/${String(s + 1).slice(2)}`;
};

export function TeamManager({ items, departments, extraYears }: { items: Item[]; departments: { id: string; slug: string; name: string }[]; extraYears: string[] }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [local, setLocal] = useState(items);
  const [seen, setSeen] = useState(items);
  if (seen !== items) {
    setSeen(items);
    setLocal(items);
  }
  const [dept, setDept] = useState("all");
  const [group, setGroup] = useState<GroupKey>("all");
  const slugOf = new Map(departments.map((d) => [d.id, d.slug]));
  // Direção = sem departamento ou com cargo de direção (presidente, tesoureiro, líder do INVICTUS/ICARUS)
  const inGroup = (m: Item, g: GroupKey) => {
    if (g === "all") return true;
    const slug = m.departmentId ? (slugOf.get(m.departmentId) ?? "") : "";
    if (g === "direcao") return !m.departmentId || /presidente|tesoureir|l[ií]der do (invictus|icarus)/i.test(m.role.pt);
    if (g === "operacoes") return slug === "operations";
    if (g === "marketing") return slug === "marketing";
    return slug.startsWith(`${g}-`);
  };
  // etiquetas por ano letivo: os que têm membros + os acrescentados; abre no atual (ou no mais recente)
  const allYears = Array.from(new Set([...local.map((m) => m.year).filter((y): y is string => !!y), ...extraYears])).sort().reverse();
  const [year, setYear] = useState(() => {
    const ys = Array.from(new Set([...items.map((m) => m.year).filter((y): y is string => !!y), ...extraYears])).sort().reverse();
    const cur = currentYearKey();
    return ys.includes(cur) ? cur : (ys[0] ?? "all");
  });
  const [newYear, setNewYear] = useState<string | null>(null);
  const [view, setView] = useState<Item | null>(null);
  const deptName = (id: string | null) => departments.find((d) => d.id === id)?.name;

  const filtered = local.filter((m) => inGroup(m, group) && (dept === "all" || (dept === "none" ? !m.departmentId : m.departmentId === dept)) && (year === "all" || m.year === year));
  const filtering = dept !== "all" || year !== "all" || group !== "all";

  function reorder(ids: string[]) {
    // preserva os "slots" ocupados pelos itens filtrados na lista completa
    const inView = new Set(filtered.map((m) => m.id));
    const byId = new Map(local.map((m) => [m.id, m]));
    let k = 0;
    const next = local.map((m) => (inView.has(m.id) ? byId.get(ids[k++])! : m));
    setLocal(next);
    run(() => reorderTeam(next.map((m) => m.id)), "Ordem guardada");
  }
  const sortable = useSortable(filtered.map((m) => m.id), reorder);

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Ano letivo">
        {[{ key: "all", label: "Todos os anos" }, ...allYears.map((y) => ({ key: y, label: y }))].map((y) => {
          const on = year === y.key;
          const n = y.key === "all" ? local.length : local.filter((m) => m.year === y.key).length;
          return (
            <button
              key={y.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setYear(y.key)}
              className={cn("inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
            >
              {y.label}
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-primary-foreground/20" : "bg-muted")}>{n}</span>
            </button>
          );
        })}
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por área">
        {GROUPS.map((g) => {
          const n = local.filter((m) => inGroup(m, g.key) && (year === "all" || m.year === year)).length;
          const on = group === g.key;
          return (
            <button
              key={g.key}
              type="button"
              aria-pressed={on}
              onClick={() => setGroup(g.key)}
              className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:border-primary/50 hover:text-foreground")}
            >
              {g.label}
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-primary-foreground/20" : "bg-muted")}>{n}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-3 text-sm font-medium" aria-live="polite">
        <span className="mr-3 font-normal text-muted-foreground">Com ficha de associado: {local.filter((m) => m.membershipFormPath).length}/{local.length}</span>
        {filtered.length} {filtered.length === 1 ? "pessoa" : "pessoas"}
        {filtering && <span className="font-normal text-muted-foreground"> de {local.length} no total</span>}
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select aria-label="Filtrar por departamento" className="h-10 max-w-full min-w-0 rounded-md border bg-background px-2.5 text-sm sm:h-9" value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="all">Todos os departamentos</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          <option value="none">Sem departamento</option>
        </select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={() => setNewYear(String(Math.max(new Date().getFullYear() + 1, ...allYears.map((k) => Number(k.slice(0, 4)) + 1))))}><Plus /> Adicionar ano letivo</Button>
          <ImportDialog />
          <Button onClick={() => setDraft({ ...blank(), year: year === "all" ? "" : year })}><Plus /> Novo membro</Button>
        </div>
      </div>

      <p className="mb-3 text-xs text-muted-foreground">
        Clica num cartão para ver a foto, o LinkedIn e a ficha de associado. Arrasta ⠿ para reordenar{filtering && " (a ordem aplica-se só aos membros filtrados)"}.
      </p>

      {(() => {
        const groups = new Map<string, Item[]>();
        for (const m of filtered) (groups.get(m.year ?? "") ?? groups.set(m.year ?? "", []).get(m.year ?? "")!).push(m);
        const keys = [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : b.localeCompare(a)));
        return keys.map((y) => (
          <section key={y || "none"} aria-label={y ? `Ano letivo ${y}` : "Sem ano letivo"} className="mb-8">
            <h2 className="mb-3 flex items-baseline gap-2 border-b pb-2 text-base font-semibold">
              {y ? `Ano letivo ${y}` : "Sem ano letivo"}
              <span className="text-sm font-normal text-muted-foreground">{groups.get(y)!.length} {groups.get(y)!.length === 1 ? "pessoa" : "pessoas"}</span>
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {groups.get(y)!.map((m) => (
                <li
                  key={m.id}
                  {...sortable.itemProps(m.id)}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border bg-card transition",
                    sortable.dragId === m.id && "opacity-40",
                    sortable.overId === m.id && sortable.dragId !== m.id && "ring-2 ring-primary",
                  )}
                >
                  <div className="relative aspect-square bg-muted">
                    <button type="button" aria-label={`Abrir ficha de ${m.name}`} onClick={() => setView(m)} className="absolute inset-0 z-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary" />
                    {m.photoUrl ? (
                      <Image src={m.photoUrl} alt="" fill sizes="(min-width:1280px) 200px, (min-width:640px) 25vw, 45vw" className="object-cover object-top" draggable={false} />
                    ) : (
                      <User className="absolute inset-0 m-auto size-10 text-muted-foreground" />
                    )}
                    <DragHandle label={`Reordenar ${m.name}`} onMove={(d) => sortable.move(m.id, d)} className="absolute top-1.5 right-1.5 bg-background/90 shadow" />
                    {!m.photoUrl && <span className="absolute right-1.5 bottom-1.5 rounded-full bg-primary/90 px-2 py-0.5 text-[10px] text-primary-foreground">Sem foto</span>}
                  </div>
                  <div className="space-y-1 p-2.5">
                    <button type="button" onClick={() => setView(m)} className="block w-full truncate text-left text-sm font-medium hover:text-primary">{m.name}</button>
                    <p className="truncate text-xs text-muted-foreground">{m.role.pt}</p>
                    <div className="flex flex-wrap items-center gap-1">
                      {deptName(m.departmentId) && <Badge variant="outline" className="max-w-full truncate">{deptName(m.departmentId)}</Badge>}
                      {m.year && <Badge variant="secondary">{m.year}</Badge>}
                      {m.membershipFormPath && <FileCheck2 className="size-3.5 text-emerald-600" aria-label="Tem ficha de associado" />}
                      {m.linkedin && <Linkedin className="size-3.5 text-muted-foreground" aria-label="Tem LinkedIn" />}
                    </div>
                    <div className="flex justify-end">
                      <Button variant="ghost" size="icon-xs" aria-label={`Editar ${m.name}`} onClick={() => setDraft({ ...m, linkedin: m.linkedin ?? "", year: m.year ?? "" })}><Pencil /></Button>
                      <ConfirmDialog
                        destructive
                        title={`Remover ${m.name}?`}
                        confirmLabel="Remover"
                        onConfirm={() => run(() => deleteTeamMember(m.id), "Membro removido")}
                        trigger={<Button variant="ghost" size="icon-xs" aria-label={`Remover ${m.name}`}><Trash2 /></Button>}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ));
      })()}
      {filtered.length === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">{local.length === 0 ? "Ainda não há membros." : "Nenhum membro com estes filtros."}</p>
      )}

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="sm:max-w-md">
          {view && (
            <>
              <DialogHeader>
                <DialogTitle>{view.name}</DialogTitle>
                <DialogDescription>{view.role.pt}{deptName(view.departmentId) ? ` · ${deptName(view.departmentId)}` : ""}{view.year ? ` · ${view.year}` : ""}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="relative mx-auto aspect-square w-48 overflow-hidden rounded-2xl border bg-muted">
                  {view.photoUrl ? (
                    <Image src={view.photoUrl} alt={`Fotografia de ${view.name}`} fill sizes="192px" className="object-cover object-top" />
                  ) : (
                    <User className="absolute inset-0 m-auto size-12 text-muted-foreground" />
                  )}
                </div>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <Linkedin className="size-4 text-muted-foreground" aria-hidden />
                    {view.linkedin ? (
                      <a href={view.linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline">
                        LinkedIn <ExternalLink className="size-3" />
                      </a>
                    ) : (
                      <span className="text-muted-foreground">Sem LinkedIn</span>
                    )}
                  </li>
                  <li className="flex items-center gap-2">
                    {view.membershipFormPath ? <FileCheck2 className="size-4 text-emerald-600" aria-hidden /> : <FileX2 className="size-4 text-muted-foreground" aria-hidden />}
                    {view.membershipFormPath ? (
                      <a href={`/admin/file/${view.membershipFormPath.split("/").map(encodeURIComponent).join("/")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline">
                        Ficha de associado <ExternalLink className="size-3" />
                      </a>
                    ) : (
                      <span className="text-muted-foreground">Sem ficha de associado</span>
                    )}
                  </li>
                </ul>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => {
                    setDraft({ ...view, linkedin: view.linkedin ?? "", year: view.year ?? "" });
                    setView(null);
                  }}
                >
                  <Pencil /> Editar
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <FormDialog
        open={newYear !== null}
        onClose={() => setNewYear(null)}
        title="Adicionar ano letivo"
        pending={pending}
        onSubmit={() => {
          const n = Number(newYear);
          run(() => addTeamYear(n), "Ano letivo adicionado", () => {
            setYear(`${n}/${String(n + 1).slice(2)}`);
            setNewYear(null);
          });
        }}
      >
        <div className="space-y-1.5">
          <Label>Ano em que começa (setembro)</Label>
          <Input type="number" min={2015} max={2100} required value={newYear ?? ""} onChange={(e) => setNewYear(e.target.value)} className="w-32" />
          <p className="text-xs text-muted-foreground">
            {Number(newYear) >= 2015 ? `Fica criado o ano letivo ${newYear}/${String(Number(newYear) + 1).slice(2)}, para lhe juntares membros.` : "Indica o ano, por exemplo 2027."}
          </p>
        </div>
      </FormDialog>
      <FormDialog
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Editar membro" : "Novo membro"}
        pending={pending}
        onSubmit={() => draft && run(() => saveTeamMember(draft), "Membro guardado", () => setDraft(null))}
      >
        {draft && (
          <>
            <ImageUpload label="Fotografia (quadrada fica melhor; é cortada ao centro)" folder="team" value={draft.photoUrl} onChange={(photoUrl) => setDraft({ ...draft, photoUrl })} />
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <LocalizedField label="Função" required value={draft.role} onChange={(role) => setDraft({ ...draft, role })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Departamento</Label>
                <select
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={draft.departmentId ?? ""}
                  onChange={(e) => setDraft({ ...draft, departmentId: e.target.value || null })}
                >
                  <option value="">—</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Ano letivo</Label>
                <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={draft.year ?? ""} onChange={(e) => setDraft({ ...draft, year: e.target.value })}>
                  <option value="">Sem ano letivo</option>
                  {Array.from(new Set([...allYears, ...(draft.year ? [draft.year] : [])])).sort().reverse().map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>LinkedIn</Label>
              <Input type="url" placeholder="https://linkedin.com/in/..." value={draft.linkedin ?? ""} onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })} />
            </div>
            {draft.id && <MembershipForm key={draft.id} memberId={draft.id} initial={{ path: draft.membershipFormPath, name: draft.membershipFormName, at: draft.membershipFormAt ? new Date(draft.membershipFormAt).toISOString() : null }} />}
          </>
        )}
      </FormDialog>
    </>
  );
}
