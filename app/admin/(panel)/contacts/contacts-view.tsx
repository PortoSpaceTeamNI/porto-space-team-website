"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Mail } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { archiveContacts } from "../../_actions/contacts";
import { EmptyState } from "../../_components/page-header";
import { CONTACT_STATUS_LABEL, CONTACT_STATUS_STYLE, SUBJECT_LABEL, dateFmt } from "../../_lib/labels";

export type ContactRow = {
  id: string;
  ticket: string;
  name: string;
  email: string;
  subject: keyof typeof SUBJECT_LABEL;
  message: string;
  status: keyof typeof CONTACT_STATUS_LABEL;
  createdAt: string;
};

export function ContactsView({ rows, tab, canWrite }: { rows: ContactRow[]; tab: "active" | "archive"; canWrite: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulk = () =>
    start(async () => {
      const r = await archiveContacts({ ids: [...selected], archived: tab === "active" });
      if (r.ok) {
        toast.success(tab === "active" ? "Arquivados" : "Restaurados");
        setSelected(new Set());
        router.refresh();
      } else toast.error(r.error);
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setSelected(new Set());
            router.replace(v === "archive" ? "/admin/contacts?tab=archive" : "/admin/contacts");
          }}
        >
          <TabsList>
            <TabsTrigger value="active">Ativos</TabsTrigger>
            <TabsTrigger value="archive">Arquivo</TabsTrigger>
          </TabsList>
        </Tabs>
        {canWrite && selected.size > 0 && (
          <Button size="sm" variant="outline" disabled={pending} onClick={bulk}>
            {tab === "active" ? <Archive /> : <ArchiveRestore />} {tab === "active" ? "Arquivar" : "Restaurar"} ({selected.size})
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Mail} title={tab === "archive" ? "O arquivo está vazio" : "Sem mensagens"} />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {canWrite && (
                  <TableHead className="w-10">
                    <Checkbox
                      checked={selected.size === rows.length}
                      onCheckedChange={(c) => setSelected(c ? new Set(rows.map((r) => r.id)) : new Set())}
                      aria-label="Selecionar todos"
                    />
                  </TableHead>
                )}
                <TableHead>Remetente</TableHead>
                <TableHead>Mensagem</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="hidden md:table-cell">Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  {canWrite && (
                    <TableCell>
                      <Checkbox checked={selected.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Selecionar ${r.name}`} />
                    </TableCell>
                  )}
                  <TableCell>
                    <Link href={`/admin/contacts/${r.id}`} className={cn("block hover:underline", r.status === "new" ? "font-semibold" : "font-medium")}>
                      {r.name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{r.email}</span>
                  </TableCell>
                  <TableCell className="max-w-sm">
                    <Badge variant="outline" className="mb-1">
                      {SUBJECT_LABEL[r.subject]}
                    </Badge>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{r.message}</p>
                  </TableCell>
                  <TableCell>
                    <Badge className={cn("border-0", CONTACT_STATUS_STYLE[r.status])}>{CONTACT_STATUS_LABEL[r.status]}</Badge>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{dateFmt(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
