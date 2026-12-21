"use client";

import { FileCheck2, FileUp, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { removeMembershipForm, uploadMembershipForm } from "../../_actions/team";
import { dateTimeFmt } from "../../_lib/labels";

type Info = { path: string | null; name: string | null; at: string | null };

/** Ficha de associado (PDF) de um membro: carregar, ver, substituir ou remover. Ficheiro privado. */
export function MembershipForm({ memberId, initial }: { memberId: string; initial: Info }) {
  const router = useRouter();
  const [info, setInfo] = useState<Info>(initial);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function pick(file?: File) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return void toast.error("PDF demasiado grande (máx. 4 MB).");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("id", memberId);
      fd.set("file", file);
      const r = await uploadMembershipForm(fd);
      if (!r.ok) return void toast.error(r.error);
      setInfo({ path: r.path, name: r.name, at: r.at });
      toast.success("Ficha de associado guardada");
      router.refresh();
    } catch {
      toast.error("Erro de ligação. Tenta novamente.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    try {
      const r = await removeMembershipForm(memberId);
      if (!r.ok) return void toast.error(r.error);
      setInfo({ path: null, name: null, at: null });
      toast.success("Ficha removida");
      router.refresh();
    } catch {
      toast.error("Erro de ligação. Tenta novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-xl border p-3">
      <Label>Ficha de associado (PDF)</Label>
      {info.path ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <FileCheck2 className="size-4 text-emerald-600" aria-hidden />
          <a href={`/admin/file/${info.path.split("/").map(encodeURIComponent).join("/")}`} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-2 hover:underline">
            {info.name ?? "Ver ficha"}
          </a>
          {info.at && <span className="text-xs text-muted-foreground">{dateTimeFmt(info.at)}</span>}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Ainda não foi carregada.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="application/pdf" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <FileUp />} {info.path ? "Substituir PDF" : "Carregar PDF"}
        </Button>
        {info.path && (
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={remove}><Trash2 /> Remover</Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Privado: só quem gere a equipa a consegue abrir. Máx. 4 MB.</p>
    </div>
  );
}
