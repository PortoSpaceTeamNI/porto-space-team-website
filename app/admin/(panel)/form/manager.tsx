"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LOCKED_KEYS, TYPE_LIST, typeDef, type FieldConfig, type FormFieldDTO } from "@/lib/form-fields";
import { deleteFormField, reorderFormFields, saveFormField, setFormFieldFlag } from "../../_actions/form";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { FormDialog } from "../../_components/form-dialog";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { SortableList } from "../../_components/sortable-list";
import { useAction } from "../../_components/use-action";

type Draft = {
  id?: string;
  key: string;
  type: string;
  system: boolean;
  label: Localized;
  help: Localized;
  placeholder: Localized;
  required: boolean;
  config: FieldConfig;
};

const blank = (type = "text"): Draft => ({
  key: "",
  type,
  system: false,
  label: emptyLocalized(),
  help: emptyLocalized(),
  placeholder: emptyLocalized(),
  required: false,
  config: typeDef(type).newConfig(),
});

export function FormManager({ fields, editable }: { fields: FormFieldDTO[]; editable: boolean }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const items = order ? order.map((id) => fields.find((f) => f.id === id)).filter((f): f is FormFieldDTO => !!f) : fields;

  function edit(f: FormFieldDTO) {
    setDraft({
      id: f.id,
      key: f.key,
      type: f.type,
      system: f.system,
      label: f.label,
      help: f.help ?? emptyLocalized(),
      placeholder: f.placeholder ?? emptyLocalized(),
      required: f.required,
      config: { options: f.options, fileKind: f.fileKind, maxMb: f.maxMb },
    });
  }

  function submit() {
    if (!draft) return;
    run(
      () =>
        saveFormField({
          id: draft.id,
          key: draft.key,
          type: draft.type,
          label: draft.label,
          help: draft.help,
          placeholder: draft.placeholder,
          required: draft.required,
          ...draft.config,
        }),
      "Campo guardado",
      () => setDraft(null),
    );
  }

  const Config = draft ? typeDef(draft.type).Config : undefined;
  const locked = !!draft && LOCKED_KEYS.includes(draft.key);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button disabled={!editable} onClick={() => setDraft(blank())}>
          <Plus /> Novo campo
        </Button>
      </div>

      <SortableList
        items={items}
        getId={(f) => f.id}
        disabled={pending || !editable}
        label="campo"
        className="grid gap-3"
        onReorder={(next) => {
          setOrder(next.map((f) => f.id));
          run(() => reorderFormFields(next.map((f) => f.id)), "Ordem guardada", () => setOrder(null));
        }}
        renderItem={(f, ctx) => {
          const def = typeDef(f);
          const isLocked = LOCKED_KEYS.includes(f.key);
          return (
            <Card className={`flex flex-col gap-3 p-3 sm:flex-row sm:items-center ${f.enabled ? "" : "opacity-60"}`}>
              <div className="flex items-center">
                {ctx.handle}
                {ctx.buttons}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{f.label.pt}</span>
                  <Badge variant="outline">{def.label}</Badge>
                  {f.system && <Badge variant="secondary">De origem</Badge>}
                  {!f.enabled && <Badge variant="secondary">Desativado</Badge>}
                </div>
                <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                  {f.key}
                  {f.type === "select" && f.options ? ` · ${f.options.length} opções` : ""}
                  {def.describe ? ` · ${def.describe(f, "pt")}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={f.required}
                    disabled={pending || isLocked || !editable}
                    onCheckedChange={(v) => run(() => setFormFieldFlag(f.id, "required", v))}
                  />
                  Obrigatório
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={f.enabled}
                    disabled={pending || isLocked || !editable}
                    onCheckedChange={(v) => run(() => setFormFieldFlag(f.id, "enabled", v))}
                  />
                  Ativo
                </label>
                <div className="flex">
                  <Button variant="ghost" size="icon-sm" aria-label="Editar" disabled={!editable} onClick={() => edit(f)}>
                    <Pencil />
                  </Button>
                  {!f.system && (
                    <ConfirmDialog
                      destructive
                      title={`Apagar "${f.label.pt}"?`}
                      description="O campo deixa de aparecer no formulário. As respostas já recebidas ficam guardadas nas candidaturas (e os ficheiros mantêm-se). Para só o esconder, desativa-o."
                      confirmLabel="Apagar"
                      onConfirm={() => run(() => deleteFormField(f.id), "Campo apagado")}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label="Apagar">
                          <Trash2 />
                        </Button>
                      }
                    />
                  )}
                </div>
              </div>
            </Card>
          );
        }}
      />

      <p className="mt-4 text-xs text-muted-foreground">
        A escolha e ordenação dos departamentos, o consentimento e a revisão são fixos no formulário. O nome e o email são sempre obrigatórios.
        Ficheiros seguem no próprio formulário (máx. 4 MB cada, 4,2 MB no total); para vídeos usa um campo «Ligação (URL)».
      </p>

      <FormDialog open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Editar campo" : "Novo campo"} onSubmit={submit} pending={pending} wide>
        {draft && (
          <div className="space-y-4">
            <LocalizedField label="Título" required value={draft.label} onChange={(label) => setDraft({ ...draft, label })} />
            <LocalizedField label="Texto de ajuda" value={draft.help} onChange={(help) => setDraft({ ...draft, help })} />
            {typeDef(draft.type).upload ? null : (
              <LocalizedField label="Texto de exemplo (placeholder)" value={draft.placeholder} onChange={(placeholder) => setDraft({ ...draft, placeholder })} />
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <select
                  value={draft.type}
                  disabled={!!draft.id}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value, config: typeDef(e.target.value).newConfig() })}
                  className="dark:bg-input/30 border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm disabled:opacity-60"
                >
                  {TYPE_LIST.map((t) => (
                    <option key={t.type} value={t.type}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Identificador</Label>
                <Input
                  value={draft.key}
                  disabled={!!draft.id}
                  maxLength={40}
                  placeholder="ex.: video"
                  onChange={(e) => setDraft({ ...draft, key: e.target.value })}
                />
              </div>
              <p className="col-span-2 text-xs text-muted-foreground">
                O tipo e o identificador não mudam depois de criados (as respostas guardadas dependem deles). Letras e números, a começar por letra.
              </p>
            </div>
            {Config && <Config config={draft.config} onChange={(patch) => setDraft({ ...draft, config: { ...draft.config, ...patch } })} />}
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={draft.required} disabled={locked} onCheckedChange={(required) => setDraft({ ...draft, required })} /> Obrigatório
            </label>
          </div>
        )}
      </FormDialog>
    </>
  );
}
