import { Facebook, Instagram, Linkedin } from "lucide-react";
import { cn } from "@/lib/utils";
import { getBrand } from "@/lib/data";

const ICONS = { instagram: Instagram, facebook: Facebook, linkedin: Linkedin } as const;

/** Redes sociais da equipa como botões redondos só com ícone (o nome fica no aria-label/tooltip). */
export async function SocialIcons({ label, className, size = "md" }: { label?: string; className?: string; size?: "md" | "lg" }) {
  const brand = await getBrand();
  const links = [
    { key: "instagram", label: "Instagram", href: brand.instagram },
    { key: "facebook", label: "Facebook", href: brand.facebook },
    { key: "linkedin", label: "LinkedIn", href: brand.linkedin },
  ] as const;
  return (
    <ul className={cn("flex flex-wrap items-center gap-2.5", className)} aria-label={label}>
      {links.map((s) => {
        const Icon = ICONS[s.key];
        return (
          <li key={s.key}>
            <a
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              title={s.label}
              className={cn(
                "grid place-items-center rounded-full border bg-card text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary hover:text-primary-foreground hover:shadow-md active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                size === "lg" ? "size-12" : "size-10",
              )}
            >
              <Icon className={size === "lg" ? "size-5" : "size-[18px]"} aria-hidden />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
