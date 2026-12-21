"use client";

import { useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string };

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * Menu principal (desktop): um fundo que desliza até ao item sobre o qual estás (rato ou teclado),
 * indicador vermelho na página atual e feedback ao clicar. Respeita `prefers-reduced-motion`.
 */
export function NavLinks({ items }: { items: Item[] }) {
  const pathname = usePathname();
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const [shown, setShown] = useState(false);
  const wrap = useRef<HTMLElement>(null);

  const moveTo = (el: HTMLElement) => {
    setPill({ left: el.offsetLeft, width: el.offsetWidth });
    setShown(true);
  };

  return (
    <nav
      ref={wrap}
      className="relative hidden items-center gap-0.5 lg:flex xl:gap-1"
      aria-label="Main"
      onMouseLeave={() => setShown(false)}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node | null)) setShown(false);
      }}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 my-auto h-9 rounded-full bg-muted transition-[transform,width,opacity] duration-300 ease-out motion-reduce:transition-none",
          shown ? "opacity-100" : "opacity-0",
        )}
        style={{ width: pill?.width ?? 0, transform: `translateX(${pill?.left ?? 0}px)` }}
      />
      {items.map((i) => {
        const active = isActive(pathname, i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            onMouseEnter={(e) => moveTo(e.currentTarget)}
            onFocus={(e) => moveTo(e.currentTarget)}
            className={cn(
              "group relative whitespace-nowrap rounded-full px-2.5 py-2 text-sm xl:px-3.5 transition-[color,transform] duration-200 active:scale-95 motion-reduce:transition-none",
              active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {i.label}
            <span
              aria-hidden
              className={cn(
                "absolute inset-x-2.5 -bottom-px xl:inset-x-3.5 h-0.5 origin-center rounded-full bg-primary transition-transform duration-300 motion-reduce:transition-none",
                active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50",
              )}
            />
          </Link>
        );
      })}
    </nav>
  );
}
