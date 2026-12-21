import { describe, expect, test } from "bun:test";
import { validateMap } from "./maps";
import { SALA_PST_MAP } from "./sala-pst-map";

const shape = { id: "s1", label: " Sofá ", kind: "furniture" as const, color: "#cbb79a", x: 10, y: 10, w: 50, h: 50, link: "" };
const map = { name: "Sala", locationId: null, width: 200, height: 100, shapes: [shape] };

describe("plantas", () => {
  test("a planta inicial da Sala PST é válida (28 formas)", () => {
    expect(SALA_PST_MAP.shapes.length).toBe(28);
    expect(validateMap({ ...SALA_PST_MAP, locationId: null }).shapes.length).toBe(28);
  });
  test("normaliza nomes e links", () => {
    const v = validateMap({ ...map, shapes: [{ ...shape, link: " l12 " }] });
    expect(v.shapes[0]).toMatchObject({ label: "Sofá", link: "L12" });
  });
  test("recusa o inválido", () => {
    expect(() => validateMap({ ...map, name: " " })).toThrow();
    expect(() => validateMap({ ...map, width: 0 })).toThrow();
    expect(() => validateMap({ ...map, shapes: [{ ...shape, x: 190 }] })).toThrow("dentro da sala");
    expect(() => validateMap({ ...map, shapes: [shape, shape] })).toThrow("próprio id");
    expect(() => validateMap({ ...map, shapes: [{ ...shape, color: "red" }] })).toThrow();
    expect(() => validateMap({ ...map, shapes: [{ ...shape, link: "Z9" }] })).toThrow();
    expect(() => validateMap({ ...map, shapes: [{ ...shape, kind: "x" as never }] })).toThrow();
  });
});
