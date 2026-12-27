"use client";

import { Copy, Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteTemplate, saveTemplate, type TemplateInput } from "../../../_actions/partnerships";
import { ConfirmDialog } from "../../../_components/confirm-dialog";
import { FormDialog } from "../../../_components/form-dialog";
import { EmptyState } from "../../../_components/page-header";
import { useAction } from "../../../_components/use-action";
import type { TemplateRow } from "../constants";
import { Pick } from "../provider";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copiado`);
  } catch {
    toast.error("Não foi possível copiar. Seleciona o texto à mão.");
  }
}

export function TemplatesView({ items, canWrite, email }: { items: TemplateRow[]; canWrite: boolean; email: string | null }) {
  const { run } = useAction();
  const [locale, setLocale] = useState<string | null>(null);
  const [edit, setEdit] = useState<Partial<TemplateRow> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => items.filter((t) => !locale || t.locale === locale), [items, locale]);
  const groups = useMemo(() => {
    const m = new Map<string, TemplateRow[]>();
    for (const t of list) m.set(t.category ?? "Outros", [...(m.get(t.category ?? "Outros") ?? []), t]);
    return [...m.entries()];
  }, [list]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-44"><Pick value={locale} onChange={setLocale} allowNone placeholder="Todos os idiomas" options={[{ value: "pt", label: "Português" }, { value: "en", label: "English" }]} /></div>
        <span className="text-xs text-muted-foreground">{list.length} modelo{list.length === 1 ? "" : "s"}{email ? ` · email de resposta ${email}` : ""}</span>
        {canWrite && <Button className="ml-auto" onClick={() => setEdit({ locale: "pt" })}><Plus /> Novo modelo</Button>}
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Mail} title="Sem modelos" description="Cria o primeiro modelo de email." />
      ) : (
        groups.map(([cat, rows]) => (
          <section key={cat}>
            <h2 className="mb-2 text-sm font-semibold">{cat} <span className="font-normal text-muted-foreground">({rows.length})</span></h2>
            <ul className="space-y-2">
              {rows.map((t) => (
                <li key={t.id} className="rounded-xl border bg-card p-3.5">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium">{t.name} <Badge variant="outline" className="font-normal uppercase">{t.locale}</Badge></p>
                      <p className="mt-0.5 break-words text-sm text-muted-foreground">Assunto: {t.subject}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      <Button size="sm" variant="outline" onClick={() => copy(t.subject, "Assunto")}><Copy /> Assunto</Button>
                      <Button size="sm" variant="outline" onClick={() => copy(t.body, "Texto")}><Copy /> Texto</Button>
                      <Button size="sm" variant="ghost" onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? "Fechar" : "Ver"}</Button>
                      {canWrite && (
                        <>
                          <Button size="icon" variant="ghost" className="size-8" aria-label="Editar" onClick={() => setEdit(t)}><Pencil /></Button>
                          <ConfirmDialog
                            destructive
                            title="Apagar este modelo?"
                            confirmLabel="Apagar"
                            onConfirm={() => run(() => deleteTemplate(t.id), "Modelo apagado")}
                            trigger={<Button size="icon" variant="ghost" className="size-8" aria-label="Apagar"><Trash2 /></Button>}
                          />
                        </>
                      )}
                    </div>
                  </div>
                  {open === t.id && <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 font-sans text-sm leading-relaxed">{t.body}</pre>}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {edit && <TemplateDialog key={edit.id ?? "new"} init={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function TemplateDialog({ init, onClose }: { init: Partial<TemplateRow>; onClose: () => void }) {
  const { run, pending } = useAction();
  const [f, setF] = useState({ name: init.name ?? "", locale: init.locale ?? "pt", category: init.category ?? "", subject: init.subject ?? "", body: init.body ?? "" });
  return (
    <FormDialog open onClose={onClose} pending={pending} title={init.id ? "Editar modelo" : "Novo modelo"} onSubmit={() => run(() => saveTemplate({ id: init.id, ...f } as TemplateInput), init.id ? "Modelo atualizado" : "Modelo criado", onClose)}>
      <div className="space-y-1.5"><Label>Nome</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={160} autoFocus /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label>Idioma</Label><Pick value={f.locale} onChange={(v) => setF({ ...f, locale: v ?? "pt" })} options={[{ value: "pt", label: "Português" }, { value: "en", label: "English" }]} /></div>
        <div className="space-y-1.5"><Label>Categoria</Label><Input value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} maxLength={80} placeholder="Primeiro contacto, Follow-up…" /></div>
      </div>
      <div className="space-y-1.5"><Label>Assunto</Label><Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} required maxLength={300} /></div>
      <div className="space-y-1.5"><Label>Texto</Label><Textarea rows={12} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} required maxLength={10000} /></div>
    </FormDialog>
  );
}
