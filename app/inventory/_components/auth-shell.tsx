import Image from "next/image";
import { ThemeToggle } from "@/components/site/theme-toggle";
import mark from "@/public/logo-black.png";

/** Moldura das páginas públicas do inventário (registo, verificação), igual à do login. */
export function InventoryAuthShell({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <ThemeToggle label="Alternar tema claro/escuro" className="absolute right-3 top-3 z-10 rounded-full" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent)]"
      />
      <div className="relative mb-8 flex flex-col items-center gap-3 text-center">
        <Image src={mark} alt="" className="size-14 object-contain" priority />
        <div>
          <h1 className="text-2xl font-semibold tracking-[0.06em]">INVENTARIUS</h1>
          <p className="eyebrow mt-1">Porto Space Team</p>
        </div>
      </div>
      <div className="surface relative w-full max-w-sm space-y-5 p-6 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {children}
      </div>
      <p className="relative mt-8 text-xs text-muted-foreground">Inventário interno · Porto Space Team</p>
    </div>
  );
}
