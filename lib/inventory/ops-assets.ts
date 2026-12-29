import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { InvAsset, InvAssetStatus } from "@/db/schema";
import { peopleMask } from "./access";
import { loadRefs } from "./context";
import { ChangedError, InventoryError } from "./errors";
import { validateOwner, purposeLabel, resolvePurpose, type Actor, type Owner } from "./ownership";
import { getAssetRow, getItemRow, getLocationRow, liveReservationsOfAsset } from "./repo";
import { overlaps, periodText, planBorrow, todayLisbon } from "./rules";
import { p, rows } from "./sql";
import { assertCanEdit } from "./ops-stock";

/** Unidades (ferramentas, hardware de voo): criar, editar, emprestar, devolver. */

export const ASSET_STATUSES: InvAssetStatus[] = ["available", "on_loan", "broken", "in_repair", "retired"];

function validAssetStatus(s: string): Exclude<InvAssetStatus, "on_loan"> {
  if (s === "on_loan") throw new InventoryError("Usa «emprestar» para pôr uma unidade em empréstimo.");
  if (["available", "broken", "in_repair", "retired"].includes(s)) return s as never;
  throw new InventoryError(`Estado "${s}" desconhecido.`);
}

export type AssetInput = {
  itemId: number;
  serial?: string;
  locationId?: number | null;
  condition?: string;
  status?: InvAssetStatus;
  notes?: string;
  owner?: Owner;
  /** Cria várias unidades iguais de uma vez (ex.: 5 multímetros). 1–50. */
  count?: number;
};

export async function createAssets(actor: Actor, input: AssetInput): Promise<InvAsset[]> {
  const count = input.count ?? 1;
  if (!Number.isInteger(count) || count < 1 || count > 50) throw new InventoryError("O número de unidades tem de estar entre 1 e 50.");
  const status = validAssetStatus(input.status ?? "available");
  const owner = validateOwner(input.owner ?? { projectId: null, departmentId: null });
  await getItemRow(input.itemId);
  if (input.locationId != null) await getLocationRow(input.locationId);
  const out = await rows<{ id: number }>(sql`
    WITH ins AS (
      INSERT INTO inv_asset (item_id, serial, location_id, condition, status, notes, owner_project_id, owner_department_id)
      SELECT ${p.int(input.itemId)}, ${p.text(input.serial?.trim() ?? "")}, ${p.int(input.locationId)}, ${p.text(input.condition?.trim() ?? "")},
             ${p.text(status)}::inv_asset_status, ${p.text(input.notes?.trim() ?? "")}, ${p.int(owner.projectId)}, ${p.uuid(owner.departmentId)}
      FROM generate_series(1, ${p.int(count)})
      RETURNING id, item_id, location_id
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, asset_id, to_location_id, quantity)
      SELECT ${p.text(actor.userId)}, 'asset_create', ins.item_id, ins.id, ins.location_id, 1 FROM ins RETURNING id
    )
    SELECT id FROM ins ORDER BY id`);
  return db.select().from(schema.invAsset).where(sql`${schema.invAsset.id} IN (${sql.join(out.map((o) => sql`${o.id}`), sql`, `)})`).orderBy(schema.invAsset.id);
}

export type AssetUpdate = {
  serial?: string;
  locationId?: number | null;
  condition?: string;
  status?: InvAssetStatus;
  notes?: string;
  owner?: Owner;
  version?: number;
};

/** Edita uma unidade (dono/admin). O estado `on_loan` só muda por emprestar/devolver. */
export async function updateAsset(actor: Actor, assetId: number, input: AssetUpdate): Promise<InvAsset> {
  const cur = await getAssetRow(assetId);
  assertCanEdit(actor, cur);
  let status: InvAssetStatus = cur.status;
  if (input.status != null) {
    if (cur.status === "on_loan") {
      if (input.status !== "on_loan") throw new InventoryError("Está emprestada; devolve-a primeiro.");
    } else status = validAssetStatus(input.status);
  }
  const owner = validateOwner(input.owner ?? { projectId: cur.ownerProjectId, departmentId: cur.ownerDepartmentId });
  const locationId = input.locationId === undefined ? cur.locationId : input.locationId;
  if (locationId != null) await getLocationRow(locationId);
  const out = await rows<{ id: number }>(sql`
    WITH old AS (SELECT * FROM inv_asset WHERE id = ${p.int(assetId)}),
    a AS (
      UPDATE inv_asset SET
        serial = ${p.text(input.serial?.trim() ?? cur.serial)}, location_id = ${p.int(locationId)},
        condition = ${p.text(input.condition?.trim() ?? cur.condition)}, status = ${p.text(status)}::inv_asset_status,
        notes = ${p.text(input.notes?.trim() ?? cur.notes)}, owner_project_id = ${p.int(owner.projectId)},
        owner_department_id = ${p.uuid(owner.departmentId)}, version = version + 1, updated_at = now()
      WHERE id = ${p.int(assetId)} AND (${p.int(input.version)} IS NULL OR version = ${p.int(input.version)})
        AND (status = 'on_loan') = (${p.text(status)} = 'on_loan')
      RETURNING id, item_id, location_id
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, asset_id, from_location_id, to_location_id, note)
      SELECT ${p.text(actor.userId)}, 'asset_update', a.item_id, a.id, old.location_id, a.location_id,
             CASE WHEN old.status::text <> ${p.text(status)} THEN old.status::text || ' → ' || ${p.text(status)} ELSE '' END
      FROM a, old RETURNING id
    )
    SELECT id FROM a`);
  if (out.length === 0) throw new ChangedError();
  return getAssetRow(assetId);
}

/** Apaga uma unidade. Só inventory:admin. */
export async function deleteAsset(actor: Actor, assetId: number): Promise<void> {
  if (!actor.isAdmin) throw new InventoryError("Só os admins do inventário podem apagar unidades.");
  await getAssetRow(assetId);
  await db.delete(schema.invAsset).where(eq(schema.invAsset.id, assetId));
}

export type BorrowInput = {
  assetId: number;
  dueAt?: Date | null;
  projectId?: number | null;
  departmentId?: string | null;
  note?: string;
  overrideReserved?: boolean;
};

/** Empresta uma unidade disponível. Qualquer pessoa. */
export async function borrowAsset(actor: Actor, input: BorrowInput): Promise<{ loanId: number }> {
  if (input.dueAt && input.dueAt.getTime() < Date.now()) throw new InventoryError("A data de devolução já passou.");
  const refs = await loadRefs();
  const why = resolvePurpose(input, refs.projects, refs.departments);
  const a = await getAssetRow(input.assetId);
  if (a.status !== "available") {
    if (a.status === "on_loan") {
      const [l] = await db
        .select({ userId: schema.invLoan.userId, name: schema.user.name })
        .from(schema.invLoan)
        .leftJoin(schema.user, eq(schema.user.id, schema.invLoan.userId))
        .where(and(eq(schema.invLoan.assetId, a.id), sql`${schema.invLoan.returnedAt} IS NULL`))
        .limit(1);
      if (l?.name) throw new InventoryError(`${(await peopleMask())({ userId: l.userId, userName: l.name }).userName} já a tem.`);
    }
    throw new InventoryError(`Está "${a.status}", não disponível.`);
  }
  // reservas a decorrer, e as que começam antes de ela voltar (sem data de devolução, todas)
  const loan = { startsOn: todayLisbon(), until: input.dueAt ? todayLisbon(input.dueAt) : null };
  const extra = (await liveReservationsOfAsset(a.id))
    .filter((r) => overlaps(r, loan))
    .map((r) =>
      planBorrow({
        reservation: r,
        userId: actor.userId,
        purpose: why,
        override: !!input.overrideReserved,
        label: [purposeLabel(r, refs.projects, refs.departments), periodText(r)].filter(Boolean).join(" "),
      }),
    )
    .filter(Boolean)
    .join("; ");
  const note = why.note ? (extra ? `${why.note} (${extra})` : why.note) : extra;
  const out = await rows<{ id: number }>(sql`
    WITH a AS (
      UPDATE inv_asset SET status = 'on_loan', updated_at = now()
      WHERE id = ${p.int(a.id)} AND status = 'available'
      RETURNING id, item_id, location_id
    ), loan AS (
      INSERT INTO inv_loan (asset_id, user_id, project_id, department_id, due_at, note)
      SELECT a.id, ${p.text(actor.userId)}, ${p.int(why.projectId)}, ${p.uuid(why.departmentId)}, ${p.ts(input.dueAt)}, ${p.text(why.note)} FROM a
      RETURNING id
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, asset_id, from_location_id, quantity, project_id, department_id, note)
      SELECT ${p.text(actor.userId)}, 'borrow', a.item_id, a.id, a.location_id, -1, ${p.int(why.projectId)}, ${p.uuid(why.departmentId)}, ${p.text(note)} FROM a
      RETURNING id
    )
    SELECT id FROM loan`);
  if (out.length === 0) throw new InventoryError("Entretanto alguém ficou com ela.");
  return { loanId: out[0].id };
}

/** Devolve uma unidade (opcionalmente para outro sítio). Qualquer pessoa — o registo diz quem. */
export async function giveBackAsset(actor: Actor, assetId: number, toLocationId?: number | null, note = ""): Promise<void> {
  await getAssetRow(assetId);
  if (toLocationId != null) await getLocationRow(toLocationId);
  const out = await rows<{ id: number }>(sql`
    WITH loan AS (
      UPDATE inv_loan SET returned_at = now() WHERE asset_id = ${p.int(assetId)} AND returned_at IS NULL
      RETURNING id, project_id, department_id
    ), a AS (
      UPDATE inv_asset SET status = 'available', location_id = COALESCE(${p.int(toLocationId)}, location_id), updated_at = now()
      WHERE id = ${p.int(assetId)} AND EXISTS (SELECT 1 FROM loan)
      RETURNING id, item_id, location_id
    ), mv AS (
      INSERT INTO inv_movement (user_id, kind, item_id, asset_id, to_location_id, quantity, project_id, department_id, note)
      SELECT ${p.text(actor.userId)}, 'give_back', a.item_id, a.id, a.location_id, 1, loan.project_id, loan.department_id, ${p.text(note)}
      FROM a, loan RETURNING id
    )
    SELECT id FROM a`);
  if (out.length === 0) throw new InventoryError("Não está emprestada.");
}
