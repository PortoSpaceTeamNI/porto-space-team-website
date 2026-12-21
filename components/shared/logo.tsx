import Image from "next/image";
import mark from "@/public/logo-black.png";
import { cn } from "@/lib/utils";

export function Logo({ className, compact, src }: { className?: string; compact?: boolean; src?: string | null }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2.5", className)}>
      <Image src={src ?? mark} alt="" width={36} height={36} className="size-9 shrink-0 object-contain" priority unoptimized={!!src} />
      {!compact && (
        <span className="flex shrink-0 flex-col whitespace-nowrap leading-none">
          <span className="text-[15px] font-semibold tracking-tight">Porto Space Team</span>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            FEUP · U.Porto
          </span>
        </span>
      )}
    </span>
  );
}
