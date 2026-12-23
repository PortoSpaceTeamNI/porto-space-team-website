import Image from "next/image";
import { ArrowUpRight, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

/** Cartão de uma edição da newsletter, com pré-visualização da 1.ª página. Abre o PDF. */
export function NewsletterCard({
  number,
  title,
  date,
  pdfUrl,
  previewUrl,
  readLabel,
  months,
  featured,
}: {
  number: number;
  title: string;
  date: string;
  pdfUrl: string;
  previewUrl: string | null;
  readLabel: string;
  months?: string[];
  featured?: boolean;
}) {
  return (
    <a
      href={pdfUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("surface group flex h-full flex-col overflow-hidden transition-colors hover:border-primary/40", featured && "border-primary/30")}
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-muted">
        {previewUrl ? (
          <Image
            src={previewUrl}
            alt={title}
            fill
            sizes="(min-width:1024px) 280px, (min-width:640px) 45vw, 94vw"
            className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center">
            <FileText className="size-12 text-primary/60" aria-hidden />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 font-mono text-xs font-semibold text-primary shadow-sm backdrop-blur">#{number}</span>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/30 to-transparent" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {months && months.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-1.5">
            {months.map((m) => (
              <span key={m} className="rounded-full border px-2.5 py-0.5 text-xs capitalize text-muted-foreground">{m}</span>
            ))}
          </p>
        )}
        <p className="mt-2 text-sm text-muted-foreground">{date}</p>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
          {readLabel} <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </a>
  );
}
