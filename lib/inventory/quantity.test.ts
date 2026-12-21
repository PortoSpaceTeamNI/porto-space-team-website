import { describe, expect, test } from "bun:test";
import { applyDelta, combineCounts, freeQuantity, joinNotes, parseQuantity, positive, round } from "./quantity";

describe("parseQuantity", () => {
  const ok: [string, number, string, string, string][] = [
    ["", 0, "exact", "", ""],
    ["12", 12, "exact", "", ""],
    ["12.0", 12, "exact", "", ""],
    ["12,5", 12.5, "exact", "", ""],
    ["9+1", 10, "exact", "", ""],
    ["25+2+3", 30, "exact", "", ""],
    ["~10", 10, "approx", "", ""],
    ["≈ 4", 4, "approx", "", ""],
    ["12 (3x4)", 12, "exact", "", "(3x4)"],
    ["4 (+1 sujo)", 4, "exact", "", "(+1 sujo)"],
    ["5 m", 5, "exact", "m", ""],
    ["530 PCS", 530, "exact", "pcs", ""],
    ["+++", 0, "uncounted", "", ""],
    ["muitos", 0, "uncounted", "", ""],
    ["Demasiadas", 0, "uncounted", "", ""],
  ];
  for (const [input, value, state, unit, note] of ok) {
    test(JSON.stringify(input), () => {
      expect(parseQuantity(input)).toEqual({ value, state: state as never, unit, note });
    });
  }
  test("recusa lixo", () => {
    for (const bad of ["Nylon", "---", "5 parsecs", "x2"]) expect(() => parseQuantity(bad)).toThrow();
  });
});

describe("regras de quantidade", () => {
  test("arredonda ruído de vírgula flutuante", () => {
    expect(round(0.1 + 0.2)).toBe(0.3);
  });
  test("positive recusa zero, negativos e NaN", () => {
    expect(positive(2.0004)).toBe(2);
    for (const bad of [0, -1, NaN, Infinity, 0.0001]) expect(() => positive(bad)).toThrow();
  });
  test("livre = quantidade menos reservas, nunca negativo", () => {
    expect(freeQuantity(10, 4)).toBe(6);
    expect(freeQuantity(3, 5)).toBe(0);
  });
  test("exato nunca fica negativo", () => {
    expect(applyDelta("exact", 10, -3).next).toBe(7);
    expect(() => applyDelta("exact", 2, -3)).toThrow("Só há 2");
  });
  test("aproximado esvazia; não contado fica a 0", () => {
    expect(applyDelta("approx", 2, -5).next).toBe(0);
    expect(applyDelta("uncounted", 0, -5).next).toBe(0);
    expect(applyDelta("uncounted", 0, 5).next).toBe(0);
  });
  test("juntar lotes mantém o estado menos certo", () => {
    expect(combineCounts("exact", "exact")).toBe("exact");
    expect(combineCounts("exact", "approx")).toBe("approx");
    expect(combineCounts("approx", "uncounted")).toBe("uncounted");
  });
  test("notas", () => {
    expect(joinNotes("a", "b")).toBe("a (b)");
    expect(joinNotes("", "b")).toBe("b");
    expect(joinNotes("a", "")).toBe("a");
  });
});
