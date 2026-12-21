import { describe, expect, test } from "bun:test";
import { ConflictError } from "./errors";
import { isActive, planAdjust, planBorrow, planMove, planTake, todayLisbon } from "./rules";

describe("reservas ativas", () => {
  const base = { quantity: 1, until: null, releasedAt: null };
  test("sem fim e não libertada = ativa", () => expect(isActive(base, "2026-10-01")).toBe(true));
  test("libertada = inativa", () => expect(isActive({ ...base, releasedAt: new Date() }, "2026-10-01")).toBe(false));
  test("a data de fim é inclusiva", () => {
    expect(isActive({ ...base, until: "2026-10-01" }, "2026-10-01")).toBe(true);
    expect(isActive({ ...base, until: "2026-09-30" }, "2026-10-01")).toBe(false);
  });
  test("hoje em Lisboa tem o formato certo", () => {
    expect(todayLisbon(new Date("2026-07-01T23:30:00Z"))).toBe("2026-07-02"); // já é dia 2 em Lisboa (UTC+1)
    expect(todayLisbon(new Date("2026-01-01T23:30:00Z"))).toBe("2026-01-01");
  });
});

describe("planTake: tirar respeita reservas", () => {
  const stock = { state: "exact" as const, quantity: 10, reserved: 6, override: false };
  test("tirar o que está livre passa", () => {
    expect(planTake({ ...stock, qty: 4 })).toEqual({ fromReservation: 0, fromFree: 4, note: "" });
  });
  test("tirar mais do que o livre pede confirmação", () => {
    expect(() => planTake({ ...stock, qty: 5, summary: () => "6 para INVICTUS" })).toThrow(ConflictError);
    expect(() => planTake({ ...stock, qty: 5 })).toThrow("Só há 4 livre");
  });
  test("com override passa e fica registado", () => {
    expect(planTake({ ...stock, qty: 5, override: true })).toEqual({ fromReservation: 0, fromFree: 5, note: "usou stock reservado" });
  });
  test("tirar de uma reserva gasta-a primeiro", () => {
    const r = planTake({ ...stock, qty: 6, reservation: { quantity: 6 } });
    expect(r).toEqual({ fromReservation: 6, fromFree: 0, note: "" });
  });
  test("tirar da reserva mais do que ela tem usa o livre para o resto", () => {
    expect(planTake({ ...stock, qty: 8, reservation: { quantity: 6 } })).toEqual({ fromReservation: 6, fromFree: 2, note: "" });
    expect(() => planTake({ ...stock, qty: 11, reservation: { quantity: 6 } })).toThrow(ConflictError);
  });
  test("lote não contado não tem livre para proteger", () => {
    expect(planTake({ state: "uncounted", quantity: 0, reserved: 5, qty: 100, override: false }).note).toBe("");
  });
});

describe("planBorrow: emprestar o que está reservado", () => {
  const res = { userId: "u1", projectId: 1, departmentId: "d1", note: "para o voo" };
  const none = { projectId: null, departmentId: null };
  test("sem reserva é livre", () => {
    expect(planBorrow({ reservation: null, userId: "u2", purpose: none, override: false, label: "" })).toBe("");
  });
  test("quem reservou, ou o mesmo departamento, pode", () => {
    expect(planBorrow({ reservation: res, userId: "u1", purpose: none, override: false, label: "X" })).toBe("");
    expect(planBorrow({ reservation: res, userId: "u2", purpose: { projectId: 1, departmentId: "d1" }, override: false, label: "X" })).toBe("");
  });
  test("reserva de projeto: qualquer pessoa desse projeto pode", () => {
    const r = { ...res, departmentId: null };
    expect(planBorrow({ reservation: r, userId: "u2", purpose: { projectId: 1, departmentId: null }, override: false, label: "X" })).toBe("");
  });
  test("outros precisam de confirmação, que fica registada", () => {
    expect(() => planBorrow({ reservation: res, userId: "u2", purpose: none, override: false, label: "INVICTUS · Ground" })).toThrow(ConflictError);
    expect(planBorrow({ reservation: res, userId: "u2", purpose: none, override: true, label: "INVICTUS · Ground" })).toContain("INVICTUS · Ground");
  });
});

describe("planAdjust: contagem", () => {
  const cur = { quantity: 10, state: "exact" as const };
  test("sem mudança não faz nada", () => expect(planAdjust({ current: cur, counted: 10, state: "exact", note: "" })).toEqual({ noop: true }));
  test("regista a diferença", () => {
    expect(planAdjust({ current: cur, counted: 7, state: "exact", note: "" })).toEqual({ noop: false, next: 7, state: "exact", delta: -3, note: "" });
  });
  test("primeira contagem de um lote não contado", () => {
    const r = planAdjust({ current: { quantity: 0, state: "uncounted" }, counted: 25, state: "exact", note: "" });
    expect(r).toMatchObject({ noop: false, delta: 25, note: "primeira contagem" });
  });
  test("marcar como não contado zera sem delta", () => {
    expect(planAdjust({ current: cur, counted: 3, state: "uncounted", note: "" })).toMatchObject({ next: 0, delta: 0, state: "uncounted" });
  });
  test("estimativa fica anotada; negativo é recusado", () => {
    expect(planAdjust({ current: cur, counted: 8, state: "approx", note: "x" })).toMatchObject({ note: "x (estimativa)" });
    expect(() => planAdjust({ current: cur, counted: -1, state: "exact", note: "" })).toThrow();
  });
});

describe("planMove", () => {
  const src = { quantity: 10, state: "exact" as const, locationId: 1 };
  test("já lá está", () => expect(() => planMove({ src, qty: 1, toLocationId: 1, dest: null })).toThrow("Já está lá"));
  test("mais do que há", () => expect(() => planMove({ src, qty: 11, toLocationId: 2, dest: null })).toThrow("Só há 10"));
  test("mover tudo sem igual no destino muda a própria linha", () => {
    expect(planMove({ src, qty: 10, toLocationId: 2, dest: null })).toEqual({ kind: "relocate_whole", qty: 10 });
  });
  test("mover parte cria lote novo", () => {
    expect(planMove({ src, qty: 4, toLocationId: 2, dest: null })).toEqual({ kind: "split", qty: 4, srcLeft: 6 });
  });
  test("junta num lote igual no destino", () => {
    expect(planMove({ src, qty: 4, toLocationId: 2, dest: { quantity: 5, state: "approx" } })).toEqual({
      kind: "merge", qty: 4, destQuantity: 9, destState: "approx", srcLeft: 6,
    });
  });
  test("lote não contado muda inteiro", () => {
    expect(planMove({ src: { ...src, state: "uncounted" }, qty: 1, toLocationId: 2, dest: null })).toEqual({ kind: "relocate", delta: 0 });
  });
});
