"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Permission } from "@/lib/authz";
import { inventoryCan, inventoryDenied, inventoryOffers, LOGIN_NEEDED, type InventoryWho } from "@/lib/inventory/gate";
import type { Actor, DepartmentRef, ProjectRef } from "@/lib/inventory/ownership";

export type PathOption = { id: number; parentId: number | null; name: string; path: string };

export type InventoryContextValue = {
  user: { id: string; name: string; email: string };
  /** A função da conta, ou "viewer" para quem leu o QR (sem conta, só vê). */
  who: InventoryWho;
  actor: Actor;
  projects: ProjectRef[];
  departments: DepartmentRef[];
  locations: PathOption[];
  categories: PathOption[];
};

type Ask = () => void;
const Ctx = createContext<(InventoryContextValue & { ask: Ask }) | null>(null);

/**
 * Página de entrada que volta a onde a pessoa estava. Abrir sempre com carregamento completo (<a> ou
 * `window.location`, nunca <Link>): a moldura de /inventory é a mesma e ficaria por trás, com o pop-up aberto.
 */
export function useSignInHref() {
  const pathname = usePathname();
  const q = useSearchParams().toString();
  return (extra = "") => `/inventory/sign-in?next=${encodeURIComponent(pathname + (q ? `?${q}` : ""))}${extra}`;
}

export function InventoryProvider({ value, children }: { value: InventoryContextValue; children: React.ReactNode }) {
  const [asking, setAsking] = useState(false);
  const signInHref = useSignInHref();
  const ask = useCallback(() => setAsking(true), []);
  const v = useMemo(() => ({ ...value, ask }), [value, ask]);
  return (
    <Ctx.Provider value={v}>
      {children}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Entra para continuar</DialogTitle>
            <DialogDescription>{LOGIN_NEEDED} Voltas logo a esta página.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button asChild className="h-11">
              <a href={signInHref()} onClick={() => setAsking(false)}>Entrar</a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}

/** Dados partilhados por toda a área /inventory (quem sou, projetos, departamentos, sítios, categorias). */
export function useInventory() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useInventory fora de <InventoryProvider>");
  const signInHref = useSignInHref();
  const { who, ask } = v;
  return {
    ...v,
    /** Pode mesmo. */
    can: (p: Permission) => inventoryCan(who, p),
    /** Mostra o botão, mesmo que ao tocar seja preciso entrar (usar com `gate`). */
    offers: (p: Permission) => inventoryOffers(who, p),
    /** Corre `fn` se puder; senão pede para entrar (QR) ou explica porquê (Google). */
    gate: (p: Permission, fn: () => void) => {
      const why = inventoryDenied(who, p);
      if (!why) return fn();
      if (who === "viewer") return ask();
      toast.error(why, who === "google" ? { duration: 8000, action: { label: "Mudar de conta", onClick: () => window.location.assign(signInHref("&switch=1")) } } : undefined);
    },
  };
}

/** Ligação para uma página de edição: abre-a, pede para entrar ou explica, conforme quem é. */
export function GateLink({ permission, href, children, onClick, ...props }: { permission: Permission } & React.ComponentProps<typeof Link>) {
  const { can, gate } = useInventory();
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (!can(permission)) {
          e.preventDefault();
          gate(permission, () => {});
        }
        onClick?.(e);
      }}
      {...props}
      prefetch={can(permission) ? props.prefetch : false}
    >
      {children}
    </Link>
  );
}
