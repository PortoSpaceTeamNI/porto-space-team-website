import { describe, expect, test } from "bun:test";
import { labelUrl, renderCodeLabel, renderLabelSvg } from "./labels";

describe("etiquetas SVG", () => {
  test("URL do QR", () => expect(labelUrl("https://x.pt/", "A", 107)).toBe("https://x.pt/inventory/A107"));
  test("12 e 24 mm", () => {
    const a = renderCodeLabel({ kind: "A", id: 107, baseUrl: "https://x.pt", caption: "Multímetro", tape: 12 });
    const b = renderCodeLabel({ kind: "A", id: 107, baseUrl: "https://x.pt", caption: "Multímetro", tape: 24 });
    expect(a.heightMm).toBe(9.5);
    expect(b.heightMm).toBe(18);
    expect(a.svg).toStartWith("<svg");
    expect(a.svg).toContain("A107");
    expect(a.svg).toContain("<path");
    expect(b.widthMm).toBeGreaterThan(a.widthMm);
  });
  test("escapa XML e corta texto longo", () => {
    const r = renderLabelSvg({ qrText: "x", title: "<b>&", caption: "x".repeat(200) });
    expect(r.svg).not.toContain("<b>");
    expect(r.svg).toContain("&lt;b&gt;&amp;");
    expect(r.svg).toContain("…");
  });
  test("etiqueta só de texto não tem QR", () => {
    expect(renderLabelSvg({ qrText: "", title: "PERIGO", qr: false }).svg).not.toContain("<path");
  });
});
