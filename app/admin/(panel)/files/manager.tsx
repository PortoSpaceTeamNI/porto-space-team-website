"use client";

import { Copy, FileText, Trash2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { deleteFile } from "../../_actions/files";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { useAction } from "../../_components/use-action";
import { cn } from "@/lib/utils";

type File = { url: string; pathname: string; size: number; uploadedAt: string };

const isImage = (p: string) => /\.(jpe?g|png|webp|avif|svg|gif)$/i.test(p);
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

export function FilesManager({
  files,
  folders,
  folder,
  error,
  nextCursor,
}: {
  files: File[];
  folders: string[];
  folder: string;
  error: string | null;
  nextCursor: string | null;
}) {
  const { run, pending } = useAction();
  const href = (f: string, cursor?: string) => `/admin/files?${new URLSearchParams({ ...(f ? { folder: f } : {}), ...(cursor ? { cursor } : {}) })}`;

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {folders.map((f) => (
          <Button key={f} asChild size="xs" variant={f === folder ? "default" : "outline"}>
            <Link href={href(f)}>{f || "Todos"}</Link>
          </Button>
        ))}
      </div>
      {error && <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {files.map((f) => (
          <Card key={f.url} className="overflow-hidden p-0">
            <div className={cn("flex aspect-video items-center justify-center bg-muted/50")}>
              {isImage(f.pathname) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.url} alt="" loading="lazy" className="size-full object-contain" />
              ) : (
                <FileText className="size-8 text-muted-foreground" />
              )}
            </div>
            <div className="space-y-1 p-2.5">
              <p className="truncate text-xs font-medium" title={f.pathname}>{f.pathname}</p>
              <p className="text-xs text-muted-foreground">{kb(f.size)} · {new Date(f.uploadedAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}</p>
              <div className="flex gap-1">
                <Button
                  size="xs"
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigator.clipboard.writeText(f.url).then(() => toast.success("URL copiado"))}
                >
                  <Copy /> URL
                </Button>
                <ConfirmDialog
                  destructive
                  title="Apagar ficheiro?"
                  description={f.pathname}
                  confirmLabel="Apagar"
                  onConfirm={() => run(() => deleteFile(f.url), "Ficheiro apagado")}
                  trigger={<Button size="icon-xs" variant="ghost" aria-label="Apagar" disabled={pending}><Trash2 /></Button>}
                />
              </div>
            </div>
          </Card>
        ))}
      </div>
      {!error && files.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Sem ficheiros.</p>}
      {nextCursor && (
        <div className="mt-4 flex justify-center">
          <Button asChild variant="outline"><Link href={href(folder, nextCursor)}>Carregar mais</Link></Button>
        </div>
      )}
    </>
  );
}
