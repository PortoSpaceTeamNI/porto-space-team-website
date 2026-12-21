import { describe, expect, test } from "bun:test";
import { parseCsv, toCsv } from "./csv";

describe("csv", () => {
  test("campos com aspas, vírgulas, quebras de linha e BOM", () => {
    const rows = parseCsv('\uFEFFa,b,c\r\n1,"x, y","li""nha\n2"\r\n\r\n');
    expect(rows).toEqual([["a", "b", "c"], ["1", "x, y", 'li"nha\n2'], [""]]);
  });
  test("espaços à esquerda dos campos são ignorados", () => {
    expect(parseCsv('a, b,  "c d"\n')).toEqual([["a", "b", "c d"]]);
  });
  test("aspas por fechar", () => expect(() => parseCsv('a,"b')).toThrow());
  test("escrever e ler dá o mesmo", () => {
    const rows = [["x", 'a "q"', "1,5"], ["", "linha\nnova", " espaço"]];
    const text = toCsv(["a", "b", "c"], rows);
    expect(parseCsv(text).slice(1)).toEqual(rows.map((r) => r.map(String)));
  });
});
