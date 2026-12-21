"use client";

import { upload } from "@vercel/blob/client";
import { Download, FileText, Loader2, Plus, Search, Send, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createIssue, deleteIssue, removeSubscriber, sendIssueChunk } from "../../_actions/newsletter";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { useAction } from "../../_components/use-action";

type Sub = { id: string; email: string; name: string; locale: string; subscribedAt: string; active: boolean };
type Issue = { id: string; number: number; title: Localized; pdfUrl: string; sentAt: string | null; sentCount: number };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("pt-PT", { dateStyle: "medium", timeZone: "Europe/Lisbon" });

function exportCsv(subs: Sub[]) {
  const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const rows = [["email", "nome", "lingua", "subscrito_em", "ativo"], ...subs.map((s) => [s.email, s.name, s.locale, s.subscribedAt, String(s.active)])];
  const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `subscritores-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function NewsletterManager({ subscribers, issues }: { subscribers: Sub[]; issues: Issue[] }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<{ title: Localized; pdfUrl: string | null; fileName: string; notify: boolean } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = subscribers.filter((s) => `${s.email} ${s.name}`.toLowerCase().includes(q.toLowerCase()));
  const activeCount = subscribers.filter((s) => s.active).length;

  async function pickPdf(file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf") return toast.error("O ficheiro tem de ser um PDF");
    setUploading(true);
    try {
      const blob = await upload(`newsletter/${file.name.replace(/[^a-zA-Z0-9.-]+/g, "-")}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/blob-upload",
      });
      setDraft((d) => d && { ...d, pdfUrl: blob.url, fileName: file.name });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha no upload do PDF");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function send(issue: { id: string }) {
    setSendingId(issue.id);
    const totals = { sent: 0, skipped: 0, failed: 0 };
    let cursor: number | null = 0;
    let total = 0;
    try {
      while (cursor !== null) {
        const r = await sendIssueChunk(issue.id, cursor);
        if (!r.ok) {
          toast.error(`${r.error} (enviados até agora: ${totals.sent})`);
          break;
        }
        totals.sent += r.sent;
        totals.skipped += r.skipped;
        totals.failed += r.failed;
        total = r.total;
        cursor = r.next;
        setProgress(`${Math.min(totals.sent + totals.skipped + totals.failed, total)}/${total}`);
      }
      if (cursor === null) {
        const msg = `Enviados: ${totals.sent}${totals.skipped ? ` · já enviados antes: ${totals.skipped}` : ""}${totals.failed ? ` · falhados: ${totals.failed}` : ""}`;
        if (totals.failed) toast.warning(`${msg}. Podes voltar a enviar para tentar os que falharam.`);
        else toast.success(msg);
      }
    } catch {
      toast.error("Erro de ligação durante o envio. Podes retomar: ninguém recebe duas vezes.");
    }
    setSendingId(null);
    setProgress("");
    router.refresh();
  }

  return (
    <>
      <Tabs defaultValue="issues">
        <TabsList>
          <TabsTrigger value="issues">Edições ({issues.length})</TabsTrigger>
          <TabsTrigger value="subs">Subscritores ({activeCount})</TabsTrigger>
        </TabsList>

        <TabsContent value="issues" className="mt-4 space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => setDraft({ title: emptyLocalized(), pdfUrl: null, fileName: "", notify: true })}><Plus /> Nova edição</Button>
          </div>
          {issues.map((i) => (
            <Card key={i.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <FileText className="size-8 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-medium"><span className="text-primary">#{i.number}</span> {i.title.pt}</p>
                <p className="text-sm text-muted-foreground">{i.title.en}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  {i.sentAt ? <Badge variant="secondary">Enviada a {fmt(i.sentAt)} · {i.sentCount} emails</Badge> : <Badge variant="outline">Rascunho</Badge>}
                  <a href={i.pdfUrl} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">Ver PDF</a>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <ConfirmDialog
                  title={i.sentAt ? "Enviar novamente?" : "Enviar esta edição?"}
                  description={`Vai ser enviada para ${activeCount} subscritores ativos, cada um na sua língua.${i.sentAt ? " Quem já a recebeu não recebe duplicados; só serão tentados os que falharam e os novos subscritores." : ""}`}
                  confirmLabel="Enviar"
                  onConfirm={() => send(i)}
                  trigger={
                    <Button variant={i.sentAt ? "outline" : "default"} size="sm" disabled={!!sendingId || activeCount === 0}>
                      {sendingId === i.id ? <><Loader2 className="animate-spin" /> {progress || "A enviar…"}</> : <><Send /> {i.sentAt ? "Reenviar" : "Enviar"}</>}
                    </Button>
                  }
                />
                <ConfirmDialog
                  destructive
                  title="Apagar edição?"
                  description="O PDF também é removido. Os emails já enviados mantêm o link, que deixa de funcionar."
                  confirmLabel="Apagar"
                  onConfirm={() => run(() => deleteIssue(i.id), "Edição apagada")}
                  trigger={<Button variant="ghost" size="icon-sm" aria-label="Apagar"><Trash2 /></Button>}
                />
              </div>
            </Card>
          ))}
          {issues.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há edições.</p>}
        </TabsContent>

        <TabsContent value="subs" className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Pesquisar por nome ou email" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Button variant="outline" onClick={() => exportCsv(filtered)} disabled={filtered.length === 0}><Download /> Exportar CSV</Button>
          </div>
          <Card className="divide-y p-0">
            {filtered.map((s) => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.name}</p>
                  <p className="truncate text-muted-foreground">{s.email}</p>
                </div>
                <Badge variant="outline" className="uppercase">{s.locale}</Badge>
                <span className="hidden text-muted-foreground sm:block">{fmt(s.subscribedAt)}</span>
                {!s.active && <Badge variant="secondary">Cancelou</Badge>}
                <ConfirmDialog
                  destructive
                  title={`Remover ${s.email}?`}
                  confirmLabel="Remover"
                  onConfirm={() => run(() => removeSubscriber(s.id), "Subscritor removido")}
                  trigger={<Button variant="ghost" size="icon-xs" aria-label="Remover" disabled={pending}><Trash2 /></Button>}
                />
              </div>
            ))}
            {filtered.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Sem resultados.</p>}
          </Card>
        </TabsContent>
      </Tabs>

      <FormDialog
        open={!!draft}
        onClose={() => setDraft(null)}
        title="Nova edição"
        pending={pending || uploading || creating}
        onSubmit={() => {
          if (!draft?.pdfUrl) return toast.error("Carrega o PDF");
          const d = draft;
          if (creating) return;
          setCreating(true);
          void (async () => {
            let r: Awaited<ReturnType<typeof createIssue>>;
            try {
              r = await createIssue({ title: d.title, pdfUrl: d.pdfUrl! });
            } catch {
              return toast.error("Erro de ligação. Tenta novamente.");
            } finally {
              setCreating(false);
            }
            if (!r.ok) return toast.error(r.error);
            setDraft(null);
            toast.success(`Edição #${r.number} criada`);
            router.refresh();
            // avisa logo todos os subscritores ativos
            if (d.notify && activeCount > 0) await send({ id: r.id });
          })();
        }}
      >
        {draft && (
          <>
            <LocalizedField label="Título" required value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
            <div className="space-y-1.5">
              <Label>PDF (máx. 25 MB) *</Label>
              <div className="flex items-center gap-3">
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Loader2 className="animate-spin" /> : <FileText />} {draft.pdfUrl ? "Substituir" : "Escolher PDF"}
                </Button>
                {draft.fileName && <span className="truncate text-sm text-muted-foreground">{draft.fileName}</span>}
              </div>
              <input ref={fileRef} type="file" hidden accept="application/pdf" onChange={(e) => pickPdf(e.target.files?.[0])} />
            </div>
            <label className="flex items-start gap-2.5 rounded-lg border p-3 text-sm">
              <input type="checkbox" className="mt-1" checked={draft.notify} onChange={(e) => setDraft({ ...draft, notify: e.target.checked })} />
              <span>
                <strong>Avisar já os {activeCount} subscritores</strong> por email de que saiu a nova newsletter
                <span className="block text-muted-foreground">Cada um recebe na sua língua. Podes desmarcar e enviar mais tarde.</span>
              </span>
            </label>
          </>
        )}
      </FormDialog>
    </>
  );
}
