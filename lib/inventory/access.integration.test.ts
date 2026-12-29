/**
 * Acessos e histórico, contra a base de dados REAL de preview/dev. Desligado por omissão:
 *   INV_DB_TESTS=1 bun --env-file=.env.local test --preload ./db/bun-server-only.ts lib/inventory/access.integration
 * As contas são fingidas (nada em `user`); os artigos e as linhas do histórico «TESTE-…» apagam-se no fim.
 */
import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";

const enabled = process.env.INV_DB_TESTS === "1";
const d = enabled ? describe : describe.skip;

d("acessos ao inventário e histórico", () => {
  type Access = import("./access").InventoryAccess;
  let access: Access | null = null;
  let as: (role: import("@/db/schema").Role) => void;
  let stock: typeof import("@/app/inventory/_actions/stock");
  let assets: typeof import("@/app/inventory/_actions/assets");
  let catalog: typeof import("@/app/inventory/_actions/catalog");
  let resv: typeof import("@/app/inventory/_actions/reservations");
  let importer: typeof import("@/app/inventory/_actions/import");
  let queries: typeof import("./queries");
  let history: typeof import("./history");
  let dbm: typeof import("@/db");
  let orm: typeof import("drizzle-orm");
  const tag = `TESTE-ACESSOS-${Date.now()}`;
  const email = `historico-${Date.now()}@example.invalid`;
  const fullName = `${tag} Maria Silva`;
  let userId = "";
  let itemId = 0;
  const extra: number[] = [];
  let toolId = 0;
  let locId = 0;
  let stockId = 0;
  let assetId = 0;

  const actions = async () => (await dbm.db.select().from(dbm.schema.invLog).where(orm.eq(dbm.schema.invLog.userEmail, email)).orderBy(dbm.schema.invLog.id)).map((r) => r);

  beforeAll(async () => {
    dbm = await import("@/db");
    orm = await import("drizzle-orm");
    const real = await import("@/lib/session");
    const session = async () => (access?.kind === "account" ? { user: access.user, role: access.role } : null);
    mock.module("@/lib/session", () => ({ ...real, getSession: session }));
    mock.module("next/headers", () => ({ cookies: async () => ({ get: () => (access?.kind === "viewer" ? { value: key } : undefined) }), headers: async () => new Headers() }));
    mock.module("next/cache", () => ({ revalidatePath() {}, revalidateTag() {}, updateTag() {}, unstable_cache: (fn: unknown) => fn }));
    const key = (await (await import("./guest")).getGuestAccess())?.key;
    [stock, assets, catalog, resv, importer] = await Promise.all([
      import("@/app/inventory/_actions/stock"), import("@/app/inventory/_actions/assets"), import("@/app/inventory/_actions/catalog"),
      import("@/app/inventory/_actions/reservations"), import("@/app/inventory/_actions/import"),
    ]);
    [queries, history] = await Promise.all([import("./queries"), import("./history")]);
    userId = tag;
    await dbm.db.insert(dbm.schema.user).values({ id: userId, name: fullName, email, emailVerified: true, role: "google", approvalStatus: "APPROVED" });
    as = (role) => void (access = { kind: "account", user: { id: userId, name: tag, email }, role });
  });

  afterAll(async () => {
    if (!enabled) return;
    const { eq } = orm;
    for (const id of [itemId, toolId, ...extra]) if (id) await dbm.db.delete(dbm.schema.invItem).where(eq(dbm.schema.invItem.id, id));
    if (locId) await dbm.db.delete(dbm.schema.invLocation).where(eq(dbm.schema.invLocation.id, locId));
    await dbm.db.delete(dbm.schema.invLog).where(eq(dbm.schema.invLog.userEmail, email));
    await dbm.db.delete(dbm.schema.user).where(eq(dbm.schema.user.id, userId));
  });

  const ok = <T extends { ok: boolean }>(r: T) => {
    if (!r.ok) throw new Error((r as unknown as { error: string }).error);
    return r as Extract<T, { ok: true }>;
  };

  test("um admin cria, e cada passo fica no histórico", async () => {
    as("admin");
    itemId = ok(await catalog.createItem({ name: `${tag} parafuso`, kind: "consumable" })).itemId;
    toolId = ok(await catalog.createItem({ name: `${tag} multímetro`, kind: "tool" })).itemId;
    locId = ok(await catalog.createLocation({ name: `${tag} armário` })).locationId;
    stockId = ok(await stock.receive({ itemId, locationId: locId, quantity: 10 })).stockId;
    assetId = ok(await assets.createAssets({ itemId: toolId, locationId: locId })).assetIds[0];
    ok(await catalog.updateItem({ itemId, name: `${tag} parafuso M3`, kind: "consumable" }));
    const log = await actions();
    expect(log.map((r) => r.action)).toEqual(["item.create", "item.create", "location.create", "stock.receive", "asset.create", "item.update"]);
    expect(log[3].label).toBe(`${tag} parafuso (S${stockId})`);
    expect(log[3].details).toBe(`10 pcs · ${tag} armário`);
    expect(log[5].details).toBe(`Nome: «${tag} parafuso» → «${tag} parafuso M3»`);
    expect(log[5].account).toBe("site");
  }, 60_000);

  test("com o Google: tira, reserva, adiciona e edita; remover dá a mensagem", async () => {
    as("google");
    ok(await stock.take({ stockId, quantity: 2, note: "ensaio" }));
    ok(await stock.giveBack({ stockId, quantity: 1 }));
    ok(await assets.borrowAsset({ assetId }));
    const r = ok(await resv.reserve({ stockId, quantity: 3, note: "voo" }));
    ok(await resv.release({ reservationId: r.id }));
    ok(await catalog.updateItem({ itemId, name: `${tag} parafuso M4`, kind: "consumable" }));
    ok(await stock.receive({ itemId, locationId: locId, quantity: 5 }));
    ok(await stock.adjust({ stockId, counted: 12 }));
    const mine = ok(await catalog.createItem({ name: `${tag} do google`, kind: "tool" })).itemId;
    extra.push(mine);
    const unit = ok(await assets.createAssets({ itemId: mine, locationId: locId })).assetIds[0];
    ok(await assets.updateAsset({ assetId: unit, serial: "x" }));
    const { SITE_ACCOUNT_NEEDED } = await import("./gate");
    for (const f of [
      () => stock.writeOff({ stockId, quantity: 1, note: "x" }),
      () => stock.removeStock({ stockId }),
      () => assets.updateAsset({ assetId: unit, status: "retired" }),
      () => assets.createAssets({ itemId: mine, status: "retired" }),
      () => assets.deleteAsset({ assetId: unit }),
    ])
      expect(await f()).toMatchObject({ ok: false, error: SITE_ACCOUNT_NEEDED });
    for (const f of [() => catalog.deleteItem({ itemId }), () => catalog.deleteLocation({ locationId: locId }), () => importer.exportInventory()])
      expect(await f()).toMatchObject({ ok: false, error: "Sem permissão" });
    const log = (await actions()).slice(6);
    expect(log.map((x) => x.action)).toEqual(["stock.take", "stock.return", "loan.borrow", "reservation.create", "reservation.release", "item.update", "stock.receive", "stock.adjust", "item.create", "asset.create", "asset.update"]);
    expect(log.map((x) => x.account)).toEqual(Array(11).fill("google"));
    expect(log[0].details).toBe(`2 pcs · ${tag} armário · ensaio`);
  }, 60_000);

  test("pelo QR: vê, sem nomes, e não faz nada", async () => {
    access = { kind: "viewer", role: null };
    const before = (await actions()).length;
    const { LOGIN_NEEDED } = await import("./gate");
    expect(await stock.take({ stockId, quantity: 1 })).toMatchObject({ ok: false, error: LOGIN_NEEDED });
    expect(await assets.giveBackAsset({ assetId })).toMatchObject({ ok: false, error: LOGIN_NEEDED });
    expect(await catalog.deleteItem({ itemId })).toMatchObject({ ok: false });
    expect((await actions()).length).toBe(before);
    const loan = (await queries.listOpenLoans()).find((l) => l.assetId === assetId)!;
    expect([loan.userId, loan.userName]).toEqual([null, "Alguém"]);
    expect(JSON.stringify(await queries.getAssetDetail(null, assetId)).includes(userId + '"')).toBe(false);
    as("google"); // com o Google vê-se o primeiro e o último nome
    expect((await queries.listOpenLoans()).find((l) => l.assetId === assetId)!.userName).toBe(`${tag} Silva`);
    as("member"); // e a equipa vê toda a gente
    expect((await queries.listOpenLoans()).find((l) => l.assetId === assetId)!.userName).toBe(fullName);
    access = null;
    expect(await stock.take({ stockId, quantity: 1 })).toMatchObject({ ok: false });
  }, 60_000);

  test("apagar o artigo não apaga o histórico, e a pesquisa encontra-o", async () => {
    as("owner");
    const before = (await actions()).length;
    ok(await catalog.deleteItem({ itemId }));
    itemId = 0;
    const { rows } = await history.listHistory({ q: `${tag} parafuso`, group: "item" });
    expect(rows[0].action).toBe("item.delete");
    expect((await actions()).length).toBe(before + 1);
    expect((await history.listHistory({ q: email, account: "google" })).rows.length).toBe(0 + (await actions()).filter((x) => x.account === "google").length);
    expect((await history.listHistory({ q: `${tag}%_` })).rows.length).toBe(0);
  }, 60_000);
});
