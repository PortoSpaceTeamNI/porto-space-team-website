import { describe, expect, test } from "bun:test";
import { agentLabel, labelName, storeLabel } from "./print-jobs";

describe("fila de etiquetas", () => {
  test("código: o QR aponta para o site de produção", () => {
    const s = storeLabel({ code: " a107 ", caption: "  Multímetro   Fluke " });
    expect(s).toEqual({ code: "A107", caption: "Multímetro Fluke" });
    expect(agentLabel(s)).toEqual({ code: "A107", caption: "Multímetro Fluke", url: "https://portospaceteam.pt/inventory/A107", text: "", qr: "" });
    expect(labelName(s)).toBe("A107 · Multímetro Fluke");
  });
  test("texto livre, com e sem QR", () => {
    const s = storeLabel({ title: "Não tocar", caption: "Motor", qrText: "https://x.pt/Aa" });
    expect(agentLabel(s)).toEqual({ code: "", caption: "", url: "", text: "Não tocar\nMotor", qr: "https://x.pt/Aa" });
    expect(labelName(s)).toBe("Não tocar · Motor");
    expect(agentLabel(storeLabel({ title: "Só texto" }))).toMatchObject({ text: "Só texto", qr: "" });
    expect(labelName(storeLabel({ title: "", qrText: "abc" }))).toBe("QR: abc");
  });
  test("recusa vazias e códigos inválidos; corta textos compridos", () => {
    expect(() => storeLabel({ title: " " })).toThrow();
    expect(() => storeLabel({ code: "X9" })).toThrow();
    expect(storeLabel({ code: "I5", caption: "a".repeat(80) }).caption).toHaveLength(40);
  });
});
