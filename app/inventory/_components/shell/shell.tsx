"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, Search, ScanLine } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Kbd } from "@/components/ui/kbd";
import mark from "@/public/logo-black.png";
import { cn } from "@/lib/utils";
import { useInventory } from "../inventory-context";
import { INVENTORY_NAV, isNavActive, type InventoryNavItem } from "./nav";
import { OPEN_SEARCH_EVENT, SearchDialog } from "./search-dialog";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { UserMenu } from "./user-menu";

function Wordmark() {
  return (
    <Link href="/inventory" className="flex items-center gap-2.5" aria-label="INVENTARIUS — início">
      <Image src={mark} alt="" className="size-8 object-contain" priority />
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-[0.04em]">INVENTARIUS</span>
        <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">Porto Space Team</span>
      </span>
    </Link>
  );
}

function RailLink({ item, active, onNavigate }: { item: InventoryNavItem; active: boolean; onNavigate?: () => void }) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
        active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <item.icon className="size-[18px] shrink-0" aria-hidden />
      {item.label}
    </Link>
  );
}

/** Moldura autónoma do inventário: barra de topo, menu lateral (desktop) e barra inferior (telemóvel). */
export function InventoryShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { can } = useInventory();
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const items = INVENTORY_NAV.filter((i) => can(i.permission));
  const tabs = items.filter((i) => i.tab != null).sort((a, b) => a.tab! - b.tab!);
  const more = items.filter((i) => i.tab == null);
  const moreActive = more.some((i) => isNavActive(i, pathname));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    const onOpen = () => setSearchOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  const tabClass = (active: boolean) =>
    cn(
      "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
      active ? "text-primary" : "text-muted-foreground",
    );

  return (
    <div className="min-h-dvh md:pl-60">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-background focus:px-3 focus:py-2">
        Saltar para o conteúdo
      </a>

      {/* desktop: menu lateral */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-background md:flex">
        <div className="flex h-14 items-center border-b px-4">
          <Wordmark />
        </div>
        <nav aria-label="Inventário" className="flex-1 space-y-1 overflow-y-auto p-3">
          {items.map((i) => (
            <RailLink key={i.href} item={i} active={isNavActive(i, pathname)} />
          ))}
        </nav>
        <p className="border-t p-3 text-[11px] text-muted-foreground">
          Pesquisar: <Kbd>⌘</Kbd> <Kbd>K</Kbd>
        </p>
      </aside>

      {/* topo */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] backdrop-blur box-content md:pl-4">
        <div className="md:hidden">
          <Link href="/inventory" aria-label="INVENTARIUS — início" className="flex items-center">
            <Image src={mark} alt="" className="size-8 object-contain" priority />
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border bg-muted/40 px-4 text-left text-sm text-muted-foreground transition-colors hover:bg-muted md:max-w-md md:flex-none"
          aria-label="Pesquisar no inventário"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="truncate">Pesquisar artigos, sítios, códigos…</span>
          <span className="ml-auto hidden items-center gap-1 md:flex">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
        <div className="hidden flex-1 md:block" />
        <Link href="/inventory/scan" aria-label="Ler código" className="hidden size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground md:grid">
          <ScanLine className="size-5" />
        </Link>
        <ThemeToggle label="Alternar tema claro/escuro" className="size-11 rounded-full text-muted-foreground" />
        <UserMenu />
      </header>

      <main id="conteudo" className="mx-auto w-full max-w-5xl px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 md:pb-10">
        {children}
      </main>

      {/* telemóvel: barra inferior */}
      <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg">
          {tabs
            .filter((t) => t.tab! < 1)
            .map((t) => (
              <Link key={t.href} href={t.href} className={tabClass(isNavActive(t, pathname))} aria-current={isNavActive(t, pathname) ? "page" : undefined}>
                <t.icon className="size-5" aria-hidden />
                {t.label}
              </Link>
            ))}
          <button type="button" className={tabClass(false)} onClick={() => setSearchOpen(true)}>
            <Search className="size-5" aria-hidden />
            Pesquisar
          </button>
          {tabs
            .filter((t) => t.tab! >= 1)
            .map((t) => (
              <Link key={t.href} href={t.href} className={tabClass(isNavActive(t, pathname))} aria-current={isNavActive(t, pathname) ? "page" : undefined}>
                <t.icon className="size-5" aria-hidden />
                {t.label}
              </Link>
            ))}
          <button type="button" className={tabClass(moreActive || moreOpen)} onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
            <Ellipsis className="size-5" aria-hidden />
            Mais
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[80dvh] rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle className="text-base">Mais</SheetTitle>
            <SheetDescription className="sr-only">Outras páginas do inventário</SheetDescription>
          </SheetHeader>
          <div className="grid gap-1 overflow-y-auto px-3 pb-3">
            {more.map((i) => (
              <RailLink key={i.href} item={i} active={isNavActive(i, pathname)} onNavigate={() => setMoreOpen(false)} />
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
