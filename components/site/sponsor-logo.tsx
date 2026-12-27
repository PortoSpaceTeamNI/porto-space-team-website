/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

/**
 * Logótipo de patrocinador com variante dark.
 * Sem variante dark, é o cartão à volta que fica branco no modo escuro (ver sponsors-grid), para o logótipo não desaparecer.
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
        "flex h-full w-full items-center justify-center",
        className,
      )}
    >
      <img src={light} alt={name} loading="lazy" className={cn("max-h-full max-w-full object-contain", dark && "dark:hidden")} />
      {dark && <img src={dark} alt={name} loading="lazy" className="hidden max-h-full max-w-full object-contain dark:block" />}
    </div>
  );
}
