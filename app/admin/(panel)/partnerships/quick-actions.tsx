"use client";

import { Building2, ListChecks, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePartnerships } from "./provider";

export function QuickActions() {
  const { canWrite, openCompany, openTask, openComm } = usePartnerships();
  if (!canWrite) return null;
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => openTask()}><ListChecks /> Tarefa</Button>
      <Button size="sm" variant="outline" onClick={() => openCompany()}><Building2 /> Empresa</Button>
      <Button size="sm" onClick={() => openComm()}><MessageSquarePlus /> Registar comunicação</Button>
    </>
  );
}
