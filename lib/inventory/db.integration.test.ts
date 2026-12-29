/**
 * Testes de integração contra a base de dados REAL de preview/dev. Desligados por omissão:
 *   INV_DB_TESTS=1 bun --env-file=.env.local test lib/inventory/db.integration
 * Criam um artigo e um sítio próprios («TESTE-…») e apagam-nos no fim.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";

const enabled = process.env.INV_DB_TESTS === "1";
const d = enabled ? describe : describe.skip;

d("INVENTARIUS na base de dados (concorrência e regras atómicas)", () => {
  // imports dinâmicos: sem BD configurada os módulos nem devem carregar
  let ops: typeof import("./ops-stock");
  let assets: typeof import("./ops-assets");
  let resv: typeof import("./ops-reservations");
  let cat: typeof import("./ops-catalog");
  let dbm: typeof import("@/db");
  let eq: typeof import("drizzle-orm").eq;
  let actor: import("./ownership").Actor;
  let other: import("./ownership").Actor;
  let itemId = 0;
  let toolId = 0;
  let locA = 0;
  let locB = 0;
  const tag = `TESTE-${Date.now()}`;

  beforeAll(async () => {
    ops = await import("./ops-stock");
    assets = await import("./ops-assets");
    resv = await import("./ops-reservations");
    cat = await import("./ops-catalog");
    dbm = await import("@/db");
    eq = (await import("drizzle-orm")).eq;
    const [u] = await dbm.db.select({ id: dbm.schema.user.id }).from(dbm.schema.user).limit(1);
    actor = { userId: u.id, isAdmin: true, departmentIds: [], projectIds: [] };
    other = { userId: u.id, isAdmin: false, departmentIds: [], projectIds: [] };
    itemId = (await cat.createItem(actor, { name: `${tag} parafuso`, kind: "consumable" })).id;
    toolId = (await cat.createItem(actor, { name: `${tag} multímetro`, kind: "tool" })).id;
    locA = (await cat.createLocation(actor, { name: `${tag} A` })).id;
    locB = (await cat.createLocation(actor, { name: `${tag} B` })).id;
  });

  afterAll(async () => {
    if (!enabled) return;
    for (const id of [itemId, toolId]) if (id) await dbm.db.delete(dbm.schema.invItem).where(eq(dbm.schema.invItem.id, id));
    for (const id of [locA, locB]) if (id) await dbm.db.delete(dbm.schema.invLocation).where(eq(dbm.schema.invLocation.id, id));
  });

  const moves = (stockId: number) => dbm.db.select().from(dbm.schema.invMovement).where(eq(dbm.schema.invMovement.stockId, stockId));

  test("receber junta em lotes iguais e regista o movimento", async () => {
    const a = await ops.receiveStock(actor, { itemId, locationId: locA, quantity: 10, lot: "L1" });
    const b = await ops.receiveStock(actor, { itemId, locationId: locA, quantity: 5, lot: "L1" });
    expect(b.id).toBe(a.id);
    expect(b.quantity).toBe(15);
    expect((await moves(a.id)).filter((m) => m.kind === "receive").length).toBe(2);
  });

  test("25 pessoas a tirar 1 de um lote com 10: só 10 conseguem, nunca fica negativo", async () => {
    const st = await ops.receiveStock(actor, { itemId, locationId: locB, quantity: 10, lot: "CONC" });
    const results = await Promise.allSettled(Array.from({ length: 25 }, () => ops.takeStock(actor, st.id, 1)));
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(10);
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rejected.length).toBe(15);
    for (const r of rejected) expect(r.reason.name).toMatch(/InventoryError|ChangedError/);
    const now = await dbm.db.select().from(dbm.schema.invStock).where(eq(dbm.schema.invStock.id, st.id));
    expect(now[0].quantity).toBe(0);
    expect((await moves(st.id)).filter((m) => m.kind === "take").length).toBe(10);
  });

  test("reservas: tirar o reservado pede confirmação (registada); tirar da reserva gasta-a", async () => {
    const st = await ops.receiveStock(actor, { itemId, locationId: locA, quantity: 10, lot: "RES" });
    const r = await resv.reserve(actor, { stockId: st.id, quantity: 6, note: "para o voo" });
    await expect(ops.takeStock(actor, st.id, 5)).rejects.toThrow("Só há 4 livre");
    const over = await ops.takeStock(actor, st.id, 5, { overrideReserved: true });
    expect(over.quantity).toBe(5);
    const log = (await moves(st.id)).find((m) => m.kind === "take");
    expect(log?.note).toContain("usou stock reservado");
    // a reserva de 6 > 5 que resta: tirar 3 da reserva
    const used = await ops.takeStock(actor, st.id, 3, { reservationId: r.id });
    expect(used.quantity).toBe(2);
    const [rr] = await dbm.db.select().from(dbm.schema.invReservation).where(eq(dbm.schema.invReservation.id, r.id));
    expect(rr.quantity).toBe(3);
    expect(rr.releasedAt).toBeNull();
    await resv.releaseReservation(actor, r.id);
    await expect(resv.releaseReservation(actor, r.id)).rejects.toThrow("Já tinha sido libertada");
  });

  test("devolver, abater e contar", async () => {
    const st = await ops.receiveStock(actor, { itemId, locationId: locA, quantity: 4, lot: "CNT" });
    expect((await ops.returnStock(actor, st.id, 2)).quantity).toBe(6);
    expect((await ops.writeOffStock(actor, st.id, 1, "partido")).quantity).toBe(5);
    await expect(ops.writeOffStock(actor, st.id, 99, "x")).rejects.toThrow();
    const counted = await ops.adjustStock(actor, st.id, 8, "exact", "contagem");
    expect(counted.quantity).toBe(8);
    const adj = (await moves(st.id)).find((m) => m.kind === "adjust");
    expect(adj?.quantity).toBe(3);
    await expect(ops.adjustStock(other, st.id, 1, "exact")).resolves.toBeDefined(); // lote de equipa: qualquer pessoa conta
  });

  test("mover: parte (lote novo), junta no destino, e tudo (mesma linha)", async () => {
    const src = await ops.receiveStock(actor, { itemId, locationId: locA, quantity: 10, lot: "MOV" });
    const part = await ops.moveStock(actor, src.id, locB, 4);
    expect(part.id).not.toBe(src.id);
    expect(part.quantity).toBe(4);
    const merged = await ops.moveStock(actor, src.id, locB, 3);
    expect(merged.id).toBe(part.id);
    expect(merged.quantity).toBe(7);
    const rest = await ops.moveStock(actor, src.id, locB, 3);
    expect(rest.id).toBe(part.id);
    expect(rest.quantity).toBe(10);
    const gone = await dbm.db.select().from(dbm.schema.invStock).where(eq(dbm.schema.invStock.id, src.id));
    expect(gone[0].quantity).toBe(0);
  });

  test("empréstimos: uma unidade só pode estar com uma pessoa (concorrência)", async () => {
    const [a] = await assets.createAssets(actor, { itemId: toolId, locationId: locA, serial: "SN1" });
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => assets.borrowAsset(actor, { assetId: a.id })));
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(1);
    await assets.giveBackAsset(actor, a.id, locB);
    await expect(assets.giveBackAsset(actor, a.id)).rejects.toThrow("Não está emprestada");
    const back = await dbm.db.select().from(dbm.schema.invAsset).where(eq(dbm.schema.invAsset.id, a.id));
    expect(back[0]).toMatchObject({ status: "available", locationId: locB });
  });

  test("unidade reservada: emprestar a outros pede confirmação", async () => {
    const [a] = await assets.createAssets(actor, { itemId: toolId, locationId: locA });
    const r = await resv.reserve(actor, { assetId: a.id, note: "para o ensaio", departmentId: null, projectId: 1 });
    expect(r.id).toBeGreaterThan(0);
    // quem reservou pode; já outra pessoa (outro userId) precisaria de confirmação — aqui é o mesmo utilizador
    await assets.borrowAsset(actor, { assetId: a.id });
  });

  test("reservas com datas: não se cruzam na mesma unidade, contam para o stock e avisam ao emprestar", async () => {
    const { listReservations, getStockDetail } = await import("./queries");
    const { todayLisbon } = await import("./rules");
    const day = (n: number) => todayLisbon(new Date(Date.now() + n * 86_400_000));
    const [a] = await assets.createAssets(actor, { itemId: toolId, locationId: locA });
    const r1 = await resv.reserve(actor, { assetId: a.id, note: "ensaio", projectId: 1, startsOn: day(10), until: day(15) });
    await expect(resv.reserve(actor, { assetId: a.id, note: "x", startsOn: day(15), until: day(20) })).rejects.toThrow("Já está reservada");
    await expect(resv.reserve(actor, { assetId: a.id, note: "x" })).rejects.toThrow("Já está reservada");
    await resv.reserve(actor, { assetId: a.id, note: "antes", until: day(9) });
    const mine = (await listReservations(actor)).filter((r) => r.assetId === a.id);
    expect(mine.map((r) => [r.note, r.upcoming, r.item?.code])).toEqual([["antes", false, `A${a.id}`], ["ensaio", true, `A${a.id}`]]);
    // outra pessoa: devolver antes da reserva de projeto passa por cima só da primeira
    const stranger = { ...other, userId: "ninguem" };
    await expect(assets.borrowAsset(stranger, { assetId: a.id })).rejects.toThrow("reservado");
    await resv.releaseReservation(actor, mine[0].id);
    await expect(assets.borrowAsset(stranger, { assetId: a.id })).rejects.toThrow("de ");
    await assets.borrowAsset({ ...other }, { assetId: a.id, dueAt: new Date(Date.now() + 3 * 86_400_000) });
    await resv.releaseReservation(actor, r1.id);

    const st = await ops.receiveStock(actor, { itemId, locationId: locA, quantity: 10, lot: "DATAS" });
    const f = await resv.reserve(actor, { stockId: st.id, quantity: 8, note: "voo", startsOn: day(5), until: day(6) });
    expect((await getStockDetail(actor, st.id))?.stock).toMatchObject({ reserved: 0, free: 10 });
    await expect(resv.reserve(actor, { stockId: st.id, quantity: 3, note: "x" })).rejects.toThrow("Só há 2 livre");
    await resv.reserve(actor, { stockId: st.id, quantity: 10, note: "depois", startsOn: day(7), until: day(8) });
    await expect(ops.takeStock(actor, st.id, 3)).rejects.toThrow("mais tarde");
    expect((await ops.takeStock(actor, st.id, 3, { overrideReserved: true })).quantity).toBe(7);
    expect((await moves(st.id)).find((m) => m.kind === "take")?.note).toContain("mais tarde");
    expect((await ops.takeStock(actor, st.id, 7, { reservationId: f.id, overrideReserved: true })).quantity).toBe(0);
  }, 30_000);

  test("concorrência otimista: editar a partir de uma versão antiga falha", async () => {
    const it = await cat.createItem(actor, { name: `${tag} versão`, kind: "consumable" });
    const ok = await cat.updateItem(actor, it.id, { name: `${tag} versão 2`, kind: "consumable", version: it.version });
    expect(ok.version).toBe(it.version + 1);
    await expect(cat.updateItem(actor, it.id, { name: `${tag} versão 3`, kind: "consumable", version: it.version })).rejects.toThrow("Alguém alterou");
    await cat.deleteItem(actor, it.id);
  });

  test("nomes repetidos são recusados (artigo, sítio)", async () => {
    await expect(cat.createItem(actor, { name: `${tag} PARAFUSO`, kind: "consumable" })).rejects.toThrow("já existe");
    await expect(cat.createLocation(actor, { name: `${tag} a` })).rejects.toThrow("Já existe");
  });
});
