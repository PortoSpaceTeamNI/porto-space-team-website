"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CheckCheck, Mail, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { archiveContacts, deleteContacts, setContactStatus } from "../../../_actions/contacts";
import { PageHeader } from "../../../_components/page-header";
import { CONTACT_STATUS_LABEL, CONTACT_STATUS_STYLE, SUBJECT_LABEL, dateTimeFmt } from "../../../_lib/labels";

type C = {
  id: string;
  ticket: string;
  name: string;
  email: string;
  subject: keyof typeof SUBJECT_LABEL;
  message: string;
  status: keyof typeof CONTACT_STATUS_LABEL;
  archived: boolean;
  createdAt: string;
};

export function ContactDetail({ c, canWrite }: { c: C; canWrite: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const marked = useRef(false);

  // abrir a mensagem marca-a como lida
  useEffect(() => {
    if (canWrite && c.status === "new" && !marked.current) {
      marked.current = true;
      setContactStatus({ ids: [c.id], status: "read" }).then(() => router.refresh());
    }
  }, [c.id, c.status, canWrite, router]);

  const exec = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(msg);
        if (after) after();
        else router.refresh();
      } else toast.error(r.error ?? "Erro");
    });

  const mailto = `mailto:${c.email}?subject=${encodeURIComponent(`Re: [${c.ticket}] ${SUBJECT_LABEL[c.subject]}`)}`;

  return (
    <>
      <PageHeader
        title={c.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs">{c.ticket}</span>
            <Badge variant="outline">{SUBJECT_LABEL[c.subject]}</Badge>
            <Badge className={cn("border-0", CONTACT_STATUS_STYLE[c.status])}>{CONTACT_STATUS_LABEL[c.status]}</Badge>
            <span>{dateTimeFmt(c.createdAt)}</span>
          </span>
        }
        actions={
          <>
            <Button asChild>
              <a href={mailto}>
                <Mail /> Responder por email
              </a>
            </Button>
            {canWrite && (
              <>
                {c.status !== "replied" && (
                  <Button variant="outline" disabled={pending} onClick={() => exec(() => setContactStatus({ ids: [c.id], status: "replied" }), "Marcado como respondido")}>
                    <CheckCheck /> Marcar respondido
                  </Button>
                )}
                <Button variant="outline" disabled={pending} onClick={() => exec(() => archiveContacts({ ids: [c.id], archived: !c.archived }), c.archived ? "Restaurado" : "Arquivado")}>
                  {c.archived ? <ArchiveRestore /> : <Archive />} {c.archived ? "Restaurar" : "Arquivar"}
                </Button>
                <Button variant="outline" size="icon" className="text-destructive" aria-label="Eliminar" onClick={() => setConfirm(true)}>
                  <Trash2 />
                </Button>
              </>
            )}
          </>
        }
      />
      <Card>
        <CardContent className="space-y-4">
          <a href={`mailto:${c.email}`} className="text-sm text-primary hover:underline">
            {c.email}
          </a>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{c.message}</p>
        </CardContent>
      </Card>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar esta mensagem?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação é irreversível. Se só queres tirá-la da lista, arquiva-a.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => exec(() => deleteContacts({ ids: [c.id] }), "Mensagem eliminada", () => router.push("/admin/contacts"))}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
