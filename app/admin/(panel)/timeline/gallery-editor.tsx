"use client";

import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { uploadImage } from "../../_actions/upload";
import { DragHandle, moveItem, useSortable } from "../../_components/sortable";

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif";

/** Galeria com upload múltiplo (arrastar ficheiros), reordenação por drag-and-drop/teclado e escolha de capa (a 1.ª imagem). */
export function GalleryEditor({ value, onChange }: { value: string[]; onChange: (urls: string[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string[]>([]);
  const [fileOver, setFileOver] = useState(false);
  const sortable = useSortable(value, onChange);

  async function addFiles(files: FileList | File[] | null) {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    const names = list.map((f) => f.name);
    setUploading((u) => [...u, ...names]);
    const results = await Promise.all(
      list.map(async (f) => {
        try {
          if (f.size > MAX_BYTES) {
            toast.error(`"${f.name}" é demasiado grande (máx. 4 MB).`);
            return null;
          }
          const fd = new FormData();
          fd.set("file", f);
          fd.set("folder", "timeline");
          const r = await uploadImage(fd);
          if (!r.ok) {
            toast.error(`${f.name}: ${r.error}`);
            return null;
          }
          return r.url;
        } catch {
          toast.error(`Falha ao enviar "${f.name}".`);
          return null;
        } finally {
          setUploading((u) => u.filter((n, i) => !(n === f.name && i === u.indexOf(f.name))));
        }
      }),
    );
    const urls = results.filter((u): u is string => !!u && !value.includes(u));
    if (urls.length) {
      onChange([...value, ...urls]);
      toast.success(urls.length === 1 ? "Imagem adicionada" : `${urls.length} imagens adicionadas`);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label>Galeria</Label>
        <span className="text-xs text-muted-foreground">{value.length} {value.length === 1 ? "imagem" : "imagens"}</span>
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {value.map((url, i) => (
          <li
            key={url}
            {...sortable.itemProps(url)}
            className={cn(
              "group relative overflow-hidden rounded-lg border bg-muted transition",
              sortable.dragId === url && "opacity-40",
              sortable.overId === url && sortable.dragId !== url && "ring-2 ring-primary",
            )}
          >
            <div className="relative aspect-[4/3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Imagem ${i + 1}`} draggable={false} className="size-full object-cover" />
            </div>
            {i === 0 && (
              <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                <Star className="size-3" /> Capa
              </span>
            )}
            <button
              type="button"
              aria-label={`Remover imagem ${i + 1}`}
              onClick={() => onChange(value.filter((_, j) => j !== i))}
              className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-background/90 shadow hover:bg-background focus-visible:outline-2 focus-visible:outline-primary"
            >
              <X className="size-3.5" />
            </button>
            <div className="flex items-center justify-between gap-1 border-t bg-background/95 p-1">
              <DragHandle label={`Reordenar imagem ${i + 1}`} onMove={(d) => onChange(moveItem(value, i, i + d))} />
              <div className="flex items-center">
                <button type="button" aria-label="Mover para trás" disabled={i === 0} onClick={() => onChange(moveItem(value, i, i - 1))} className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30">
                  <ArrowLeft className="size-3.5" />
                </button>
                <button type="button" aria-label="Mover para a frente" disabled={i === value.length - 1} onClick={() => onChange(moveItem(value, i, i + 1))} className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30">
                  <ArrowRight className="size-3.5" />
                </button>
                {i > 0 && (
                  <button type="button" aria-label="Definir como capa" title="Definir como capa" onClick={() => onChange(moveItem(value, i, 0))} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-primary">
                    <Star className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
        {uploading.map((n, i) => (
          <li key={`up-${n}-${i}`} className="grid aspect-[4/3] place-items-center rounded-lg border border-dashed bg-muted/50 p-2 text-center" aria-live="polite">
            <div className="flex flex-col items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
              <span className="line-clamp-1 max-w-full break-all">A enviar {n}…</span>
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setFileOver(true);
          }
        }}
        onDragLeave={() => setFileOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setFileOver(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-5 text-sm text-muted-foreground transition hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary",
          fileOver && "border-primary bg-primary/5 text-foreground",
        )}
      >
        <ImagePlus className="size-5" />
        <span>Arrasta imagens para aqui ou clica para escolher</span>
        <span className="text-xs">JPG, PNG, WebP ou AVIF · máx. 4 MB cada · a 1.ª imagem é a capa</span>
      </button>
      <input ref={inputRef} type="file" hidden multiple accept={ACCEPT} onChange={(e) => void addFiles(e.target.files)} />
    </div>
  );
}
