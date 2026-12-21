import { describe, expect, test } from "bun:test";
import { codePath, formatCode, parseCode, parseMapLink } from "./codes";

describe("códigos de etiquetas", () => {
  test("formata", () => {
    expect(formatCode("L", 12)).toBe("L12");
    expect(formatCode("A", 7)).toBe("A7");
  });
  test("lê em qualquer capitalização, com espaços e URLs", () => {
    expect(parseCode("a107")).toEqual({ kind: "A", id: 107 });
    expect(parseCode("  S40 ")).toEqual({ kind: "S", id: 40 });
    expect(parseCode("https://portospaceteam.pt/inventory/I5")).toEqual({ kind: "I", id: 5 });
    expect(parseCode("L1")).toEqual({ kind: "L", id: 1 });
  });
  test("recusa o inválido", () => {
    for (const bad of ["", "X1", "A", "A0", "A01", "A-3", "A1.5", "12", "AA1", "A99999999999999999999"]) {
      expect(parseCode(bad)).toBeNull();
    }
  });
  test("links de planta aceitam C<id> mas não caminhos", () => {
    expect(parseMapLink("c3")).toEqual({ kind: "C", id: 3 });
    expect(parseMapLink("L12")).toEqual({ kind: "L", id: 12 });
    expect(parseMapLink("a/b/L1")).toBeNull();
    expect(parseMapLink("C0")).toBeNull();
  });
  test("caminho", () => {
    expect(codePath("A", 7)).toBe("/inventory/assets/7");
  });
});
