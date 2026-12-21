import { describe, expect, test } from "bun:test";
import { makeDoc, normalize, parseQuery, rank, searchItems, stem, tokens, translations } from "./search";

const catalogue: [string, string][] = [
  ["Resistência 10 Ω", "0402 Eletrónica Resistências"],
  ["Resistência 10k Ω", "0603 Eletrónica Resistências"],
  ["Resistência 100k Ω", "0603 Eletrónica Resistências"],
  ["Condensador 100 nF", "0402 Eletrónica Condensadores"],
  ["Condensador 4.7 uF", "1206 Eletrónica Condensadores"],
  ["Indutor 2.2 uH SPM10065VT-2R2M-D", "Eletrónica Indutores"],
  ["Porca M6", "Fixação"],
  ["Parafuso M4x12", "Estruturas Fixação"],
  ["Sensor de pressão BMP581", "Eletrónica Sensores"],
  ['Paraquedas drogue 30"', "Recuperação Paraquedas"],
  ["Botão de pressão", "Interruptores"],
  ["Kit M3x20 com anilhas e porcas", "Estruturas"],
  ["Disco de paraquedas", "Recuperação"],
  ["Fusível rearmável 1 µF", "Proteção"],
];

function find(q: string): string[] {
  const docs = catalogue.map(([name, extra]) => makeDoc([{ text: name, weight: 3 }, { text: extra, weight: 1 }]));
  return rank(parseQuery(q), docs).map((i) => catalogue[i][0]);
}

describe("pesquisa de artigos", () => {
  const cases: [string, string, number][] = [
    ["resistencia", "Resistência 10 Ω", 3],
    ["resistencias", "Resistência 10 Ω", 3],
    ["RESISTÊNCIA", "Resistência 10 Ω", 3],
    ["resist", "Resistência 10 Ω", 3],
    ["10 ohm", "Resistência 10 Ω", 3],
    ["10ohm", "Resistência 10 Ω", 3],
    ["10 ohms", "Resistência 10 Ω", 3],
    ["10k ohm", "Resistência 10k Ω", 1],
    ["10kohm", "Resistência 10k Ω", 1],
    ["10kΩ", "Resistência 10k Ω", 1],
    ["100k", "Resistência 100k Ω", 1],
    ["resistencia 0603", "Resistência 10k Ω", 2],
    ["100nf", "Condensador 100 nF", 1],
    ["condensadores 100 n", "Condensador 100 nF", 1],
    ["4,7uf", "Condensador 4.7 uF", 1],
    ["1 uf", "Fusível rearmável 1 µF", -1],
    ["2.2uh", "Indutor 2.2 uH SPM10065VT-2R2M-D", 1],
    ["spm10065", "Indutor 2.2 uH SPM10065VT-2R2M-D", 1],
    ["porcas m6", "Porca M6", 1],
    ["parafusos", "Parafuso M4x12", 1],
    ["m4x12", "Parafuso M4x12", 1],
    ["bmp581", "Sensor de pressão BMP581", 1],
    ["pressao", "Sensor de pressão BMP581", 2],
    ["recuperacao", 'Paraquedas drogue 30"', 2],
    ["botoes", "Botão de pressão", 1],
    ["fusivel rearmavel", "Fusível rearmável 1 µF", 1],
    ["porcas", "Porca M6", -1],
    ["paraquedas", 'Paraquedas drogue 30"', -1],
    ["capacitor", "Condensador 100 nF", 2],
    ["capacitors 100nf", "Condensador 100 nF", 1],
    ["capac", "Condensador 100 nF", 2],
    ["resistor 10k", "Resistência 10k Ω", 1],
    ["resistors", "Resistência 10 Ω", 3],
    ["screws", "Parafuso M4x12", 1],
    ["nut m6", "Porca M6", 1],
    ["parachute", 'Paraquedas drogue 30"', 2],
    ["pressure sensor", "Sensor de pressão BMP581", 1],
    ["condensador", "Condensador 100 nF", 2],
  ];
  for (const [q, first, count] of cases) {
    test(q, () => {
      const got = find(q);
      expect(got[0]).toBe(first);
      if (count >= 0) expect(got.length).toBe(count);
    });
  }
  test("sem resultados", () => expect(find("nothing like this")).toEqual([]));
});

describe("blocos da pesquisa", () => {
  test("tokens: acentos, Ω, µ e decimais", () => {
    expect(tokens("Resistência 10k Ω · 0603, Condensador 0,47 µF (2.2 uH)")).toEqual([
      "resistencia", "10k", "ohm", "0603", "condensador", "0.47", "uf", "2.2", "uh",
    ]);
  });
  test("normalize", () => expect(normalize("AÇÃO Ω")).toBe("acao  ohm "));
  test("stem", () => {
    const want: Record<string, string> = {
      resistencias: "resistencia", condensadores: "condensador", botoes: "botao", metais: "metal",
      porcas: "porca", cruzes: "cruz", glass: "glass", m6: "m6", "10s": "10s",
    };
    for (const [w, s] of Object.entries(want)) expect(stem(w)).toBe(s);
  });
  test("traduções sem repetições nem o próprio", () => {
    const t = translations("solder");
    expect(new Set(t).size).toBe(t.length);
    expect(t).not.toContain("solder");
  });
});

describe("catálogo bilingue", () => {
  const names = [
    "Screw M3x8", "Chave de fendas PH1", "Alicate de corte", "Soldering iron", "Fita isoladora", "Ventoinha 40 mm",
    "Potência 500 W", "Gaveta 3", "Heatshrink 3 mm", "Válvula de esfera", "Rolamento 608",
  ];
  const docs = names.map((n) => makeDoc([{ text: n, weight: 3 }]));
  const f = (q: string) => rank(parseQuery(q), docs).map((i) => names[i]);
  const want: Record<string, string[]> = {
    parafuso: ["Screw M3x8"], "parafusos m3": ["Screw M3x8"], screwdriver: ["Chave de fendas PH1"],
    pliers: ["Alicate de corte"], solda: ["Soldering iron"], "ferro de solda": [], tape: ["Fita isoladora"],
    fan: ["Ventoinha 40 mm"], potenciometro: [], power: ["Potência 500 W"], drawer: ["Gaveta 3"],
    termoretratil: ["Heatshrink 3 mm"], valve: ["Válvula de esfera"], bearings: ["Rolamento 608"], VÁLVULAS: ["Válvula de esfera"],
  };
  for (const [q, w] of Object.entries(want)) test(q, () => expect(f(q)).toEqual(w));
});

describe("searchItems", () => {
  const items = [
    { name: "Porca M6", kind: "consumable", package: "", mpn: "", labelText: "", manufacturer: "", description: "", categoryPath: "Fixação" },
    { name: "Multímetro", kind: "tool", package: "", mpn: "", labelText: "", manufacturer: "Fluke", description: "", categoryPath: "Ferramentas" },
  ];
  test("encontra por tipo em pt/en e por fabricante", () => {
    expect(searchItems(items, "ferramenta").map((i) => i.name)).toEqual(["Multímetro"]);
    expect(searchItems(items, "tool").map((i) => i.name)).toEqual(["Multímetro"]);
    expect(searchItems(items, "fluke").length).toBe(1);
    expect(searchItems(items, "").length).toBe(2);
  });
});
