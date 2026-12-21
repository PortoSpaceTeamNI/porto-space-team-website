import Image from "next/image";
import mark from "@/public/logo-black.png";
import { cn } from "@/lib/utils";

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image src={mark} alt="" className="size-9 object-contain" priority />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-tight">Porto Space Team</span>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            FEUP · U.Porto
          </span>
        </span>
      )}
    </span>
  );
}
