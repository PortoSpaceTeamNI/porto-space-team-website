"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeToggle } from "./theme-toggle";

export function MobileMenu({
  items,
  applyLabel,
  themeLabel,
}: {
  items: { href: string; label: string }[];
  applyLabel: string;
  themeLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[85%] max-w-sm overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Porto Space Team</SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-1 px-4">
          {items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              onClick={() => setOpen(false)}
              aria-current={pathname === i.href || pathname.startsWith(`${i.href}/`) ? "page" : undefined}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-3.5 text-lg font-medium transition-[background-color,transform] active:scale-[0.98] active:bg-muted hover:bg-muted",
                (pathname === i.href || pathname.startsWith(`${i.href}/`)) && "bg-muted text-primary",
              )}
            >
              {i.label}
              {(pathname === i.href || pathname.startsWith(`${i.href}/`)) && <span aria-hidden className="size-2 rounded-full bg-primary" />}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <LocaleSwitcher />
          <ThemeToggle label={themeLabel} />
          <Button asChild onClick={() => setOpen(false)}>
            <Link href="/apply">{applyLabel}</Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
