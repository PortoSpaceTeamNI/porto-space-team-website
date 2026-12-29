import "server-only";
import { peopleMask } from "./access";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { InvCountState, InvStock } from "@/db/schema";
import { loadRefs } from "./context";
import { ChangedError, ForbiddenOwnerError, InventoryError } from "./errors";
import { canEdit, purposeLabel, resolvePurpose, validateOwner, type Actor, type Owner } from "./ownership";
import { applyDelta, fmtQty, joinNotes, positive, round, validCountState } from "./quantity";
import { getItemRow, getLocationRow, getReservationRow, getStockRow, liveReservationsOfStock } from "./repo";
import { isActive, isLive, peakReserved, periodText, planAdjust, planMove, planTake, planUpcoming, todayLisbon } from "./rules";
import { combinedState, p, reservedOnStock, rows } from "./sql";

/**
 * Operações de stock. Qualquer pessoa pode receber, tirar, devolver e mover
 * (o registo deve refletir o que aconteceu); contar, abater e editar detalhes
 * exigem ser dono (ou inventory:admin). Cada operação é uma instrução atómica
 * que escreve também a linha de auditoria em `inv_movement`.
 */

export type PurposeInput = {
  projectId?: number | null;
  departmentId?: string | null;
  note?: string;
  /** Tira primeiro desta reserva (só em `takeStock`). */
  reservationId?: number | null;
  /** Confirmado pela pessoa: pode usar o que está reservado para outros. */
  overrideReserved?: boolean;
};

export type ReceiveInput = {
  itemId: number;
  locationId: number;
  quantity: number;
  lot?: string;
  expiresOn?: string | null;
  owner?: Owner;
  note?: string;
  countState?: InvCountState;
};

const staleMessage = "O stock mudou entretanto. Tenta de novo.";

/** Junta num lote igual (artigo, sítio, lote, validade, dono) ou cria um novo. */
export async function receiveStock(actor: Actor, input: ReceiveInput): Promise<InvStock> {
  const state = validCountState(input.countState);
  const qty = state === "uncounted" ? 0 : positive(input.quantity);
  const owner = validateOwner(input.owner ?? { projectId: null, departmentId: null });
  const lot = input.lot?.trim() ?? "";
  const expires = input.expiresOn || null;
  await getItemRow(input.itemId);
  await getLocationRow(input.locationId);
  const merged = combinedState(sql`s.count_state`, sql`${state}::text`);
  const res = await rows<{ id: number }>(sql`
    WITH upd AS (
      UPDATE inv_stock s SET
        count_state = ${merged},
        quantity = CASE WHEN ${merged} = 'uncounted' THEN 0 ELSE s.quantity + ${p.num(qty)} END,
        updated_at = now()
      WHERE s.id = (
        SELECT m.id FROM inv_stock m
        WHERE m.item_id = ${p.int(input.itemId)} AND m.location_id = ${p.int(input.locationId)} AND m.lot = ${p.text(lot)}
          AND m.expires_on IS NOT DISTINCT FROM ${p.date(expires)}
          AND m.owner_project_id IS NOT DISTINCT FROM ${p.int(owner.projectId)}
          AND m.owner_department_id IS NOT DISTINCT FROM ${p.uuid(owner.departmentId)}
        ORDER BY m.id LIMIT 1 FOR UPDATE)
      RETURNING s.id
    ), ins AS (
      INSERT INTO inv_stock (item_id, location_id, quantity, lot, expires_on, owner_project_id, owner_department_id, count_state)
      SELECT ${p.int(input.itemId)}, ${p.int(input.locationId)}, ${p.num(qty)}, ${p.text(lot)}, ${p.date(expires)},
             ${p.int(owner.projectId)}, ${p.uuid(owner.departmentId)}, ${p.text(state)}::inv_count_state
      WHERE NOT EXISTS (SELECT 1 FROM upd)
      RETURNING id
    ), sid AS (SELECT id FROM upd UNION ALL SELECT id FROM ins),
    mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, stock_id, to_location_id, quantity, note)
      SELECT ${p.text(actor.userId)}, 'receive', ${p.int(input.itemId)}, sid.id, ${p.int(input.locationId)}, ${p.num(qty)}, ${p.text(input.note ?? "")}
      FROM sid RETURNING id
    )
    SELECT id FROM sid`);
  return getStockRow(res[0].id);
}

type ChangeKind = "take" | "return" | "write_off";

async function change(actor: Actor, stockId: number, rawQty: number, kind: ChangeKind, why: PurposeInput): Promise<InvStock> {
  const qty = positive(rawQty);
  const delta = kind === "return" ? qty : -qty;
  const refs = await loadRefs();
  const purpose = resolvePurpose(why, refs.projects, refs.departments);
  const st = await getStockRow(stockId);
  const today = todayLisbon();

  // decide o que sai da reserva e o que sai do livre (e se precisa de confirmação)
  applyDelta(st.countState, st.quantity, delta);
  let use = 0;
  let extra = "";
  let reservationId: number | null = null;
  let guardReserved = false;
  if (kind !== "return") {
    const live = await liveReservationsOfStock(st.id);
    const mask = await peopleMask();
    const active = live.filter((x) => isActive(x.r, today));
    const upcoming = live.filter((x) => !isActive(x.r, today));
    const describe = (list: typeof live) =>
      list
        .map((x) => `${[fmtQty(x.r.quantity), "para", purposeLabel(x.r, refs.projects, refs.departments), periodText(x.r)].filter(Boolean).join(" ")} ("${x.r.note}", ${mask({ userId: x.r.userId, userName: x.userName }).userName ?? "?"})`)
        .join("; ");
    const reserved = round(active.reduce((a, x) => a + x.r.quantity, 0));
    let reservation: { id: number; quantity: number; projectId: number | null; departmentId: string | null } | null = null;
    if (why.reservationId != null) {
      const r = await getReservationRow(why.reservationId);
      if (r.stockId !== st.id || !isLive(r, today)) throw new InventoryError("Essa reserva não está ativa para este lote.");
      reservation = r;
    }
    const plan = planTake({
      state: st.countState,
      quantity: st.quantity,
      reserved,
      qty,
      reservation,
      override: !!why.overrideReserved,
      summary: () => describe(active),
    });
    use = plan.fromReservation;
    extra = plan.note;
    if (upcoming.length > 0) {
      const after = live.map((x) => ({ ...x.r, quantity: x.r.id === reservation?.id ? round(x.r.quantity - use) : x.r.quantity }));
      const later = planUpcoming({
        state: st.countState,
        left: round(st.quantity - qty),
        needed: peakReserved(after, { startsOn: today, until: null }),
        override: !!why.overrideReserved,
        summary: () => describe(upcoming),
      });
      extra = extra || later;
    }
    guardReserved = !why.overrideReserved;
    if (reservation) {
      reservationId = reservation.id;
      if (!purpose.projectId && !purpose.departmentId) {
        purpose.projectId = reservation.projectId;
        purpose.departmentId = reservation.departmentId;
      }
    }
  }
  const note = joinNotes(purpose.note, extra);

  const out = await rows<{ id: number }>(sql`
    WITH st AS (
      UPDATE inv_stock s SET
        quantity = CASE s.count_state WHEN 'uncounted' THEN 0
                   WHEN 'approx' THEN GREATEST(s.quantity + ${p.num(delta)}, 0)
                   ELSE s.quantity + ${p.num(delta)} END,
        updated_at = now()
      WHERE s.id = ${p.int(stockId)}
        AND (s.count_state <> 'exact' OR s.quantity + ${p.num(delta)} >= 0)
        AND (NOT ${p.bool(guardReserved)} OR s.count_state = 'uncounted'
             OR ${p.num(qty)} - ${p.num(use)} <= GREATEST(s.quantity - ${reservedOnStock(sql`s.id`, today)}, 0))
        AND (${p.int(reservationId)} IS NULL OR EXISTS (
              SELECT 1 FROM inv_reservation r
              WHERE r.id = ${p.int(reservationId)} AND r.stock_id = s.id AND r.released_at IS NULL
                AND r.quantity >= ${p.num(use)} AND (r.until IS NULL OR r.until >= ${today}::date)))
      RETURNING s.id, s.item_id, s.location_id
    ), res AS (
      UPDATE inv_reservation r SET
        quantity = CASE WHEN r.quantity - ${p.num(use)} = 0 THEN r.quantity ELSE r.quantity - ${p.num(use)} END,
        released_at = CASE WHEN r.quantity - ${p.num(use)} = 0 THEN now() ELSE r.released_at END
      WHERE r.id = ${p.int(reservationId)} AND EXISTS (SELECT 1 FROM st)
      RETURNING r.id
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, stock_id, from_location_id, to_location_id, quantity, project_id, department_id, note, reservation_id)
      SELECT ${p.text(actor.userId)}, ${p.text(kind)}::inv_movement_kind, st.item_id, st.id,
             CASE WHEN ${p.num(delta)} < 0 THEN st.location_id END, CASE WHEN ${p.num(delta)} >= 0 THEN st.location_id END,
             ${p.num(delta)}, ${p.int(purpose.projectId)}, ${p.uuid(purpose.departmentId)}, ${p.text(note)}, ${p.int(reservationId)}
      FROM st RETURNING id
    )
    SELECT id FROM st`);
  if (out.length === 0) {
    // a guarda falhou: voltar a ler para dar a mensagem certa
    const now = await getStockRow(stockId);
    applyDelta(now.countState, now.quantity, delta);
    throw new ChangedError();
  }
  return getStockRow(stockId);
}

/** Tira `quantity` de um lote, para um projeto/departamento; consome a reserva indicada primeiro. */
export const takeStock = (actor: Actor, stockId: number, quantity: number, why: PurposeInput = {}) =>
  change(actor, stockId, quantity, "take", why);

/** Devolve sobras ao lote. */
export const returnStock = (actor: Actor, stockId: number, quantity: number, why: PurposeInput = {}) =>
  change(actor, stockId, quantity, "return", { ...why, reservationId: null, overrideReserved: false });

/** Abate (partido, expirado, perdido). Só donos/admin. */
export async function writeOffStock(actor: Actor, stockId: number, quantity: number, note: string, overrideReserved = false) {
  const st = await getStockRow(stockId);
  assertCanEdit(actor, st);
  return change(actor, stockId, quantity, "write_off", { note, overrideReserved });
}

/** Contagem (inventário): fixa a quantidade e regista a diferença. Só donos/admin. */
export async function adjustStock(actor: Actor, stockId: number, counted: number, state: InvCountState | "" | undefined, note = ""): Promise<InvStock> {
  const st = await getStockRow(stockId);
  assertCanEdit(actor, st);
  const newState = validCountState(state);
  const plan = planAdjust({ current: { quantity: st.quantity, state: st.countState }, counted, state: newState, note });
  if (plan.noop) return st;
  const out = await rows<{ id: number }>(sql`
    WITH st AS (
      UPDATE inv_stock s SET quantity = ${p.num(plan.next)}, count_state = ${p.text(plan.state)}::inv_count_state, updated_at = now()
      WHERE s.id = ${p.int(stockId)} AND s.quantity = ${p.num(st.quantity)} AND s.count_state = ${p.text(st.countState)}::inv_count_state
      RETURNING s.id, s.item_id, s.location_id
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, stock_id, to_location_id, quantity, note)
      SELECT ${p.text(actor.userId)}, 'adjust', st.item_id, st.id, st.location_id, ${p.num(plan.delta)}, ${p.text(plan.note)} FROM st RETURNING id
    )
    SELECT id FROM st`);
  if (out.length === 0) throw new InventoryError("O stock mudou enquanto contavas. Volta a contar.");
  return getStockRow(stockId);
}

/** Move `quantity` para outro sítio, juntando a um lote igual lá. Mover tudo mantém a mesma linha (e etiqueta). */
export async function moveStock(actor: Actor, stockId: number, toLocationId: number, quantity: number, note = ""): Promise<InvStock> {
  const qty = positive(quantity);
  const src = await getStockRow(stockId);
  await getLocationRow(toLocationId);
  const [dest] = await db
    .select()
    .from(schema.invStock)
    .where(
      and(
        eq(schema.invStock.itemId, src.itemId),
        eq(schema.invStock.locationId, toLocationId),
        eq(schema.invStock.lot, src.lot),
        src.expiresOn == null ? sql`${schema.invStock.expiresOn} IS NULL` : eq(schema.invStock.expiresOn, src.expiresOn),
        src.ownerProjectId == null ? sql`${schema.invStock.ownerProjectId} IS NULL` : eq(schema.invStock.ownerProjectId, src.ownerProjectId),
        src.ownerDepartmentId == null ? sql`${schema.invStock.ownerDepartmentId} IS NULL` : eq(schema.invStock.ownerDepartmentId, src.ownerDepartmentId),
      ),
    )
    .limit(1);
  const plan = planMove({
    src: { quantity: src.quantity, state: src.countState, locationId: src.locationId },
    qty,
    toLocationId,
    dest: dest ? { quantity: dest.quantity, state: dest.countState } : null,
  });
  const mv = (stockCol: ReturnType<typeof sql>, mvQty: number) => sql`
    mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, stock_id, from_location_id, to_location_id, quantity, note)
      SELECT ${p.text(actor.userId)}, 'move', ${p.int(src.itemId)}, ${stockCol}, ${p.int(src.locationId)}, ${p.int(toLocationId)}, ${p.num(mvQty)}, ${p.text(note)}
      FROM dst RETURNING id
    )`;
  let query;
  if (plan.kind === "relocate" || plan.kind === "relocate_whole") {
    const whole = plan.kind === "relocate_whole";
    query = sql`
      WITH dst AS (
        UPDATE inv_stock SET location_id = ${p.int(toLocationId)}, updated_at = now()
        WHERE id = ${p.int(stockId)} AND location_id = ${p.int(src.locationId)}
          AND (NOT ${p.bool(whole)} OR quantity = ${p.num(src.quantity)})
        RETURNING id
      ), ${mv(sql`dst.id`, whole ? qty : 0)}
      SELECT id FROM dst`;
  } else if (plan.kind === "merge") {
    query = sql`
      WITH src AS (
        UPDATE inv_stock SET quantity = quantity - ${p.num(plan.qty)}, updated_at = now()
        WHERE id = ${p.int(stockId)} AND location_id = ${p.int(src.locationId)} AND quantity >= ${p.num(plan.qty)}
          AND EXISTS (SELECT 1 FROM inv_stock d WHERE d.id = ${p.int(dest!.id)} AND d.location_id = ${p.int(toLocationId)})
        RETURNING id
      ), dst AS (
        UPDATE inv_stock d SET quantity = ${p.num(plan.destQuantity)}, count_state = ${p.text(plan.destState)}::inv_count_state, updated_at = now()
        WHERE d.id = ${p.int(dest!.id)} AND EXISTS (SELECT 1 FROM src)
        RETURNING d.id
      ), ${mv(sql`dst.id`, plan.qty)}
      SELECT id FROM dst`;
  } else {
    query = sql`
      WITH src AS (
        UPDATE inv_stock SET quantity = quantity - ${p.num(plan.qty)}, updated_at = now()
        WHERE id = ${p.int(stockId)} AND location_id = ${p.int(src.locationId)} AND quantity >= ${p.num(plan.qty)}
        RETURNING id
      ), dst AS (
        INSERT INTO inv_stock (item_id, location_id, quantity, lot, expires_on, owner_project_id, owner_department_id, count_state)
        SELECT o.item_id, ${p.int(toLocationId)}, ${p.num(plan.qty)}, o.lot, o.expires_on, o.owner_project_id, o.owner_department_id, o.count_state
        FROM inv_stock o WHERE o.id = ${p.int(stockId)} AND EXISTS (SELECT 1 FROM src)
        RETURNING id
      ), ${mv(sql`dst.id`, plan.qty)}
      SELECT id FROM dst`;
  }
  const out = await rows<{ id: number }>(query);
  if (out.length === 0) throw new InventoryError(staleMessage);
  return getStockRow(out[0].id);
}

export type StockDetailsInput = {
  lot?: string;
  expiresOn?: string | null;
  owner?: Owner;
  /** Versão com que se abriu o formulário (concorrência otimista). */
  version?: number;
};

/** Edita lote/validade/dono. Só donos/admin. */
export async function updateStockDetails(actor: Actor, stockId: number, input: StockDetailsInput): Promise<InvStock> {
  const cur = await getStockRow(stockId);
  assertCanEdit(actor, cur);
  const owner = validateOwner(input.owner ?? { projectId: cur.ownerProjectId, departmentId: cur.ownerDepartmentId });
  const where = [eq(schema.invStock.id, stockId)];
  if (input.version != null) where.push(eq(schema.invStock.version, input.version));
  const [row] = await db
    .update(schema.invStock)
    .set({
      lot: input.lot?.trim() ?? cur.lot,
      expiresOn: input.expiresOn === undefined ? cur.expiresOn : input.expiresOn || null,
      ownerProjectId: owner.projectId,
      ownerDepartmentId: owner.departmentId,
      version: sql`${schema.invStock.version} + 1`,
    })
    .where(and(...where))
    .returning();
  if (!row) throw new ChangedError();
  return row;
}

/** Apaga um lote: só vazio (a menos que seja admin). Dono/admin. */
export async function deleteStock(actor: Actor, stockId: number): Promise<void> {
  const st = await getStockRow(stockId);
  assertCanEdit(actor, st);
  if (st.quantity !== 0 && !actor.isAdmin) throw new InventoryError("Abate primeiro a quantidade que resta.");
  await db.delete(schema.invStock).where(eq(schema.invStock.id, stockId));
}

export function assertCanEdit(actor: Actor, owned: { ownerProjectId: number | null; ownerDepartmentId: string | null }) {
  if (!canEdit(actor, { projectId: owned.ownerProjectId, departmentId: owned.ownerDepartmentId })) throw new ForbiddenOwnerError();
}
