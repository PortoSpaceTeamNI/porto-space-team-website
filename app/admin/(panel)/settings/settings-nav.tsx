"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type SettingsNavItem = { href: string; label: string };

/** Sub-menu das Definições (scroll horizontal no telemóvel). */
export function SettingsNav({ items }: { items: SettingsNavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Definições" className="-mx-1 mb-6 overflow-x-auto pb-1">
      <ul className="flex w-max gap-1 px-1">
        {items.map((i) => {
          const active = i.href === "/admin/settings" ? path === i.href : path.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                  active ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
