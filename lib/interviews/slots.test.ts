import { describe, expect, test } from "bun:test";
import { generateSlots, partitionConflicts, shiftSlotsByWeeks, type BulkInput } from "./slots";
import { lisbonDayKey, lisbonTimeOfDay, lisbonToDate } from "./lisbon-time";

const NOW = Date.parse("2027-01-01T00:00:00Z");
const base: BulkInput = {
  from: "2027-01-11", // segunda
  to: "2027-01-11",
  windowStart: "14:00",
  windowEnd: "18:00",
  durationMin: 30,
  gapMin: 0,
  weekdays: [1, 2, 3, 4, 5],
};
const gen = (o: Partial<BulkInput>, now = NOW) => {
  const r = generateSlots({ ...base, ...o }, now);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const starts = (r: ReturnType<typeof gen>) => r.ranges.map((x) => lisbonTimeOfDay(x.start));

describe("generateSlots", () => {
  test("14h–18h, 30 min → 8 horários", () => {
    const r = gen({});
    expect(r.ranges).toHaveLength(8);
    expect(starts(r)[0]).toBe("14:00");
    expect(starts(r)[7]).toBe("17:30");
    expect(r.ranges[7].end.toISOString()).toBe("2027-01-11T18:00:00.000Z");
  });
  test("não cria um horário que ultrapasse o fim da janela", () => {
    expect(gen({ windowEnd: "17:50" }).ranges).toHaveLength(7);
  });
  test("intervalo entre horários", () => {
    const r = gen({ durationMin: 30, gapMin: 10 });
    expect(starts(r)).toEqual(["14:00", "14:40", "15:20", "16:00", "16:40", "17:20"]);
  });
  test("filtra por dia da semana", () => {
    const r = gen({ from: "2027-01-09", to: "2027-01-17", weekdays: [6, 0] }); // sáb+dom
    expect(new Set(r.ranges.map((x) => lisbonDayKey(x.start)))).toEqual(new Set(["2027-01-09", "2027-01-10", "2027-01-16", "2027-01-17"]));
  });
  test("ignora horários no passado e conta-os", () => {
    const now = lisbonToDate("2027-01-11", "15:10").getTime();
    const r = gen({}, now);
    expect(starts(r)[0]).toBe("15:30");
    expect(r.past).toBe(3); // 14:00, 14:30, 15:00 (15:10 > 15:00)
  });
  test("verão: hora local 14h = 13h UTC", () => {
    const r = gen({ from: "2027-07-12", to: "2027-07-12" });
    expect(r.ranges[0].start.toISOString()).toBe("2027-07-12T13:00:00.000Z");
  });
  test("validações", () => {
    expect(generateSlots({ ...base, to: "2027-01-10" }, NOW).ok).toBe(false);
    expect(generateSlots({ ...base, windowEnd: "14:00" }, NOW).ok).toBe(false);
    expect(generateSlots({ ...base, weekdays: [] }, NOW).ok).toBe(false);
    expect(generateSlots({ ...base, from: "2027-02-30" }, NOW).ok).toBe(false);
    expect(generateSlots({ ...base, to: "2027-06-30" }, NOW).ok).toBe(false); // > 92 dias
    expect(generateSlots({ ...base, from: "2027-01-01", to: "2027-03-01", windowStart: "08:00", windowEnd: "20:00", durationMin: 10 }, NOW).ok).toBe(false); // demasiados
  });

  describe("DST", () => {
    test("2027-03-28 (23h): janela 00:30–03:30 tem 2h reais → 4 horários, nenhum na hora inexistente", () => {
      const r = gen({ from: "2027-03-28", to: "2027-03-28", windowStart: "00:30", windowEnd: "03:30", weekdays: [0] });
      expect(starts(r)).toEqual(["00:30", "02:00", "02:30", "03:00"]);
      // sem horas locais 01:xx
      for (const t of starts(r)) expect(t.startsWith("01:")).toBe(false);
      // 30 min reais cada
      for (const x of r.ranges) expect(x.end.getTime() - x.start.getTime()).toBe(30 * 60_000);
    });
    test("2027-03-28: início da janela na hora inexistente → dia ignorado", () => {
      const r = gen({ from: "2027-03-28", to: "2027-03-28", windowStart: "01:00", windowEnd: "05:00", weekdays: [0] });
      expect(r.ranges).toHaveLength(0);
      expect(r.nonexistent).toBe(1);
    });
    test("2027-03-28: janela da tarde não é afetada", () => {
      const r = gen({ from: "2027-03-28", to: "2027-03-28", weekdays: [0] });
      expect(r.ranges).toHaveLength(8);
      expect(r.ranges[0].start.toISOString()).toBe("2027-03-28T13:00:00.000Z"); // 14:00 WEST
    });
    test("2027-10-31 (25h): janela 00:00–04:00 tem 5h reais → 10 horários, sem sobreposição", () => {
      const r = gen({ from: "2027-10-31", to: "2027-10-31", windowStart: "00:00", windowEnd: "04:00", weekdays: [0] });
      expect(r.ranges).toHaveLength(10);
      expect(r.ranges[9].end.toISOString()).toBe("2027-10-31T04:00:00.000Z");
    });
    test("2027-10-31: horários consecutivos nunca se sobrepõem nem repetem início", () => {
      const r = gen({ from: "2027-10-31", to: "2027-10-31", windowStart: "00:00", windowEnd: "04:00", weekdays: [0] });
      for (let i = 1; i < r.ranges.length; i++) {
        expect(r.ranges[i].start.getTime()).toBe(r.ranges[i - 1].end.getTime());
      }
    });
    test("passagem de semana por DST mantém a hora de parede (14:00)", () => {
      const r = gen({ from: "2027-03-22", to: "2027-04-02", windowStart: "14:00", windowEnd: "14:30", weekdays: [1, 2, 3, 4, 5, 6, 0] });
      for (const x of r.ranges) expect(lisbonTimeOfDay(x.start)).toBe("14:00");
      expect(r.ranges).toHaveLength(12);
    });
  });
});

describe("partitionConflicts", () => {
  const r = (a: string, b: string) => ({ start: new Date(a), end: new Date(b) });
  test("sem conflitos", () => {
    const out = partitionConflicts([r("2027-01-11T14:00:00Z", "2027-01-11T14:30:00Z")], []);
    expect(out.fresh).toHaveLength(1);
  });
  test("duplicado exato", () => {
    const e = r("2027-01-11T14:00:00Z", "2027-01-11T14:30:00Z");
    const out = partitionConflicts([e], [e]);
    expect(out.fresh).toHaveLength(0);
    expect(out.duplicates).toBe(1);
  });
  test("sobreposição parcial é conflito", () => {
    const out = partitionConflicts([r("2027-01-11T14:15:00Z", "2027-01-11T14:45:00Z")], [r("2027-01-11T14:00:00Z", "2027-01-11T14:30:00Z")]);
    expect(out.conflicts).toHaveLength(1);
    expect(out.duplicates).toBe(0);
  });
  test("horários encostados NÃO são conflito", () => {
    const out = partitionConflicts([r("2027-01-11T14:30:00Z", "2027-01-11T15:00:00Z")], [r("2027-01-11T14:00:00Z", "2027-01-11T14:30:00Z")]);
    expect(out.fresh).toHaveLength(1);
  });
  test("candidatos sobrepostos entre si: o primeiro ganha", () => {
    const out = partitionConflicts(
      [r("2027-01-11T14:15:00Z", "2027-01-11T14:45:00Z"), r("2027-01-11T14:00:00Z", "2027-01-11T14:30:00Z")],
      [],
    );
    expect(out.fresh).toHaveLength(1);
    expect(out.fresh[0].start.toISOString()).toBe("2027-01-11T14:00:00.000Z");
  });
});

describe("shiftSlotsByWeeks", () => {
  test("mantém a hora de parede ao atravessar a primavera", () => {
    // segunda 2027-03-22 14:00 WET → segunda 2027-03-29 14:00 WEST (13:00 UTC)
    const s = { start: lisbonToDate("2027-03-22", "14:00"), end: lisbonToDate("2027-03-22", "14:30") };
    const { shifted } = shiftSlotsByWeeks([s], 1);
    expect(shifted[0].start.toISOString()).toBe("2027-03-29T13:00:00.000Z");
    expect(shifted[0].end.toISOString()).toBe("2027-03-29T13:30:00.000Z");
  });
  test("mantém a hora de parede ao atravessar o outono", () => {
    const s = { start: lisbonToDate("2027-10-25", "14:00"), end: lisbonToDate("2027-10-25", "14:30") };
    expect(shiftSlotsByWeeks([s], 1).shifted[0].start.toISOString()).toBe("2027-11-01T14:00:00.000Z");
  });
  test("slot que cairia na hora inexistente é ignorado", () => {
    const s = { start: lisbonToDate("2027-03-21", "01:30"), end: lisbonToDate("2027-03-21", "02:00") };
    const out = shiftSlotsByWeeks([s], 1);
    expect(out.shifted).toHaveLength(0);
    expect(out.nonexistent).toBe(1);
  });
});
