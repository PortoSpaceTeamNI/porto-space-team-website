"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { saveApplyTexts, setDepartmentVacancies } from "../../../_actions/departments";
import { FormDialog } from "../../../_components/form-dialog";
import { LocalizedField, type Localized } from "../../../_components/localized-field";
import { useAction } from "../../../_components/use-action";

type Item = { id: string; code: string; name: string; short: Localized; description: Localized; requirements: Localized[]; open: boolean };

export function ApplyTextsManager({ items, canEdit }: { items: Item[]; canEdit: boolean }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<Item | null>(null);

  return (
    <>
      <div className="mb-4">
        <Button asChild variant="ghost" size="sm"><Link href="/admin/applications">← Candidaturas</Link></Button>
      </div>
      <div className="grid gap-3">
        {items.map((d) => {
          const filled = !!(d.description.pt.trim() || d.description.en.trim());
          return (
            <Card key={d.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{d.name}</span>
                  <Badge variant="outline" className="font-mono">{d.code}</Badge>
                  {filled ? <Badge>Texto completo</Badge> : <Badge variant="secondary">Só o texto curto</Badge>}
                  {d.requirements.length > 0 && <Badge variant="outline">{d.requirements.length} requisitos</Badge>}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{(filled ? d.description.pt : d.short.pt) || "—"}</p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={d.open}
                  disabled={!canEdit || pending}
                  onCheckedChange={(open) => run(() => setDepartmentVacancies({ id: d.id, open }), open ? `Vagas abertas: ${d.name}` : `Vagas fechadas: ${d.name}`)}
                />
                <span className={d.open ? "font-medium" : "text-muted-foreground"}>{d.open ? "Vagas abertas" : "Fechado"}</span>
              </label>
              {canEdit && (
                <Button variant="outline" size="sm" onClick={() => setDraft(structuredClone(d))}><Pencil /> Editar</Button>
              )}
            </Card>
          );
        })}
      </div>

      <FormDialog
        wide
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft ? `Candidaturas · ${draft.name}` : ""}
        pending={pending}
        onSubmit={() =>
          draft &&
          run(() => saveApplyTexts({ id: draft.id, description: draft.description, requirements: draft.requirements }), "Texto guardado", () => setDraft(null))
        }
      >
        {draft && (
          <>
            <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
              <b>Texto curto do site:</b> {draft.short.pt}
            </div>
            <LocalizedField
              label="Texto completo para candidatos"
              multiline
              rows={9}
              hint="O que faz o departamento, como é o dia a dia, o que se aprende. Parágrafos separados por linha em branco."
              value={draft.description}
              onChange={(description) => setDraft({ ...draft, description })}
            />
            <div className="space-y-2">
              <Label>O que procuramos (lista)</Label>
              {draft.requirements.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                  <Input placeholder="PT" value={r.pt} onChange={(e) => setDraft({ ...draft, requirements: draft.requirements.map((x, j) => (j === i ? { ...x, pt: e.target.value } : x)) })} />
                  <Input placeholder="EN" value={r.en} onChange={(e) => setDraft({ ...draft, requirements: draft.requirements.map((x, j) => (j === i ? { ...x, en: e.target.value } : x)) })} />
                  <Button type="button" size="icon-sm" variant="ghost" aria-label="Remover" onClick={() => setDraft({ ...draft, requirements: draft.requirements.filter((_, j) => j !== i) })}><Trash2 /></Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" disabled={draft.requirements.length >= 12} onClick={() => setDraft({ ...draft, requirements: [...draft.requirements, { pt: "", en: "" }] })}><Plus /> Acrescentar</Button>
            </div>
          </>
        )}
      </FormDialog>
    </>
  );
}
