/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

/**
 * Logótipo de patrocinador com variante dark.
 * Sem variante dark, o logótipo fica num cartão claro para não desaparecer.
 */
export function SponsorLogo({
  name,
  light,
  dark,
  className,
}: {
  name: string;
  light: string;
  dark?: string | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center rounded-xl",
        !dark && "dark:bg-white dark:px-3 dark:py-2",
        className,
      )}
    >
      <img src={light} alt={name} loading="lazy" className={cn("max-h-full max-w-full object-contain", dark && "dark:hidden")} />
      {dark && <img src={dark} alt={name} loading="lazy" className="hidden max-h-full max-w-full object-contain dark:block" />}
    </div>
  );
}
