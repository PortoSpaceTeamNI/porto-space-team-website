import { z } from "zod";

/** Pedaços de zod partilhados pelas actions do inventário. */
export const id = z.number().int().positive();
export const uuid = z.string().uuid();
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (AAAA-MM-DD)");
export const qty = z.number().finite();
export const text = z.string().max(2000);
export const owner = z
  .object({ projectId: id.nullable().optional(), departmentId: uuid.nullable().optional() })
  .transform((o) => ({ projectId: o.projectId ?? null, departmentId: o.departmentId ?? null }));
export const purpose = z.object({
  projectId: id.nullable().optional(),
  departmentId: uuid.nullable().optional(),
  note: text.optional(),
  reservationId: id.nullable().optional(),
  overrideReserved: z.boolean().optional(),
});
export const countState = z.enum(["exact", "approx", "uncounted"]);
export const kind = z.enum(["consumable", "tool", "hazmat", "flight_hw"]);
export const assetStatus = z.enum(["available", "broken", "in_repair", "retired", "on_loan"]);
