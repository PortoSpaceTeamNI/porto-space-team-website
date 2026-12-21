"use client";

import { useRef, useState } from "react";
import { Camera, ImageOff, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadItemPhoto } from "../../_actions/photo";

/** Reduz fotos de telemóvel (vários MB) para ≤1600px JPEG antes de enviar. Devolve o original se falhar. */
async function shrink(file: File): Promise<File> {
  try {
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return file;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/** Foto do artigo: tirar/escolher, reduzir no telemóvel e enviar para o armazenamento público. */
export function PhotoField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const small = await shrink(file);
      const fd = new FormData();
      fd.set("file", small);
      const r = await uploadItemPhoto(fd);
      if (r.ok) onChange(r.url);
      else toast.error(r.error);
    } catch {
      toast.error("Não foi possível enviar a foto. Verifica a ligação.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-muted">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Foto do artigo" className="size-full object-cover" />
        ) : (
          <ImageOff className="size-6 text-muted-foreground/60" aria-hidden />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <input ref={input} type="file" accept="image/*" className="sr-only" onChange={pick} aria-label="Escolher foto" tabIndex={-1} />
        <Button type="button" variant="outline" className="h-11 gap-2" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <Camera />} {value ? "Mudar foto" : "Adicionar foto"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" className="h-10 gap-2 text-destructive" disabled={busy} onClick={() => onChange("")}>
            <Trash2 /> Remover
          </Button>
        )}
      </div>
    </div>
  );
}
