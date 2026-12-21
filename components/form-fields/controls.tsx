"use client";

/** Controlos de cliente (com hooks/estado) usados pelos tipos de campo em lib/form-fields/types/*. */
import { FileText, Plus, Trash2, Upload } from "lucide-react";
import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { FormFieldOption, FormFileKind } from "@/db/schema";

/** Seletor de ficheiro do formulário público. */
export function FileControl({
  id,
  accept,
  file,
  onFile,
  invalid,
}: {
  id: string;
  accept: string;
  file: File | null;
  onFile: (f: File | null) => void;
  invalid?: boolean;
}) {
  const t = useTranslations("apply.files");
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("flex min-w-0 items-center gap-3 rounded-2xl border border-dashed p-4", invalid && "border-destructive")}>
      <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 truncate text-sm">{file ? file.name : <span className="text-muted-foreground">{t("none")}</span>}</p>
      <input ref={ref} id={id} type="file" accept={accept} className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()}>
        <Upload /> {file ? t("replace") : t("choose")}
      </Button>
      {file && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("remove")}
          onClick={() => {
            onFile(null);
            if (ref.current) ref.current.value = "";
          }}
        >
          <Trash2 />
        </Button>
      )}
    </div>
  );
}

/** Editor de opções (valor + PT + EN) para campos de escolha. */
export function OptionsEditor({ value, onChange }: { value: FormFieldOption[]; onChange: (v: FormFieldOption[]) => void }) {
  const set = (i: number, patch: Partial<FormFieldOption> | { label: Partial<FormFieldOption["label"]> }) =>
    onChange(
      value.map((o, j) =>
        j !== i ? o : { ...o, ...("label" in patch ? { label: { ...o.label, ...patch.label } } : patch) },
      ),
    );
  return (
    <div className="space-y-2">
      <Label>Opções</Label>
      {value.map((o, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
          <Input value={o.value} placeholder="valor" aria-label="Valor" onChange={(e) => set(i, { value: e.target.value })} />
          <Input value={o.label.pt} placeholder="Português" aria-label="Português" onChange={(e) => set(i, { label: { pt: e.target.value } })} />
          <Input value={o.label.en} placeholder="English" aria-label="Inglês" onChange={(e) => set(i, { label: { en: e.target.value } })} />
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Remover opção" onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, { value: "", label: { pt: "", en: "" } }])}>
        <Plus /> Adicionar opção
      </Button>
      <p className="text-xs text-muted-foreground">
        O valor é o identificador interno (minúsculas/números, não muda); as etiquetas são o que o candidato vê.
      </p>
    </div>
  );
}

export function FileConfigEditor({
  kinds,
  fileKind,
  maxMb,
  maxAllowed,
  onChange,
}: {
  kinds: Record<FormFileKind, { label: string }>;
  fileKind: FormFileKind;
  maxMb: number;
  maxAllowed: number;
  onChange: (p: { fileKind?: FormFileKind; maxMb?: number }) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label>Tipo de ficheiro</Label>
        <select
          value={fileKind}
          onChange={(e) => onChange({ fileKind: e.target.value as FormFileKind })}
          className="dark:bg-input/30 border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm"
        >
          {(Object.keys(kinds) as FormFileKind[]).map((k) => (
            <option key={k} value={k}>
              {kinds[k].label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label>Tamanho máximo (MB)</Label>
        <Input type="number" min={1} max={maxAllowed} value={maxMb} onChange={(e) => onChange({ maxMb: Number(e.target.value) })} />
      </div>
      <p className="col-span-2 text-xs text-muted-foreground">
        Máximo {maxAllowed} MB por ficheiro (e 4,2 MB somando todos), porque os ficheiros seguem no pedido do formulário. Para vídeos ou
        ficheiros grandes usa um campo do tipo «Ligação (URL)» (YouTube, Drive…).
      </p>
    </div>
  );
}
