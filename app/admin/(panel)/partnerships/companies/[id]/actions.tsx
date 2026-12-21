"use client";

import { Archive, ArchiveRestore, ListChecks, MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { archiveCompany } from "../../../../_actions/partnerships";
import { useAction } from "../../../../_components/use-action";
import type { CompanyRow } from "../../constants";
import { DeleteCompanyDialog } from "../../delete-company";
import { usePartnerships } from "../../provider";

export function CompanyHeaderActions({ company }: { company: CompanyRow }) {
  const { canWrite, openCompany, openComm, openTask } = usePartnerships();
  const { run } = useAction();
  const router = useRouter();
  const [del, setDel] = useState(false);
  if (!canWrite) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={() => openComm({ companyId: company.id })}><MessageSquarePlus /> Registar comunicação</Button>
      <Button size="sm" variant="outline" onClick={() => openTask({ companyId: company.id })}><ListChecks /> Tarefa</Button>
      <Button size="sm" variant="outline" onClick={() => openCompany(company)}><Pencil /> Editar</Button>
      <Button size="sm" variant="outline" onClick={() => run(() => archiveCompany(company.id, !company.archivedAt), company.archivedAt ? "Empresa restaurada" : "Empresa arquivada")}>
        {company.archivedAt ? <><ArchiveRestore /> Restaurar</> : <><Archive /> Arquivar</>}
      </Button>
      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDel(true)}><Trash2 /> Apagar</Button>
      <DeleteCompanyDialog company={del ? company : null} onClose={() => setDel(false)} onDeleted={() => router.push("/admin/partnerships/companies")} />
    </div>
  );
}
