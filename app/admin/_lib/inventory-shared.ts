/** Constantes e tipos do inventário partilhados entre servidor e cliente. */
export const ITEM_STATUSES = ["available", "in_use", "loaned", "maintenance", "damaged", "lost", "retired"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  available: "Disponível",
  in_use: "Em uso",
  loaned: "Emprestado",
  maintenance: "Manutenção",
  damaged: "Danificado",
  lost: "Perdido",
  retired: "Abatido",
};

export const ITEM_STATUS_STYLE: Record<ItemStatus, string> = {
  available: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  in_use: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  loaned: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  maintenance: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  damaged: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  lost: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  retired: "bg-muted text-muted-foreground",
};

export type InventoryItemRow = {
  id: string;
  code: string;
  name: string;
  category: string;
  quantity: number;
  minQuantity: number | null;
  location: string | null;
  status: ItemStatus;
  departmentId: string | null;
  serialNumber: string | null;
  valueCents: number | null;
  acquiredAt: string | null;
  supplier: string | null;
  photoUrl: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
};

export type InventoryLoanRow = {
  id: string;
  itemId: string;
  borrowerName: string;
  borrowerEmail: string | null;
  quantity: number;
  loanedAt: string;
  dueAt: string | null;
  returnedAt: string | null;
  notes: string | null;
};

const HALF_DAY = 12 * 3600_000;
/** Datas de prazo são guardadas às 12:00 UTC; só é atraso quando o dia já passou. */
export const isOverdue = (l: { dueAt: string | null; returnedAt: string | null }) =>
  !l.returnedAt && !!l.dueAt && new Date(l.dueAt).getTime() < Date.now() - HALF_DAY;

export const isLowStock = (i: { minQuantity: number | null; quantity: number }) =>
  i.minQuantity != null && i.quantity <= i.minQuantity;

export const eur = (cents: number | null | undefined) =>
  cents == null ? "—" : (cents / 100).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" }) : "—";

export const STATUS_FROM_TEXT: Record<string, ItemStatus> = {
  disponivel: "available",
  available: "available",
  "em uso": "in_use",
  in_use: "in_use",
  emprestado: "loaned",
  loaned: "loaned",
  manutencao: "maintenance",
  maintenance: "maintenance",
  danificado: "damaged",
  damaged: "damaged",
  perdido: "lost",
  lost: "lost",
  abatido: "retired",
  retired: "retired",
};
