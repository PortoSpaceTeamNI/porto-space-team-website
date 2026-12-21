import { AlertTriangle, Cpu, Package, Rocket, Wrench, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { InvAssetStatus, InvCountState, InvKind } from "@/db/schema";
import { fmtQty } from "@/lib/inventory/quantity";
import { ASSET_STATUS_LABELS, COUNT_STATE_LABELS, KIND_LABELS } from "./labels";

export const KIND_ICONS: Record<InvKind, LucideIcon> = {
  consumable: Package,
  tool: Wrench,
  hazmat: AlertTriangle,
  flight_hw: Rocket,
};

export function KindIcon({ kind, className }: { kind: InvKind; className?: string }) {
  const Icon = KIND_ICONS[kind] ?? Cpu;
  return <Icon className={cn("size-4 shrink-0 text-muted-foreground", kind === "hazmat" && "text-amber-600 dark:text-amber-400", className)} aria-hidden />;
}

export function KindBadge({ kind }: { kind: InvKind }) {
  return (
    <Badge variant="outline" className="gap-1">
      <KindIcon kind={kind} className="size-3" /> {KIND_LABELS[kind]}
    </Badge>
  );
}

const STATUS_STYLE: Record<InvAssetStatus, string> = {
  available: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  on_loan: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  broken: "bg-destructive/10 text-destructive",
  in_repair: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  retired: "bg-muted text-muted-foreground",
};

export function AssetStatusBadge({ status }: { status: InvAssetStatus }) {
  return <Badge className={cn("border-transparent", STATUS_STYLE[status])}>{ASSET_STATUS_LABELS[status]}</Badge>;
}

/** Quantidade de um lote respeitando o estado de contagem: "12", "~12" ou "muitos". */
export function qtyText(quantity: number, state: InvCountState, unit?: string): string {
  if (state === "uncounted") return "muitos";
  const base = `${state === "approx" ? "~" : ""}${fmtQty(quantity)}`;
  return unit ? `${base} ${unit}` : base;
}

export function CountStateBadge({ state }: { state: InvCountState }) {
  if (state === "exact") return null;
  return (
    <Badge variant="secondary" className={state === "uncounted" ? "text-amber-700 dark:text-amber-400" : undefined}>
      {COUNT_STATE_LABELS[state]}
    </Badge>
  );
}

export function LowStockBadge() {
  return <Badge className="border-transparent bg-destructive/10 text-destructive">Stock baixo</Badge>;
}
