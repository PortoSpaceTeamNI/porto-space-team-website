"use client";

import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { uploadImage } from "../_actions/upload";

// A Vercel limita o corpo dos pedidos a ~4.5 MB.
const CLIENT_MAX = 4 * 1024 * 1024;

async function send(file: File, folder: string): Promise<string | null> {
  if (file.size > CLIENT_MAX) {
    toast.error("Imagem demasiado grande (máx. 4 MB). Comprime-a antes.");
    return null;
  }
  const fd = new FormData();
  fd.set("file", file);
  fd.set("folder", folder);
  const r = await uploadImage(fd);
  if (!r.ok) {
    toast.error(r.error);
    return null;
  }
  return r.url;
}

/** Upload de uma imagem única, com pré-visualização. */
export function ImageUpload({
  label,
  value,
  onChange,
  folder = "misc",
  className,
  contain,
}: {
  label?: string;
  value: string | null;
  onChange: (url: string | null) => void;
  folder?: string;
  className?: string;
  /** object-contain (logótipos) em vez de cover */
  contain?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    const url = await send(file, folder);
    setBusy(false);
    if (url) onChange(url);
    if (ref.current) ref.current.value = "";
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && <Label>{label}</Label>}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40 text-muted-foreground transition-colors hover:bg-muted"
          aria-label={value ? "Substituir imagem" : "Carregar imagem"}
        >
          {busy ? (
            <Loader2 className="size-5 animate-spin" />
          ) : value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className={cn("size-full", contain ? "object-contain p-1" : "object-cover")} />
          ) : (
            <ImagePlus className="size-5" />
          )}
        </button>
        <div className="flex flex-col items-start gap-1">
          <Button type="button" variant="outline" size="xs" disabled={busy} onClick={() => ref.current?.click()}>
            {value ? "Substituir" : "Carregar"}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="xs" onClick={() => onChange(null)}>
              Remover
            </Button>
          )}
        </div>
      </div>
      <input ref={ref} type="file" hidden accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

/** Lista de imagens (timeline). */
export function ImageListUpload({
  label,
  value,
  onChange,
  folder = "misc",
}: {
  label?: string;
  value: string[];
  onChange: (urls: string[]) => void;
  folder?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const urls: string[] = [];
    for (const f of Array.from(files)) {
      const u = await send(f, folder);
      if (u) urls.push(u);
    }
    setBusy(false);
    if (urls.length) onChange([...value, ...urls]);
    if (ref.current) ref.current.value = "";
  }

  return (
    <div className="space-y-1.5">
      {label && <Label>{label}</Label>}
      <div className="flex flex-wrap gap-2">
        {value.map((u, i) => (
          <div key={u + i} className="group relative size-20 overflow-hidden rounded-lg border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="size-full object-cover" />
            <button
              type="button"
              aria-label="Remover imagem"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 rounded-full bg-background/90 p-0.5 shadow"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => ref.current?.click()}
          disabled={busy}
          className="flex size-20 items-center justify-center rounded-lg border border-dashed text-muted-foreground hover:bg-muted"
          aria-label="Adicionar imagens"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
        </button>
      </div>
      <input ref={ref} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" onChange={(e) => add(e.target.files)} />
    </div>
  );
}
