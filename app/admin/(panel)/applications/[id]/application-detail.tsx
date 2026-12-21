"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  CalendarClock,
  ExternalLink,
  FileText,
  Github,
  Linkedin,
  Loader2,
  Mail,
  RotateCw,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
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
import type { ChoiceStatus } from "@/db/schema";
import { archiveApplications, deleteApplication, saveNotes, setChoiceStatus } from "../../../_actions/applications";
import { resendEmail } from "../../../_actions/emails";
import { typeDef } from "@/lib/form-fields";
import { PageHeader } from "../../../_components/page-header";
import { StatusBadge } from "../../../_components/status-badge";
import { CHOICE_STATUSES, STATUS_LABEL, YEAR_LABEL, dateTimeFmt } from "../../../_lib/labels";

export type DetailData = {
  id: string;
  ref: string;
  name: string;
  email: string;
  course: string;
  yearOfStudy: string;
  linkedin: string | null;
  github: string | null;
  experience: string | null;
  locale: string;
  notes: string;
  archived: boolean;
  createdAt: string;
  cycle: string | null;
  cvUrl: string | null;
  letterUrl: string | null;
  /** Respostas a campos extra do formulário (config em /admin/form) */
  answers: { key: string; type: string; label: string; value: string | null; fileName: string | null; fileSize: number | null; fileUrl: string | null }[];
  choices: {
    departmentId: string;
    name: string;
    code: string;
    preference: number;
    status: ChoiceStatus;
    slot: { startsAt: string; meetUrl: string | null } | null;
  }[];
  emails: { id: string; subject: string; template: string; status: "sent" | "failed"; error: string | null; createdAt: string }[];
};

const href = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);

function ChoiceRow({ appId, c, canWrite }: { appId: string; c: DetailData["choices"][number]; canWrite: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<ChoiceStatus>(c.status);
  const [notify, setNotify] = useState(true);
  const changed = draft !== c.status;
  const canNotify = draft !== "new";

  function save() {
    start(async () => {
      let res: Awaited<ReturnType<typeof setChoiceStatus>>;
      try {
        res = await setChoiceStatus({ applicationId: appId, departmentId: c.departmentId, status: draft, notify: notify && canNotify });
      } catch {
        return void toast.error("Erro de ligação. Tenta novamente.");
      }
      if (!res.ok) return void toast.error(res.error);
      if (res.email === "sent") toast.success("Estado atualizado e candidato notificado");
      else if (res.email === "skipped") toast.success("Estado atualizado (este email já tinha sido enviado)");
      else if (res.email === "failed") toast.warning(`Estado atualizado, mas o email falhou: ${res.emailError}`);
      else toast.success("Estado atualizado");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums">{c.preference}</span>
          <span className="font-medium">{c.name}</span>
          <StatusBadge status={c.status} />
        </div>
        {canWrite && (
          <Select value={draft} onValueChange={(v) => setDraft(v as ChoiceStatus)} disabled={pending}>
            <SelectTrigger className="w-40" aria-label={`Estado em ${c.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CHOICE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {c.slot && (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-violet-500/10 px-3 py-2 text-sm">
          <CalendarClock className="size-4 text-violet-600 dark:text-violet-300" />
          <span>Entrevista: {dateTimeFmt(c.slot.startsAt)}</span>
          {c.slot.meetUrl && (
            <a href={c.slot.meetUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-primary hover:underline">
              <Video className="size-4" /> Sala
            </a>
          )}
        </div>
      )}

      {changed && canWrite && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/60 px-3 py-2">
          <Label className="gap-2 text-sm font-normal">
            <Checkbox checked={notify && canNotify} disabled={!canNotify} onCheckedChange={(v) => setNotify(!!v)} />
            Notificar candidato por email
          </Label>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setDraft(c.status)} disabled={pending}>
              Cancelar
            </Button>
            <Button size="sm" onClick={save} disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Guardar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ApplicationDetail({
  data,
  canWrite,
  canDelete,
  canResend,
}: {
  data: DetailData;
  canWrite: boolean;
  canDelete: boolean;
  canResend: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notes, setNotes] = useState(data.notes);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notifyRemoval, setNotifyRemoval] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string, after?: () => void) =>
    start(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          toast.success(msg);
          if (after) after();
          else router.refresh();
        } else toast.error(r.error ?? "Erro");
      } catch {
        toast.error("Erro de ligação. Tenta novamente.");
      }
    });

  return (
    <>
      <PageHeader
        title={data.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-xs">{data.ref}</span>
            <span>Submetida a {dateTimeFmt(data.createdAt)}</span>
            {data.cycle && <Badge variant="outline">{data.cycle}</Badge>}
          </span>
        }
        actions={
          canWrite && (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => run(() => archiveApplications({ ids: [data.id], archived: !data.archived }), data.archived ? "Candidatura restaurada" : "Candidatura arquivada")}
              >
                {data.archived ? <ArchiveRestore /> : <Archive />} {data.archived ? "Restaurar" : "Arquivar"}
              </Button>
              {canDelete && (
                <Button variant="outline" size="sm" className="text-destructive" onClick={() => setConfirmDelete(true)}>
                  <Trash2 /> Eliminar
                </Button>
              )}
            </>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Departamentos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.choices.length === 0 && <p className="text-sm text-muted-foreground">Sem departamentos escolhidos.</p>}
              {data.choices.map((c) => (
                <ChoiceRow key={c.departmentId} appId={data.id} c={c} canWrite={canWrite} />
              ))}
            </CardContent>
          </Card>

          {data.experience && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Experiência</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{data.experience}</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notas internas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={5}
                disabled={!canWrite}
                placeholder="Só visível para a equipa."
              />
              {canWrite && (
                <Button size="sm" disabled={pending || notes === data.notes} onClick={() => run(() => saveNotes({ applicationId: data.id, notes }), "Notas guardadas")}>
                  Guardar notas
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Candidato</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <a href={`mailto:${data.email}`} className="flex items-center gap-2 hover:underline">
                <Mail className="size-4 text-muted-foreground" /> <span className="truncate">{data.email}</span>
              </a>
              <p>
                {data.course} · {YEAR_LABEL[data.yearOfStudy] ?? data.yearOfStudy}
              </p>
              <p className="text-muted-foreground">Idioma: {data.locale === "en" ? "Inglês" : "Português"}</p>
              {data.linkedin && (
                <a href={href(data.linkedin)} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:underline">
                  <Linkedin className="size-4 text-muted-foreground" /> <span className="truncate">{data.linkedin}</span>
                </a>
              )}
              {data.github && (
                <a href={href(data.github)} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:underline">
                  <Github className="size-4 text-muted-foreground" /> <span className="truncate">{data.github}</span>
                </a>
              )}
              <div className="grid gap-2 pt-2">
                {data.cvUrl && (
                  <Button variant="outline" asChild>
                    <a href={data.cvUrl} target="_blank" rel="noreferrer">
                      <FileText /> Currículo <ExternalLink className="ml-auto opacity-50" />
                    </a>
                  </Button>
                )}
                {data.letterUrl && (
                  <Button variant="outline" asChild>
                    <a href={data.letterUrl} target="_blank" rel="noreferrer">
                      <FileText /> Carta de motivação <ExternalLink className="ml-auto opacity-50" />
                    </a>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {data.answers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Outras respostas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {data.answers.map((a) => {
                  const Answer = typeDef(a.type).Answer;
                  return (
                    <div key={a.key}>
                      <p className="text-xs text-muted-foreground">{a.label}</p>
                      <Answer value={a.value} fileName={a.fileName} fileSize={a.fileSize} fileUrl={a.fileUrl} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {data.emails.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Emails enviados</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.emails.map((e) => (
                  <div key={e.id} className="space-y-1 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <span className="leading-snug">{e.subject}</span>
                      {canResend && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label="Reenviar"
                          disabled={pending}
                          onClick={() => run(() => resendEmail({ logId: e.id }), "Email reenviado")}
                        >
                          <RotateCw />
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant={e.status === "failed" ? "destructive" : "secondary"}>{e.status === "failed" ? "Falhou" : "Enviado"}</Badge>
                      {dateTimeFmt(e.createdAt)}
                    </div>
                    {e.error && <p className="text-xs text-destructive">{e.error}</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <AlertDialog
        open={confirmDelete}
        onOpenChange={(o) => {
          setConfirmDelete(o);
          if (!o) setNotifyRemoval(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar a candidatura de {data.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A candidatura, o CV e a carta são apagados definitivamente. Reservas de entrevista são libertadas. Para guardar o histórico, prefere arquivar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Label className="gap-2 rounded-md border p-3 font-normal">
            <Checkbox checked={notifyRemoval} onCheckedChange={(v) => setNotifyRemoval(!!v)} />
            Notificar o candidato por email
          </Label>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                run(
                  () => deleteApplication({ applicationId: data.id, notify: notifyRemoval }),
                  notifyRemoval ? "Candidatura eliminada e candidato notificado" : "Candidatura eliminada",
                  () => router.push("/admin/applications"),
                )
              }
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
