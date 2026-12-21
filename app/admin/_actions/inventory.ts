"use server";

import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { guarded, idSchema } from "../_lib/action";
import { ITEM_STATUSES, STATUS_FROM_TEXT } from "../_lib/inventory-shared";

const { inventoryItem: item, inventoryLoan: loan } = schema;

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const txt = (n: number) => z.string().trim().max(n).transform((v) => (v === "" ? null : v)).nullable().optional().transform((v) => v ?? null);
const dateStr = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida");
const toDate = (v: string | null) => (v ? new Date(`${v}T12:00:00Z`) : null);

const input = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Indica o nome").max(160),
  category: z.string().trim().max(80).transform((v) => v || "Geral"),
  description: txt(2000),
  quantity: z.number().int().min(0, "Quantidade inválida").max(1_000_000),
  minQuantity: z.number().int().min(0).max(1_000_000).nullable().optional().transform((v) => v ?? null),
  location: txt(120),
  status: z.enum(ITEM_STATUSES),
  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),
  serialNumber: txt(120),
  valueEuros: z.number().min(0).max(10_000_000).nullable().optional().transform((v) => v ?? null),
  acquiredAt: dateStr,
  supplier: txt(160),
  photoUrl: txt(500),
  notes: txt(2000),
});
export type InventoryInput = z.input<typeof input>;

/** Próximo número da sequência PST-0001 (max + 1). */
async function nextCodeNumber(): Promise<number> {
  const [r] = await db
    .select({ m: sql<number>`coalesce(max((substring(${item.code} from '^PST-(\\d+)$'))::int), 0)` })
    .from(item);
  return Number(r?.m ?? 0) + 1;
}
const codeOf = (n: number) => `PST-${String(n).padStart(4, "0")}`;

/** Insere linhas (por blocos) atribuindo códigos sequenciais, com retry em conflito de unicidade. */
async function insertWithCodes(rows: Omit<typeof item.$inferInsert, "code">[]) {
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    for (let attempt = 0; ; attempt++) {
      const start = await nextCodeNumber();
      try {
        await db.insert(item).values(chunk.map((r, j) => ({ ...r, code: codeOf(start + j) })));
        break;
      } catch (e) {
        const msg = e instanceof Error ? `${e.message} ${(e.cause as Error | undefined)?.message ?? ""}` : "";
        if (!/duplicate key|unique/i.test(msg) || attempt >= 4) throw e;
      }
    }
  }
}

async function openOut(itemId: string) {
  const [r] = await db
    .select({ n: sql<number>`coalesce(sum(${loan.quantity}), 0)` })
    .from(loan)
    .where(and(eq(loan.itemId, itemId), isNull(loan.returnedAt)));
  return Number(r?.n ?? 0);
}

/** Estado automático: 'loaned' quando todas as unidades saíram; volta a 'available' ao devolver. */
async function syncLoanStatus(itemId: string) {
  const [it] = await db.select({ q: item.quantity, s: item.status }).from(item).where(eq(item.id, itemId));
  if (!it) return;
  const out = await openOut(itemId);
  if (out >= it.q && it.q > 0 && (it.s === "available" || it.s === "loaned")) {
    if (it.s !== "loaned") await db.update(item).set({ status: "loaned" }).where(eq(item.id, itemId));
  } else if (it.s === "loaned") {
    await db.update(item).set({ status: "available" }).where(eq(item.id, itemId));
  }
}

export async function saveInventoryItem(data: InventoryInput) {
  return guarded("inventory:write", async () => {
    const { id, valueEuros, acquiredAt, ...v } = input.parse(data);
    const values = { ...v, valueCents: valueEuros == null ? null : Math.round(valueEuros * 100), acquiredAt: toDate(acquiredAt) };
    if (id) {
      await db.update(item).set(values).where(eq(item.id, id));
      await syncLoanStatus(id);
    } else {
      await insertWithCodes([values]);
    }
  });
}

export async function archiveInventoryItems(ids: string[], archived: boolean) {
  return guarded("inventory:write", async () => {
    const list = z.array(idSchema).min(1).max(1000).parse(ids);
    await db.update(item).set({ archivedAt: archived ? new Date() : null }).where(inArray(item.id, list));
  });
}

export async function deleteInventoryItem(id: string) {
  return guarded("inventory:write", async () => {
    await db.delete(item).where(eq(item.id, idSchema.parse(id)));
  });
}

const bulk = z
  .object({
    status: z.enum(ITEM_STATUSES).optional(),
    category: z.string().trim().min(1).max(80).optional(),
    location: z.string().trim().max(120).optional(),
  })
  .refine((v) => v.status || v.category || v.location !== undefined, "Nada para alterar");

export async function bulkUpdateInventory(ids: string[], patch: z.input<typeof bulk>) {
  return guarded("inventory:write", async () => {
    const list = z.array(idSchema).min(1).max(1000).parse(ids);
    const p = bulk.parse(patch);
    await db
      .update(item)
      .set({
        ...(p.status ? { status: p.status } : {}),
        ...(p.category ? { category: p.category } : {}),
        ...(p.location !== undefined ? { location: p.location || null } : {}),
      })
      .where(inArray(item.id, list));
  });
}

const loanInput = z.object({
  itemId: idSchema,
  borrowerName: z.string().trim().min(1, "Indica quem leva").max(120),
  borrowerEmail: z.string().trim().max(160).email("Email inválido").or(z.literal("")).transform((v) => v || null),
  quantity: z.number().int().min(1, "Quantidade inválida"),
  dueAt: dateStr,
  notes: txt(500),
});
export type LoanInput = z.input<typeof loanInput>;

export async function lendInventoryItem(data: LoanInput) {
  return guarded("inventory:write", async () => {
    const session = await requirePermission("inventory:write");
    const v = loanInput.parse(data);
    const [it] = await db.select({ q: item.quantity, s: item.status, archived: item.archivedAt }).from(item).where(eq(item.id, v.itemId));
    if (!it) throw new Error("Item não encontrado");
    if (it.archived) throw new z.ZodError([{ code: "custom", path: [], message: "Item arquivado" }]);
    const available = it.q - (await openOut(v.itemId));
    if (v.quantity > available) throw new z.ZodError([{ code: "custom", path: [], message: `Só há ${Math.max(available, 0)} unidade(s) disponível(eis)` }]);
    await db.insert(loan).values({
      itemId: v.itemId,
      borrowerName: v.borrowerName,
      borrowerEmail: v.borrowerEmail,
      quantity: v.quantity,
      dueAt: toDate(v.dueAt),
      notes: v.notes,
      createdBy: session.user.id,
    });
    await syncLoanStatus(v.itemId);
  });
}

export async function returnInventoryLoan(loanId: string) {
  return guarded("inventory:write", async () => {
    const id = idSchema.parse(loanId);
    const [l] = await db.update(loan).set({ returnedAt: new Date() }).where(and(eq(loan.id, id), isNull(loan.returnedAt))).returning({ itemId: loan.itemId });
    if (l) await syncLoanStatus(l.itemId);
  });
}

const importRow = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().max(80),
  quantity: z.number().int().min(0).max(1_000_000),
  location: z.string().trim().max(120),
  status: z.string().trim().max(40),
  department: z.string().trim().max(120),
  serialNumber: z.string().trim().max(120),
  valueEuros: z.number().min(0).max(10_000_000).nullable(),
  supplier: z.string().trim().max(160),
  notes: z.string().trim().max(2000),
});
export type InventoryImportRow = z.input<typeof importRow>;

export async function importInventoryItems(rows: InventoryImportRow[]) {
  return guarded("inventory:write", async () => {
    const list = z.array(importRow).min(1, "O ficheiro não tem linhas").max(500, "Máximo de 500 linhas por importação").parse(rows);
    const depts = await db.select({ id: schema.department.id, name: schema.department.name, slug: schema.department.slug, code: schema.department.code }).from(schema.department);
    const findDept = (q: string) => {
      const n = norm(q);
      return n ? (depts.find((d) => [d.name.pt, d.name.en, d.slug, d.code].some((x) => norm(x) === n))?.id ?? null) : null;
    };
    let unknownDept = 0;
    let unknownStatus = 0;
    const values = list.map((r) => {
      const departmentId = findDept(r.department);
      if (r.department && !departmentId) unknownDept++;
      const status = STATUS_FROM_TEXT[norm(r.status)] ?? "available";
      if (r.status && !STATUS_FROM_TEXT[norm(r.status)]) unknownStatus++;
      return {
        name: r.name,
        category: r.category || "Geral",
        quantity: r.quantity,
        location: r.location || null,
        status,
        departmentId,
        serialNumber: r.serialNumber || null,
        valueCents: r.valueEuros == null ? null : Math.round(r.valueEuros * 100),
        supplier: r.supplier || null,
        notes: r.notes || null,
      };
    });
    await insertWithCodes(values);
    return { created: values.length, unknownDept, unknownStatus };
  });
}
