"use client";

import { upload } from "@vercel/blob/client";
import { Download, FileText, Loader2, Pencil, Plus, Search, Send, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addSubscribers, createIssue, deleteIssue, removeSubscriber, sendIssueChunk, updateIssue } from "../../_actions/newsletter";
import { MonthPicker } from "./month-picker";
import { ImageUpload } from "../../_components/image-upload";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { useAction } from "../../_components/use-action";

type Sub = { id: string; email: string; name: string; locale: string; source: string; confirmed: boolean; subscribedAt: string; active: boolean };
type Issue = { id: string; number: number; title: Localized; pdfUrl: string; previewUrl: string | null; months: number[]; createdAt: string; sentAt: string | null; sentCount: number };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("pt-PT", { dateStyle: "medium", timeZone: "Europe/Lisbon" });

function exportCsv(subs: Sub[]) {
  const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const rows = [["email", "nome", "lingua", "origem", "subscrito_em", "ativo", "confirmado"], ...subs.map((s) => [s.email, s.name, s.locale, s.source, s.subscribedAt, String(s.active), String(s.confirmed)])];
  const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `subscritores-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const monthsSorted = (ms: number[]) => [...ms].sort((a, b) => ((a + 3) % 12) - ((b + 3) % 12));
const toDateInput = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function NewsletterManager({ subscribers, issues }: { subscribers: Sub[]; issues: Issue[] }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<{ title: Localized; pdfUrl: string | null; previewUrl: string | null; months: number[]; fileName: string; notify: boolean } | null>(null);
  const [editing, setEditing] = useState<{ id: string; number: string; title: Localized; previewUrl: string | null; months: number[]; date: string } | null>(null);
  const [sendFor, setSendFor] = useState<Issue | null>(null);
  const [mode, setMode] = useState<"all" | "pick">("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pickQ, setPickQ] = useState("");
  const [again, setAgain] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState<{ text: string; locale: "pt" | "en" } | null>(null);

  // agrupar por ano letivo (começa em setembro) da data de publicação, ou de criação se ainda não publicada
  const years = (() => {
    const map = new Map<string, Issue[]>();
    for (const i of [...issues].sort((x, y) => +new Date(y.sentAt ?? y.createdAt) - +new Date(x.sentAt ?? x.createdAt))) {
      const d = new Date(i.sentAt ?? i.createdAt);
      const start = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
      const key = `${start}/${String(start + 1).slice(2)}`;
      map.set(key, [...(map.get(key) ?? []), i]);
    }
    return [...map.entries()].sort((x, y) => y[0].localeCompare(x[0]));
  })();

  const pickable = subscribers.filter((s) => s.active && s.confirmed && `${s.email} ${s.name}`.toLowerCase().includes(pickQ.toLowerCase()));
  const filtered = subscribers.filter((s) => `${s.email} ${s.name}`.toLowerCase().includes(q.toLowerCase()));
  const activeCount = subscribers.filter((s) => s.active && s.confirmed).length;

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

  async function send(issue: { id: string }, opts?: { subscriberIds?: string[]; resendTag?: string }) {
    setSendingId(issue.id);
    const totals = { sent: 0, skipped: 0, failed: 0 };
    let cursor: number | null = 0;
    let total = 0;
    try {
      while (cursor !== null) {
        const r = await sendIssueChunk(issue.id, cursor, opts);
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
            <Button onClick={() => setDraft({ title: emptyLocalized(), pdfUrl: null, previewUrl: null, months: [], fileName: "", notify: true })}><Plus /> Nova edição</Button>
          </div>
          {years.map(([year, list]) => (
            <section key={year} aria-label={`Ano letivo ${year}`} className="space-y-3 pt-2">
              <h2 className="text-sm font-medium text-muted-foreground">Ano letivo {year} <span className="text-xs">({list.length})</span></h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((i) => (
                  <Card key={i.id} className="flex flex-col overflow-hidden p-0">
                    <div className="relative aspect-[4/3] bg-muted">
                      {i.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.previewUrl} alt="" className="size-full object-cover object-top" />
                      ) : (
                        <div className="grid size-full place-items-center"><FileText className="size-10 text-primary/60" /></div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 font-mono text-xs font-semibold text-primary shadow-sm">#{i.number}</span>
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-4">
                      <div className="min-w-0">
                        <p className="font-medium">{i.title.pt}</p>
                        <p className="text-sm text-muted-foreground">{i.title.en}</p>
                        {i.months.length > 0 && (
                          <p className="mt-1.5 flex flex-wrap gap-1">
                            {monthsSorted(i.months).map((m) => <Badge key={m} variant="outline">{MONTH_NAMES[m - 1]}</Badge>)}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                          {i.sentAt ? <Badge variant="secondary">Publicada a {fmt(i.sentAt)} · {i.sentCount} emails</Badge> : <Badge variant="outline">Rascunho</Badge>}
                          <a href={i.pdfUrl} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">Ver PDF</a>
                        </div>
                      </div>
              <div className="mt-auto flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Editar"
                    onClick={() => setEditing({ id: i.id, number: String(i.number), title: i.title, previewUrl: i.previewUrl, months: i.months, date: i.sentAt ? toDateInput(i.sentAt) : "" })}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant={i.sentAt ? "outline" : "default"}
                    size="sm"
                    disabled={!!sendingId || activeCount === 0}
                    onClick={() => { setSendFor(i); setMode("all"); setPicked(new Set()); setPickQ(""); setAgain(false); }}
                  >
                    {sendingId === i.id ? <><Loader2 className="animate-spin" /> {progress || "A enviar…"}</> : <><Send /> {i.sentAt ? "Reenviar" : "Enviar"}</>}
                  </Button>
                  <ConfirmDialog
                    destructive
                    title="Apagar edição?"
                    description="O PDF também é removido. Os emails já enviados mantêm o link, que deixa de funcionar."
                    confirmLabel="Apagar"
                    onConfirm={() => run(() => deleteIssue(i.id), "Edição apagada")}
                    trigger={<Button variant="ghost" size="icon-sm" aria-label="Apagar"><Trash2 /></Button>}
                  />
                </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
          {issues.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há edições.</p>}
        </TabsContent>

        <TabsContent value="subs" className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Pesquisar por nome ou email" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Button onClick={() => setAdding({ text: "", locale: "pt" })}><UserPlus /> Adicionar emails</Button>
            <Button variant="outline" onClick={() => exportCsv(filtered)} disabled={filtered.length === 0}><Download /> Exportar CSV</Button>
          </div>
          <Card className="divide-y p-0">
            {filtered.map((s) => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.name}</p>
                  <p className="truncate text-muted-foreground">{s.email}</p>
                </div>
                <Badge variant={s.source === "admin" ? "secondary" : "outline"}>{s.source === "admin" ? "Adicionado por admin" : "Site"}</Badge>
                <Badge variant="outline" className="uppercase">{s.locale}</Badge>
                <span className="hidden text-muted-foreground sm:block">{fmt(s.subscribedAt)}</span>
                {!s.active && <Badge variant="secondary">Cancelou</Badge>}
                {s.active && !s.confirmed && <Badge variant="outline" className="border-primary/40 text-primary">Por confirmar</Badge>}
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
        open={!!sendFor}
        onClose={() => setSendFor(null)}
        title={sendFor ? `${sendFor.sentAt ? "Reenviar" : "Enviar"} edição #${sendFor.number}` : "Enviar"}
        submitLabel={mode === "all" ? `Enviar a ${activeCount}` : `Enviar a ${picked.size}`}
        wide
        onSubmit={() => {
          if (!sendFor) return;
          if (mode === "pick" && picked.size === 0) return toast.error("Seleciona pelo menos um email");
          const issue = sendFor;
          const opts = {
            ...(mode === "pick" ? { subscriberIds: [...picked] } : {}),
            ...(again ? { resendTag: Math.random().toString(36).slice(2, 10) } : {}),
          };
          setSendFor(null);
          void send(issue, opts);
        }}
      >
        {sendFor && (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              {([
                ["all", `Todos os subscritores ativos (${activeCount})`],
                ["pick", "Escolher os emails"],
              ] as const).map(([m, label]) => (
                <label key={m} className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm ${mode === m ? "border-primary bg-primary/5" : ""}`}>
                  <input type="radio" name="send-mode" checked={mode === m} onChange={() => { setMode(m); if (m === "pick") setAgain(true); }} />
                  {label}
                </label>
              ))}
            </div>
            {mode === "pick" && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Input placeholder="Procurar por nome ou email…" value={pickQ} onChange={(e) => setPickQ(e.target.value)} className="min-w-0 flex-1" />
                  <Button type="button" variant="outline" size="sm" onClick={() => setPicked((p) => new Set([...p, ...pickable.map((s) => s.id)]))}>Selecionar visíveis</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setPicked(new Set())}>Limpar</Button>
                </div>
                <div className="max-h-64 divide-y overflow-y-auto rounded-xl border">
                  {pickable.map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={picked.has(s.id)}
                        onChange={() => setPicked((p) => { const n = new Set(p); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{s.email}</span>
                        {s.name && <span className="block truncate text-xs text-muted-foreground">{s.name}</span>}
                      </span>
                      <span className="text-xs uppercase text-muted-foreground">{s.locale}</span>
                    </label>
                  ))}
                  {pickable.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Nenhum subscritor ativo encontrado.</p>}
                </div>
                <p className="text-xs text-muted-foreground">{picked.size} selecionado(s). Só aparecem subscritores ativos que confirmaram o email.</p>
              </div>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={again} onChange={(e) => setAgain(e.target.checked)} />
              <span>
                Enviar também a quem já recebeu esta edição
                <span className="block text-xs text-muted-foreground">Desligado: quem já a recebeu é ignorado, e só recebem os novos e os que falharam.</span>
              </span>
            </label>
          </>
        )}
      </FormDialog>
      <FormDialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Editar edição #${editing.number || "?"}` : "Editar edição"}
        pending={pending}
        onSubmit={() => {
          if (!editing) return;
          const e = editing;
          run(
            () => updateIssue({ id: e.id, months: e.months, number: Number(e.number), title: e.title, previewUrl: e.previewUrl, publishedAt: e.date ? new Date(`${e.date}T12:00:00`).toISOString() : null }),
            "Edição guardada",
            () => setEditing(null),
          );
        }}
      >
        {editing && (
          <>
            <div className="space-y-1.5">
              <Label>Número da edição *</Label>
              <div className="flex items-center gap-2">
                <span className="text-lg font-semibold text-primary">#</span>
                <Input type="number" min={1} required className="w-28" value={editing.number} onChange={(e) => setEditing({ ...editing, number: e.target.value })} />
              </div>
            </div>
            <LocalizedField label="Nome da newsletter" required value={editing.title} onChange={(title) => setEditing({ ...editing, title })} />
            <div className="space-y-1.5">
              <Label>Data de publicação (a que aparece no site)</Label>
              <Input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} />
              <p className="text-xs text-muted-foreground">Só muda o que se vê no site e a ordem das edições. Não envia emails. Se a apagares, a edição deixa de aparecer no site.</p>
            </div>
            <MonthPicker value={editing.months} onChange={(months) => setEditing({ ...editing, months })} />
            <ImageUpload label="Pré-visualização (imagem da 1.ª página)" folder="newsletter" value={editing.previewUrl} onChange={(previewUrl) => setEditing({ ...editing, previewUrl })} />
          </>
        )}
      </FormDialog>
      <FormDialog
        open={!!adding}
        onClose={() => setAdding(null)}
        title="Adicionar emails à newsletter"
        pending={pending}
        onSubmit={() =>
          adding &&
          run(
            () => addSubscribers(adding),
            undefined,
            (r) => {
              const x = r as unknown as { added: number; existing: number; unsubscribed: number; invalid: string[] };
              toast.success(
                `${x.added} adicionados` +
                  (x.existing ? ` · ${x.existing} já subscritos` : "") +
                  (x.unsubscribed ? ` · ${x.unsubscribed} tinham cancelado (não reativados)` : "") +
                  (x.invalid.length ? ` · ${x.invalid.length} inválidos` : ""),
              );
              setAdding(null);
            },
          )
        }
      >
        {adding && (
          <>
            <div className="space-y-1.5">
              <Label>Emails</Label>
              <Textarea
                rows={9}
                placeholder={"ana@exemplo.com\nRui Costa, rui@exemplo.com\n(ou cola o CSV exportado do Substack)"}
                value={adding.text}
                onChange={(e) => setAdding({ ...adding, text: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Um por linha, ou «Nome, email». Quem já subscreveu é ignorado e quem cancelou não é reativado. Só adiciones pessoas que pediram para receber a newsletter: cada email inclui sempre o link para cancelar.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Língua dos emails</Label>
              <Select value={adding.locale} onValueChange={(v) => setAdding({ ...adding, locale: v as "pt" | "en" })}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pt">Português</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        )}
      </FormDialog>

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
              r = await createIssue({ title: d.title, pdfUrl: d.pdfUrl!, previewUrl: d.previewUrl, months: d.months });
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
            <MonthPicker value={draft.months} onChange={(months) => setDraft({ ...draft, months })} />
            <ImageUpload label="Pré-visualização (imagem da 1.ª página, opcional)" folder="newsletter" value={draft.previewUrl} onChange={(previewUrl) => setDraft({ ...draft, previewUrl })} />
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
