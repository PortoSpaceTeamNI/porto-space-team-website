import "server-only";
import { sql } from "drizzle-orm";
import { loadRefs } from "./context";
import { InventoryError, ForbiddenOwnerError } from "./errors";
import { canRelease, purposeLabel, resolvePurpose, type Actor } from "./ownership";
import { fmtQty, positive, round } from "./quantity";
import { activeReservationOfAsset, getAssetRow, getReservationRow, getStockRow, reservedOn } from "./repo";
import { todayLisbon } from "./rules";
import { p, rows } from "./sql";

/**
 * Reservas: "isto já está destinado a algo". Parte de um lote ou uma unidade
 * inteira, para um projeto/departamento, com nota (para quê) e data de fim opcional.
 */

export type ReserveInput = {
  stockId?: number | null;
  assetId?: number | null;
  /** Ignorada para unidades. */
  quantity?: number;
  projectId?: number | null;
  departmentId?: string | null;
  /** Para quê (obrigatório). */
  note: string;
  until?: string | null;
};

export async function reserve(actor: Actor, input: ReserveInput): Promise<{ id: number }> {
  if ((input.stockId == null) === (input.assetId == null)) throw new InventoryError("Reserva stock ou uma unidade.");
  const note = input.note.trim();
  if (!note) throw new InventoryError("Diz para que é a reserva.");
  const today = todayLisbon();
  if (input.until && input.until < today) throw new InventoryError("A data de fim já passou.");
  const refs = await loadRefs();
  const why = resolvePurpose({ ...input, note }, refs.projects, refs.departments);

  let itemId: number;
  let qty: number;
  if (input.stockId != null) {
    qty = positive(input.quantity ?? 0);
    const st = await getStockRow(input.stockId);
    const reserved = await reservedOn(st.id);
    const free = Math.max(round(st.quantity - reserved), 0);
    if (st.countState !== "uncounted" && qty > free) throw new InventoryError(`Só há ${fmtQty(free)} livre para reservar aqui.`);
    itemId = st.itemId;
  } else {
    const a = await getAssetRow(input.assetId!);
    if (a.status === "retired") throw new InventoryError("Está abatida.");
    const other = await activeReservationOfAsset(a.id);
    if (other) throw new InventoryError(`Já está reservada para ${purposeLabel(other, refs.projects, refs.departments)}.`);
    itemId = a.itemId;
    qty = 1;
  }
  const out = await rows<{ id: number }>(sql`
    WITH r AS (
      INSERT INTO inv_reservation (item_id, stock_id, asset_id, quantity, user_id, project_id, department_id, note, until)
      VALUES (${p.int(itemId)}, ${p.int(input.stockId)}, ${p.int(input.assetId)}, ${p.num(qty)}, ${p.text(actor.userId)},
              ${p.int(why.projectId)}, ${p.uuid(why.departmentId)}, ${p.text(note)}, ${p.date(input.until)})
      RETURNING id
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, stock_id, asset_id, quantity, project_id, department_id, note, reservation_id)
      SELECT ${p.text(actor.userId)}, 'reserve', ${p.int(itemId)}, ${p.int(input.stockId)}, ${p.int(input.assetId)}, ${p.num(qty)},
             ${p.int(why.projectId)}, ${p.uuid(why.departmentId)}, ${p.text(note)}, r.id FROM r RETURNING id
    )
    SELECT id FROM r`);
  return { id: out[0].id };
}

/** Liberta uma reserva: quem a fez, o seu departamento/projeto, ou um admin. */
export async function releaseReservation(actor: Actor, reservationId: number): Promise<void> {
  const r = await getReservationRow(reservationId);
  if (r.releasedAt) throw new InventoryError("Já tinha sido libertada.");
  if (!canRelease(actor, r)) {
    throw new ForbiddenOwnerError("Só o departamento, quem a fez ou um admin pode libertar esta reserva.");
  }
  const out = await rows<{ id: number }>(sql`
    WITH r AS (
      UPDATE inv_reservation SET released_at = now() WHERE id = ${p.int(reservationId)} AND released_at IS NULL
      RETURNING id, item_id, stock_id, asset_id, quantity, project_id, department_id, note
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, stock_id, asset_id, quantity, project_id, department_id, note, reservation_id)
      SELECT ${p.text(actor.userId)}, 'unreserve', r.item_id, r.stock_id, r.asset_id, r.quantity, r.project_id, r.department_id, r.note, r.id FROM r
      RETURNING id
    )
    SELECT id FROM r`);
  if (out.length === 0) throw new InventoryError("Já tinha sido libertada.");
}
