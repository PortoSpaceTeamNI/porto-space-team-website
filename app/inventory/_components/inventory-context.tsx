"use client";

import { createContext, useContext, useMemo } from "react";
import { can as roleCan, type Permission } from "@/lib/authz";
import type { Role } from "@/db/schema";
import type { Actor, DepartmentRef, ProjectRef } from "@/lib/inventory/ownership";

export type PathOption = { id: number; parentId: number | null; name: string; path: string };

export type InventoryContextValue = {
  user: { id: string; name: string; email: string; role: Role };
  actor: Actor;
  projects: ProjectRef[];
  departments: DepartmentRef[];
  locations: PathOption[];
  categories: PathOption[];
};

const Ctx = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ value, children }: { value: InventoryContextValue; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Dados partilhados por toda a área /inventory (quem sou, projetos, departamentos, sítios, categorias). */
export function useInventory() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useInventory fora de <InventoryProvider>");
  const role = v.user.role;
  return useMemo(() => ({ ...v, can: (p: Permission) => roleCan(role, p) }), [v, role]);
}
