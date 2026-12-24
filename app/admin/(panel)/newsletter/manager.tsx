"use client";

import { upload } from "@vercel/blob/client";
import { Archive, Download, FileText, Loader2, Pencil, Plus, Search, Send, Trash2, UserPlus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addNewsletterYear, addSubscribers, createIssue, deleteIssue, removeNewsletterYear, removeSubscriber, restoreIssue, sendIssueChunk, updateIssue } from "../../_actions/newsletter";
import { MonthPicker } from "./month-picker";
import { ImageUpload } from "../../_components/image-upload";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { emptyLocalized, type Localized } from "../../_components/localized-field";
import { useAction } from "../../_components/use-action";

type Sub = { id: string; email: string; name: string; locale: string; source: string; confirmed: boolean; subscribedAt: string; active: boolean };
type Issue = { id: string; number: number; title: Localized; pdfUrl: string; previewUrl: string | null; months: number[]; createdAt: string; sentAt: string | null; sentCount: number; archivedAt: string | null };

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

type Delivery = { subId: string; email: string; dates: string[] };
const fmtDateTime = (iso: string) => new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });

const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const monthsSorted = (ms: number[]) => [...ms].sort((a, b) => ((a + 3) % 12) - ((b + 3) % 12));
const toDateInput = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function NewsletterManager({ subscribers, issues, extraYears, deliveries, queued, budgetToday }: { subscribers: Sub[]; issues: Issue[]; extraYears: string[]; deliveries: Record<string, Delivery[]>; queued: Record<string, string[]>; budgetToday: number }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<{ title: Localized; pdfUrl: string | null; previewUrl: string | null; months: number[]; fileName: string; year: string; date: string } | null>(null);
  const [editing, setEditing] = useState<{ id: string; title: Localized; previewUrl: string | null; months: number[]; date: string } | null>(null);
  const [sendFor, setSendFor] = useState<Issue | null>(null);
  const [recipientsFor, setRecipientsFor] = useState<Issue | null>(null);
  const [mode, setMode] = useState<"new" | "all" | "pick">("new");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pickQ, setPickQ] = useState("");
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [newYear, setNewYear] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ text: string; locale: "pt" | "en" } | null>(null);

  const activeIssues = issues.filter((i) => !i.archivedAt);
  const archived = issues.filter((i) => i.archivedAt).sort((a, b) => +new Date(b.sentAt ?? b.createdAt) - +new Date(a.sentAt ?? a.createdAt));

  // agrupar por ano letivo (começa em setembro) da data de publicação, ou de criação se ainda não publicada
  const years = (() => {
    const map = new Map<string, Issue[]>();
    for (const i of [...activeIssues].sort((x, y) => +new Date(y.sentAt ?? y.createdAt) - +new Date(x.sentAt ?? x.createdAt))) {
      const d = new Date(i.sentAt ?? i.createdAt);
      const start = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
      const key = `${start}/${String(start + 1).slice(2)}`;
      map.set(key, [...(map.get(key) ?? []), i]);
    }
    for (const y of extraYears) if (!map.has(y)) map.set(y, []);
    return [...map.entries()].sort((x, y) => y[0].localeCompare(x[0]));
  })();
  const yearKeys = years.map(([k]) => k);
  // data de publicação por omissão para um ano letivo: hoje, se estiver dentro dele; senão 15 de setembro
  const defaultDate = (year: string) => {
    const start = Number(year.slice(0, 4));
    const now = new Date();
    const cur = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
    return start === cur ? toDateInput(now.toISOString()) : `${start}-09-15`;
  };
  const openNew = (year?: string) => {
    const now = new Date();
    const cur = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
    const y = year ?? `${cur}/${String(cur + 1).slice(2)}`;
    setDraft({ title: emptyLocalized(), pdfUrl: null, previewUrl: null, months: [], fileName: "", year: y, date: defaultDate(y) });
  };

  // envio: quem recebe com as opções atuais
  const received = new Set(sendFor ? (deliveries[sendFor.id] ?? []).map((d) => d.subId) : []);
  const eligible = subscribers.filter((s) => s.active && s.confirmed);
  const pendingCount = eligible.filter((s) => !received.has(s.id)).length;
  const recipients = eligible.filter((s) => (mode === "pick" ? picked.has(s.id) : mode === "new" ? !received.has(s.id) : true));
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
    let deferred = 0;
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
        deferred = r.deferred;
        cursor = r.next;
        setProgress(`${totals.sent + totals.skipped + totals.failed} enviados`);
      }
      if (cursor === null) {
        const msg = `Enviados: ${totals.sent}${totals.skipped ? ` · já enviados antes: ${totals.skipped}` : ""}${totals.failed ? ` · falhados: ${totals.failed}` : ""}`;
        const rest = deferred > 0 ? ` · ${deferred} ficam na fila e saem nos próximos dias (limite diário do Resend)` : "";
        if (totals.failed) toast.warning(`${msg}${rest}. Podes voltar a enviar para tentar os que falharam.`);
        else if (deferred > 0) toast.warning(`${msg}${rest}`);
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
          <TabsTrigger value="issues">Edições ({activeIssues.length})</TabsTrigger>
          <TabsTrigger value="subs">Subscritores ({activeCount})</TabsTrigger>
        </TabsList>

        <TabsContent value="issues" className="mt-4 space-y-3">
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setNewYear(String(Math.max(new Date().getFullYear() + 1, ...yearKeys.map((k) => Number(k.slice(0, 4)) + 1))))}><Plus /> Adicionar ano letivo</Button>
            <Button onClick={() => openNew()}><Plus /> Nova edição</Button>
          </div>
          {years.map(([year, list]) => (
            <section key={year} aria-label={`Ano letivo ${year}`} className="space-y-3 pt-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Badge>{year}</Badge> Ano letivo <span className="text-xs">({list.length})</span>
                </h2>
                <ConfirmDialog
                  destructive
                  title={`Remover o ano letivo ${year}?`}
                  description={list.length > 0 ? `As ${list.length} edições deste ano saem do site e passam para «Arquivadas». Só se podem apagar a partir daí e deixam de poder ser enviadas.` : "Este ano letivo ainda não tem edições; deixa de aparecer na lista."}
                  confirmLabel="Remover ano"
                  onConfirm={() => run(() => removeNewsletterYear(year), "Ano letivo removido")}
                  trigger={<Button variant="ghost" size="sm" className="text-muted-foreground"><Archive /> Remover ano</Button>}
                />
              </div>
              {list.length === 0 && <p className="rounded-xl border border-dashed py-6 text-center text-sm text-muted-foreground">Ainda sem edições neste ano letivo.</p>}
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
                      {i.months.length > 0 && (
                        <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold text-primary shadow-sm">{monthsSorted(i.months).map((m) => MONTH_NAMES[m - 1]).join(" · ")}</span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-4">
                      <div className="min-w-0">
                        <p className="font-medium">{i.title.pt}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                          {i.sentAt ? <Badge variant="secondary">No site desde {fmt(i.sentAt)}</Badge> : <Badge variant="outline">Fora do site</Badge>}{i.sentCount > 0 ? <Badge variant="secondary">Enviada a {i.sentCount} pessoas</Badge> : <Badge variant="outline">Por enviar</Badge>}{(queued[i.id]?.length ?? 0) > 0 && <Badge>Na fila: {queued[i.id].length}</Badge>}
                          <a href={i.pdfUrl} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">Ver PDF</a>
                        </div>
                      </div>
              <div className="mt-auto flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Editar"
                    onClick={() => setEditing({ id: i.id, title: i.title, previewUrl: i.previewUrl, months: i.months, date: i.sentAt ? toDateInput(i.sentAt) : "" })}
                  >
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Ver destinatários" title="Quem recebeu e quem falta" onClick={() => setRecipientsFor(i)}>
                    <Users />
                  </Button>
                  {(queued[i.id]?.length ?? 0) > 0 && (
                    <Button variant="outline" size="sm" disabled={!!sendingId || budgetToday <= 0} onClick={() => void send(i)} title={budgetToday <= 0 ? "Hoje já não há emails livres; segue amanhã" : "Envia já o que ainda cabe hoje"}>
                      <Send /> Continuar envio
                    </Button>
                  )}
                  <Button
                    variant={i.sentCount > 0 ? "outline" : "default"}
                    size="sm"
                    disabled={!!sendingId || activeCount === 0}
                    onClick={() => { setSendFor(i); setMode("new"); setPicked(new Set()); setPickQ(""); }}
                  >
                    {sendingId === i.id ? <><Loader2 className="animate-spin" /> {progress || "A enviar…"}</> : <><Send /> {i.sentCount > 0 ? "Reenviar" : "Enviar"}</>}
                  </Button>
                </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
          {activeIssues.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há edições.</p>}
          {archived.length > 0 && (
            <section aria-label="Arquivadas" className="space-y-3 border-t pt-6">
              <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Archive className="size-4" /> Arquivadas <span className="text-xs">({archived.length})</span></h2>
              <p className="text-xs text-muted-foreground">Fora do site e sem envios. É aqui que se apagam as edições (o PDF também é removido, sem volta).</p>
              <Card className="divide-y p-0">
                {archived.map((i) => (
                  <div key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.title.pt}</p>
                      <p className="text-xs text-muted-foreground">
                        {i.sentAt ? `Publicada a ${fmt(i.sentAt)}` : "Nunca publicada"} · arquivada a {fmt(i.archivedAt!)}
                        {i.sentCount > 0 ? ` · enviada a ${i.sentCount} pessoas` : ""}
                      </p>
                    </div>
                    <a href={i.pdfUrl} target="_blank" rel="noreferrer" className="text-xs text-primary underline-offset-4 hover:underline">Ver PDF</a>
                    <Button variant="outline" size="sm" onClick={() => run(() => restoreIssue(i.id), "Edição reposta")}>Repor</Button>
                    <ConfirmDialog
                      destructive
                      title="Apagar edição?"
                      description="O PDF também é removido e não há volta. Os emails já enviados mantêm o link, que deixa de funcionar."
                      confirmLabel="Apagar"
                      onConfirm={() => run(() => deleteIssue(i.id), "Edição apagada")}
                      trigger={<Button variant="ghost" size="icon-sm" aria-label="Apagar"><Trash2 /></Button>}
                    />
                  </div>
                ))}
              </Card>
            </section>
          )}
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
        open={newYear !== null}
        onClose={() => setNewYear(null)}
        title="Adicionar ano letivo"
        submitLabel="Adicionar"
        pending={pending}
        onSubmit={() => {
          const n = Number(newYear);
          run(() => addNewsletterYear(n), "Ano letivo adicionado", () => setNewYear(null));
        }}
      >
        <div className="space-y-1.5">
          <Label>Ano em que começa (setembro)</Label>
          <Input type="number" min={2020} max={2100} required value={newYear ?? ""} onChange={(e) => setNewYear(e.target.value)} className="w-32" />
          <p className="text-xs text-muted-foreground">
            {Number(newYear) >= 2020 ? `Fica criado o ano letivo ${newYear}/${String(Number(newYear) + 1).slice(2)}, para lhe juntares edições.` : "Indica o ano, por exemplo 2027."}
          </p>
        </div>
      </FormDialog>
      <Dialog open={!!recipientsFor} onOpenChange={(o) => !o && setRecipientsFor(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Destinatários · {recipientsFor?.title.pt}</DialogTitle>
          </DialogHeader>
          {recipientsFor && (() => {
            const sent = deliveries[recipientsFor.id] ?? [];
            const got = new Set(sent.map((d) => d.subId));
            const inQueue = new Set(queued[recipientsFor.id] ?? []);
            const missing = subscribers.filter((s) => s.active && s.confirmed && !got.has(s.id));
            return (
              <Tabs defaultValue={missing.length > 0 ? "missing" : "sent"}>
                <TabsList>
                  <TabsTrigger value="sent">Já receberam ({sent.length})</TabsTrigger>
                  <TabsTrigger value="missing">Ainda não receberam ({missing.length})</TabsTrigger>
                </TabsList>
                <TabsContent value="sent" className="mt-3">
                  {sent.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">Esta edição ainda não foi enviada a ninguém.</p>
                  ) : (
                    <ul className="divide-y rounded-xl border text-sm">
                      {sent.map((d) => (
                        <li key={d.subId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2">
                          <span className="min-w-0 break-all">{d.email}</span>
                          <span className="text-xs text-muted-foreground">
                            {fmtDateTime(d.dates[0])}
                            {d.dates.length > 1 && <> · <span className="text-destructive">recebeu {d.dates.length}×</span> (última {fmtDateTime(d.dates[d.dates.length - 1])})</>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
                <TabsContent value="missing" className="mt-3">
                  {missing.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">Todos os subscritores ativos já receberam esta edição.</p>
                  ) : (
                    <ul className="divide-y rounded-xl border text-sm">
                      {missing.map((s) => (
                        <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2">
                          <span className="min-w-0 break-all">{s.email}{s.name && s.name !== s.email.split("@")[0] ? <span className="text-muted-foreground"> · {s.name}</span> : null}</span>
                          <span className="text-xs text-muted-foreground">
                            {inQueue.has(s.id) ? "Na fila (sai nos próximos dias)" : `Subscreveu a ${fmt(s.subscribedAt)}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
              </Tabs>
            );
          })()}
        </DialogContent>
      </Dialog>
      <FormDialog
        open={!!sendFor}
        onClose={() => setSendFor(null)}
        title={sendFor ? `${sendFor.sentCount > 0 ? "Reenviar" : "Enviar"} edição "${sendFor.title.pt}"` : "Enviar"}
        submitLabel={`Enviar a ${recipients.length}`}
        wide
        onSubmit={() => {
          if (!sendFor) return;
          if (mode === "pick" && picked.size === 0) return toast.error("Seleciona pelo menos um email");
          if (recipients.length === 0) return toast.error("Não há ninguém a quem enviar com estas opções");
          const issue = sendFor;
          const opts = {
            ...(mode === "pick" ? { subscriberIds: [...picked] } : {}),
            // "só a quem ainda não recebeu": o anti-duplicado ignora quem já recebeu. "Todos"/"Escolher": envia mesmo a quem já recebeu
            ...(mode === "new" ? {} : { resendTag: Math.random().toString(36).slice(2, 10) }),
          };
          setSendFor(null);
          void send(issue, opts);
        }}
      >
        {sendFor && (
          <>
            <div className="grid gap-2">
              {([
                ["new", `Só a quem ainda não recebeu (${pendingCount})`, "Por exemplo, contactos adicionados ou subscritos depois do envio. Quem já recebeu não recebe outra vez."],
                ["pick", "Escolher os emails", "Recebem os que selecionares, mesmo que já tenham recebido."],
                ["all", `Todos os subscritores ativos (${activeCount})`, "Atenção: quem já recebeu volta a receber."],
              ] as const).map(([m, label, hint]) => (
                <label key={m} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm ${mode === m ? "border-primary bg-primary/5" : ""}`}>
                  <input type="radio" name="send-mode" className="mt-1" checked={mode === m} onChange={() => setMode(m)} />
                  <span>
                    {label}
                    <span className={`block text-xs ${m === "all" ? "text-destructive" : "text-muted-foreground"}`}>{hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
              Limite diário do Resend: máximo de 90 emails por dia para a newsletter (10 ficam livres para os outros avisos).
              {budgetToday > 0 ? ` Hoje ainda dá para enviar ${budgetToday}.` : " Hoje já não há emails livres."}
              {recipients.length > budgetToday && " O que não couber hoje fica na fila e sai nos dias seguintes."}
            </p>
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
          </>
        )}
      </FormDialog>
      <FormDialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Editar edição"
        pending={pending}
        onSubmit={() => {
          if (!editing) return;
          const e = editing;
          run(
            () => updateIssue({ id: e.id, months: e.months, title: e.title, previewUrl: e.previewUrl, publishedAt: e.date ? new Date(`${e.date}T12:00:00`).toISOString() : null }),
            "Edição guardada",
            () => setEditing(null),
          );
        }}
      >
        {editing && (
          <>
            <div className="space-y-1.5">
              <Label>Título *</Label>
              <Input required value={editing.title.pt} placeholder="Newsletter #1" onChange={(e) => setEditing({ ...editing, title: { pt: e.target.value, en: e.target.value } })} />
              <p className="text-xs text-muted-foreground">É o mesmo em português e inglês.</p>
            </div>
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
              r = await createIssue({ title: d.title, pdfUrl: d.pdfUrl!, previewUrl: d.previewUrl, months: d.months, publishedAt: d.date ? new Date(`${d.date}T12:00:00`).toISOString() : undefined });
            } catch {
              return toast.error("Erro de ligação. Tenta novamente.");
            } finally {
              setCreating(false);
            }
            if (!r.ok) return toast.error(r.error);
            setDraft(null);
            toast.success("Edição criada");
            router.refresh();
          })();
        }}
      >
        {draft && (
          <>
            <div className="space-y-1.5">
              <Label>Título *</Label>
              <Input required value={draft.title.pt} placeholder="Newsletter #1" onChange={(e) => setDraft({ ...draft, title: { pt: e.target.value, en: e.target.value } })} />
              <p className="text-xs text-muted-foreground">É o mesmo em português e inglês.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Ano letivo</Label>
                <select
                  className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                  value={draft.year}
                  onChange={(e) => setDraft({ ...draft, year: e.target.value, date: defaultDate(e.target.value) })}
                >
                  {(yearKeys.includes(draft.year) ? yearKeys : [draft.year, ...yearKeys]).map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Data de publicação</Label>
                <Input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
              </div>
            </div>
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
            <p className="rounded-lg border p-3 text-sm text-muted-foreground">Ao guardar, a edição fica logo no site. <strong className="text-foreground">Não envia emails</strong>: para avisar os subscritores, carrega em <em>Enviar</em> na lista.</p>
          </>
        )}
      </FormDialog>
    </>
  );
}
