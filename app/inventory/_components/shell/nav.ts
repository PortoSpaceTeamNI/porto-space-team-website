import { Bookmark, Boxes, Home, MapPin, Map as MapIcon, HandHelping, History, ScanLine, Tags, Upload, type LucideIcon } from "lucide-react";
import type { Permission } from "@/lib/authz";

/**
 * Navegação principal da área /inventory, como DADOS. Para acrescentar uma página,
 * acrescenta uma linha aqui: aparece na barra lateral (desktop) e no menu "Mais" (telemóvel).
 *  - `tab`: posição na barra inferior do telemóvel (as restantes vão para "Mais");
 *  - `exact`: só fica ativo no caminho exato (o Início);
 *  - `permission`: se a pessoa não a tem, o item não aparece.
 */
export type InventoryNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission: Permission;
  exact?: boolean;
  tab?: number;
};

export const INVENTORY_NAV: InventoryNavItem[] = [
  { href: "/inventory", label: "Início", icon: Home, permission: "inventory:read", exact: true, tab: 0 },
  { href: "/inventory/items", label: "Itens", icon: Boxes, permission: "inventory:read", tab: 3 },
  { href: "/inventory/locations", label: "Localizações", icon: MapPin, permission: "inventory:read" },
  { href: "/inventory/map", label: "Mapa", icon: MapIcon, permission: "inventory:read" },
  { href: "/inventory/loans", label: "Empréstimos", icon: HandHelping, permission: "inventory:read" },
  { href: "/inventory/reservations", label: "Reservas", icon: Bookmark, permission: "inventory:read" },
  { href: "/inventory/scan", label: "Ler código", icon: ScanLine, permission: "inventory:read", tab: 2 },
  { href: "/inventory/print", label: "Etiquetas", icon: Tags, permission: "inventory:edit" },
  { href: "/inventory/import", label: "Importar", icon: Upload, permission: "inventory:admin" },
  { href: "/inventory/history", label: "Histórico", icon: History, permission: "inventory:history" },
];

export const isNavActive = (item: Pick<InventoryNavItem, "href" | "exact">, pathname: string) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
