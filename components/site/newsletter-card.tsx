import Image from "next/image";
import { ArrowUpRight, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

/** Cartão de uma edição da newsletter, com pré-visualização da 1.ª página. Abre o PDF. */
export function NewsletterCard({
  title,
  date,
  pdfUrl,
  previewUrl,
  readLabel,
  months,
  featured,
}: {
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
            sizes="(min-width:1280px) 180px, (min-width:640px) 30vw, 46vw"
            className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center">
            <FileText className="size-10 text-primary/60" aria-hidden />
          </div>
        )}
        {months && months.length > 0 && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-semibold capitalize leading-4 text-primary shadow-sm backdrop-blur">{months.join(" · ")}</span>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/30 to-transparent" />
      </div>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h2 className="text-sm font-semibold leading-snug tracking-tight sm:text-base">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{date}</p>
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
          {readLabel} <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </a>
  );
}
