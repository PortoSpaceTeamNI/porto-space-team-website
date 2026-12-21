"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Loader2, StickyNote, Trash2, Undo2, Video } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatLongDay } from "@/lib/applications-shared";
import { nowMs } from "../../_lib/time";
import { addInterviewNote, deleteSlots, releaseBooking } from "../../_actions/interviews";
import { STATE_LABEL, range, slotState, type Dept, type SlotRow } from "./shared";

/** Detalhe e ações de um horário (livre → apagar; reservado → candidato, sala, nota, libertar). */
export function SlotDialog({ slot, dept, onClose }: { slot: SlotRow | null; dept?: Dept; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notify, setNotify] = useState(true);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [note, setNote] = useState("");

  const done = (msg: string) => {
    toast.success(msg);
    setConfirmRelease(false);
    setNote("");
    onClose();
    router.refresh();
  };
  const reset = (o: boolean) => {
    if (!o) {
      setConfirmRelease(false);
      setNote("");
      onClose();
    }
  };

  const state = slot ? slotState(slot, nowMs()) : "free";
  const b = slot?.booking ?? null;

  return (
    <Dialog open={!!slot} onOpenChange={reset}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        {slot && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums">{range(slot)}</span>
                <Badge variant={state === "booked" ? "default" : "secondary"}>{STATE_LABEL[state]}</Badge>
              </DialogTitle>
              <DialogDescription className="first-letter:capitalize">
                {formatLongDay(slot.startsAt, "pt")}
                {dept ? ` · ${dept.name}` : ""}
              </DialogDescription>
            </DialogHeader>

            {!b ? (
              <Button
                variant="outline"
                className="text-destructive"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await deleteSlots({ ids: [slot.id] });
                    if (r.ok) done("Horário apagado");
                    else toast.error(r.error);
                  })
                }
              >
                {pending ? <Loader2 className="animate-spin" /> : <Trash2 />} Apagar horário
              </Button>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border p-3 text-sm">
                  <Link href={`/admin/applications/${b.applicationId}`} className="font-medium hover:underline">
                    {b.name}
                  </Link>
                  <a href={`mailto:${b.email}`} className="block truncate text-xs text-muted-foreground hover:underline">
                    {b.email}
                  </a>
                  <Button asChild variant="link" size="xs" className="mt-1 h-auto p-0">
                    <Link href={`/admin/applications/${b.applicationId}`}>
                      Abrir candidatura <ExternalLink />
                    </Link>
                  </Button>
                </div>

                {slot.meetUrl && (
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm">
                      <a href={slot.meetUrl} target="_blank" rel="noreferrer">
                        <Video /> Abrir sala
                      </a>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigator.clipboard?.writeText(slot.meetUrl!).then(() => toast.success("Ligação copiada"))}
                    >
                      <Copy /> Copiar ligação
                    </Button>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="slot-note" className="gap-1.5">
                    <StickyNote className="size-3.5" /> Nota sobre a entrevista
                  </Label>
                  <Textarea id="slot-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: muito motivado, avançar para aceitar…" />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={pending || !note.trim()}
                    onClick={() =>
                      start(async () => {
                        const r = await addInterviewNote({ slotId: slot.id, text: note });
                        if (r.ok) done("Nota adicionada à candidatura");
                        else toast.error(r.error);
                      })
                    }
                  >
                    Guardar nota
                  </Button>
                </div>

                <div className="space-y-3 border-t pt-3">
                  {confirmRelease ? (
                    <div className="space-y-3" role="alert">
                      <p className="text-sm">Libertar a reserva de {b.name}? O horário volta a ficar disponível.</p>
                      <Label className="gap-2 text-sm font-normal">
                        <Checkbox checked={notify} onCheckedChange={(v) => setNotify(!!v)} /> Avisar o candidato por email (para escolher outro horário)
                      </Label>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            start(async () => {
                              const r = await releaseBooking({ slotId: slot.id, notify });
                              if (r.ok) done(r.email === "sent" ? "Reserva libertada e candidato avisado" : "Reserva libertada");
                              else toast.error(r.error);
                            })
                          }
                        >
                          {pending && <Loader2 className="animate-spin" />} Libertar reserva
                        </Button>
                        <Button variant="outline" size="sm" disabled={pending} onClick={() => setConfirmRelease(false)}>
                          Manter
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setConfirmRelease(true)}>
                      <Undo2 /> Libertar reserva…
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
