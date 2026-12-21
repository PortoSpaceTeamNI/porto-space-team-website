"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Inbox, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ChoiceStatus } from "@/db/schema";
import { archiveApplications } from "../../_actions/applications";
import { EmptyState } from "../../_components/page-header";
import { StatusBadge } from "../../_components/status-badge";
import { CyclesDialog, type CycleRow } from "./cycles-dialog";
import { CHOICE_STATUSES, STATUS_LABEL, YEAR_LABEL, dateFmt } from "../../_lib/labels";

export type AppRow = {
  id: string;
  ref: string;
  name: string;
  email: string;
  course: string;
  yearOfStudy: string;
  cycle: string | null;
  createdAt: string;
  choices: { departmentId: string; code: string; name: string; preference: number; status: ChoiceStatus }[];
};

type Filters = { q: string; dept: string; status: string; cycle: string; pref: string; tab: "active" | "archive" };
const ALL = "__all";

export function ApplicationsView({
  rows,
  departments,
  cycles,
  canWrite,
  filters,
}: {
  rows: AppRow[];
  departments: { id: string; label: string }[];
  cycles: CycleRow[];
  canWrite: boolean;
  filters: Filters;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState(filters.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function push(patch: Partial<Filters>) {
    const next = { ...filters, q, ...patch };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && !(k === "tab" && v === "active")) params.set(k, v);
    setSelected(new Set());
    router.replace(`${pathname}${params.size ? `?${params}` : ""}`);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  const hasFilters = !!(filters.q || filters.dept || filters.status || filters.cycle || filters.pref);
  const allSelected = rows.length > 0 && selected.size === rows.length;
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulkArchive = (archived: boolean) =>
    start(async () => {
      let res: Awaited<ReturnType<typeof archiveApplications>>;
      try {
        res = await archiveApplications({ ids: [...selected], archived });
      } catch {
        return void toast.error("Erro de ligação. Tenta novamente.");
      }
      if (res.ok) {
        toast.success(archived ? `${selected.size} arquivadas` : `${selected.size} restauradas`);
        setSelected(new Set());
        router.refresh();
      } else toast.error(res.error);
    });

  const sel = (key: keyof Filters, label: string, options: { value: string; label: string }[], width = "w-40") => (
    <Select value={filters[key] || ALL} onValueChange={(v) => push({ [key]: v === ALL ? "" : v })}>
      <SelectTrigger className={width} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label}: todos</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={filters.tab} onValueChange={(v) => push({ tab: v as Filters["tab"] })}>
          <TabsList>
            <TabsTrigger value="active">Ativas</TabsTrigger>
            <TabsTrigger value="archive">Arquivo</TabsTrigger>
          </TabsList>
        </Tabs>
        {canWrite && <CyclesDialog cycles={cycles} />}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            placeholder="Nome, email, ref., curso…"
            className="pl-9"
            onChange={(e) => {
              setQ(e.target.value);
              clearTimeout(timer.current);
              const v = e.target.value;
              timer.current = setTimeout(() => push({ q: v }), 350);
            }}
          />
        </div>
        {sel("dept", "Departamento", departments.map((d) => ({ value: d.id, label: d.label })), "w-48")}
        {sel("status", "Estado", CHOICE_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] })))}
        {sel("pref", "Preferência", [1, 2, 3].map((n) => ({ value: String(n), label: `${n}.ª opção` })), "w-44")}
        {sel("cycle", "Ciclo", [{ value: "none", label: "Sem ciclo" }, ...cycles.map((c) => ({ value: c.id, label: c.name }))])}
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              push({ q: "", dept: "", status: "", cycle: "", pref: "" });
            }}
          >
            <X /> Limpar
          </Button>
        )}
      </div>

      {canWrite && selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
          <span className="font-medium">{selected.size} selecionadas</span>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulkArchive(filters.tab === "active")}>
            {filters.tab === "active" ? <Archive /> : <ArchiveRestore />}
            {filters.tab === "active" ? "Arquivar" : "Restaurar"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Cancelar
          </Button>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={hasFilters ? "Nenhuma candidatura com estes filtros" : filters.tab === "archive" ? "O arquivo está vazio" : "Ainda não há candidaturas"}
          description={filters.tab === "active" && !hasFilters ? "Quando alguém se candidatar, aparece aqui." : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {canWrite && (
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(c) => setSelected(c ? new Set(rows.map((r) => r.id)) : new Set())}
                      aria-label="Selecionar todas"
                    />
                  </TableHead>
                )}
                <TableHead>Candidato</TableHead>
                <TableHead>Departamentos (por preferência)</TableHead>
                <TableHead className="hidden lg:table-cell">Ciclo</TableHead>
                <TableHead className="hidden md:table-cell">Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} data-state={selected.has(r.id) ? "selected" : undefined}>
                  {canWrite && (
                    <TableCell>
                      <Checkbox checked={selected.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Selecionar ${r.name}`} />
                    </TableCell>
                  )}
                  <TableCell>
                    <Link href={`/admin/applications/${r.id}`} className="block font-medium hover:underline">
                      {r.name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{r.email}</span>
                    <span className="block text-xs text-muted-foreground">
                      {r.course} · {YEAR_LABEL[r.yearOfStudy] ?? r.yearOfStudy}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      {r.choices.map((c) => (
                        <div key={c.departmentId} className="flex items-center gap-2">
                          <span className="w-4 text-xs tabular-nums text-muted-foreground">{c.preference}.</span>
                          <Badge variant="outline" title={c.name}>
                            {c.name}
                          </Badge>
                          <StatusBadge status={c.status} />
                        </div>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{r.cycle ?? "—"}</TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{dateFmt(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {rows.length >= 300 && <p className="text-xs text-muted-foreground">A mostrar as 300 mais recentes. Usa filtros para refinar.</p>}
    </div>
  );
}
