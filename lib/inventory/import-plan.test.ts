import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { parseImport, planImport, type Alloc, type ImportRefs, type ImportSnapshot, type PlanTable } from "./import-plan";

const refs: ImportRefs = {
  projects: [{ id: 1, code: "INVICTUS", name: "INVICTUS" }, { id: 2, code: "ICARUS", name: "ICARUS" }],
  departments: [
    { id: "d-gnd", slug: "invictus-ground", name: "INVICTUS - Ground", code: "GND" },
    { id: "d-est", slug: "invictus-estruturas", name: "INVICTUS - Estruturas", code: "EST" },
    { id: "d-rp", slug: "invictus-recuperacao-payload", name: "INVICTUS - Recuperação & Payload", code: "R&P" },
  ],
};
const empty: ImportSnapshot = { categories: [], locations: [], items: [], stocks: [] };
const counter = (): Alloc => {
  const n: Record<PlanTable, number> = { category: 0, location: 0, item: 0, stock: 0, asset: 0, reservation: 0 };
  return (t) => ++n[t];
};
const HEADER = "name,kind,category,manufacturer,mpn,package,description,unit,quantity,location,owner,serial,status,reserved,reserved_for,reserved_note\n";

describe("importação: validação das linhas", () => {
  test("só 'name' é obrigatório; o resto tem valores por omissão", () => {
    const [r] = parseImport("name\nPorca M3\n", refs);
    expect(r).toMatchObject({ name: "Porca M3", kind: "consumable", quantity: 0, errors: [] });
  });
  test("a coluna name é obrigatória", () => expect(() => parseImport("nome\nx\n", refs)).toThrow("coluna"));
  test("sem linhas", () => expect(() => parseImport("name\n", refs)).toThrow());
  test("erros por linha", () => {
    const rows = parseImport(
      "name,kind,quantity,location,status,owner,reserved,reserved_note,expires_on\n" +
        ",consumable,,,,,,,\n" + // sem nome
        "A,banana,,,,,,,\n" + // tipo
        "B,consumable,5,,,,,,\n" + // quantidade sem sítio
        "C,consumable,1,X,broken,,,,\n" + // estado só para unidades
        "D,tool,2.5,X,,,,,\n" + // ferramentas: inteiro
        "E,tool,1,X,,INVICTUS/Cozinha,,,\n" + // dono
        "F,consumable,5,X,,,9,para algo,\n" + // reservado > quantidade
        "G,consumable,5,X,,,2,,\n" + // reserva sem nota
        "H,consumable,5,X,,,,,31/12/2026\n", // data
      refs,
    );
    expect(rows.map((r) => r.errors.length > 0)).toEqual(Array(9).fill(true));
  });
  test("reserva 'all' e reserved_for", () => {
    const [r] = parseImport(HEADER + "Cabo,consumable,,,,,,,10,Sala/Caixa,INVICTUS/Ground,,,all,INVICTUS/Estruturas,Para o ring\n", refs);
    expect(r.errors).toEqual([]);
    expect(r).toMatchObject({ reserveQty: 10, reserveNote: "Para o ring", reserveFor: { departmentId: "d-est" }, owner: { departmentId: "d-gnd" } });
  });
});

describe("importação: plano", () => {
  test("cria a árvore de sítios e categorias, junta lotes iguais e regista tudo", () => {
    const csv =
      HEADER +
      "Resistência 10k,consumable,Eletrónica/Resistências,,,0603,,,20,Núcleo PST/Caixa 1/Gaveta 1,,,,,,\n" +
      "Resistência 10k,consumable,Eletrónica/Resistências,,,0603,,,5+5,núcleo pst/caixa 1/gaveta 1,,,,,,\n" + // mesmo lote, outra capitalização
      "Resistência 10k,consumable,Eletrónica/Resistências,,,0402,,,3,Núcleo PST/Caixa 1/Gaveta 2,,,,,,\n" + // outra embalagem = outro artigo
      "Parafusos,consumable,Fixação,,,,,,+++,Núcleo PST/Caixa 1/Gaveta 2,,,,,,\n";
    const rows = parseImport(csv, refs);
    const plan = planImport(rows, empty, counter(), refs);
    expect(plan.categories.map((c) => c.name)).toEqual(["Eletrónica", "Resistências", "Fixação"]);
    expect(plan.locations.map((l) => l.name)).toEqual(["Núcleo PST", "Caixa 1", "Gaveta 1", "Gaveta 2"]);
    expect(plan.items.length).toBe(3);
    expect(plan.stocks.length).toBe(3);
    expect(plan.stocks[0]).toMatchObject({ quantity: 30, countState: "exact" });
    expect(plan.stocks[2]).toMatchObject({ quantity: 0, countState: "uncounted" });
    expect(plan.movements.filter((m) => m.kind === "receive").length).toBe(4);
    expect(plan.movements.every((m) => m.note.startsWith("importado"))).toBe(true);
  });
  test("ferramentas viram unidades; reservas por unidade e por lote", () => {
    const csv =
      HEADER +
      "Multímetro,tool,Ferramentas,,,,,,3,Sala/Armário,INVICTUS/Ground,,,2,,Medições\n" +
      "Porcas M4,consumable,Fixação,,,,,,100,Sala/Armário,INVICTUS/Ground,,,all,INVICTUS/Ground,Para o tripé\n";
    const plan = planImport(parseImport(csv, refs), empty, counter(), refs);
    expect(plan.assets.length).toBe(3);
    expect(plan.reservations.filter((r) => r.assetId != null).length).toBe(2);
    expect(plan.reservations.find((r) => r.stockId != null)).toMatchObject({ quantity: 100, departmentId: "d-gnd", projectId: 1 });
    expect(plan.movements.filter((m) => m.kind === "asset_create").length).toBe(3);
    // todo o movimento de reserva liga à reserva criada
    expect(plan.movements.filter((m) => m.kind === "reserve").every((m) => m.reservationId != null)).toBe(true);
  });
  test("reutiliza o que já existe (por nome+tipo+embalagem, ou por MPN) e soma ao lote", () => {
    const snap: ImportSnapshot = {
      categories: [],
      locations: [{ id: 7, parentId: null, name: "Sala" }],
      items: [{ id: 3, name: "Porca M6", kind: "consumable", package: "", mpn: "" }, { id: 4, name: "Outro nome", kind: "consumable", package: "", mpn: "ABC-1" }],
      stocks: [{ id: 9, itemId: 3, locationId: 7, lot: "", expiresOn: null, ownerProjectId: null, ownerDepartmentId: null, quantity: 5, countState: "exact" }],
    };
    const plan = planImport(parseImport(HEADER + "porca m6,consumable,,,,,,,10,Sala,,,,,,\nFoo,consumable,,,ABC-1,,,,2,Sala,,,,,,\n", refs), snap, counter(), refs);
    expect(plan.createdItems).toBe(0);
    expect(plan.stockUpdates).toEqual([{ id: 9, quantity: 15, countState: "exact" }]);
    expect(plan.stocks).toEqual([expect.objectContaining({ itemId: 4, quantity: 2 })]);
  });
});

describe("importação dos CSV reais do INVENTARIUS", () => {
  const load = (f: string) => readFileSync(new URL(`../../data/import/${f}`, import.meta.url), "utf8");

  test("eletronica.csv: 244 linhas válidas", () => {
    const rows = parseImport(load("eletronica.csv"), refs);
    expect(rows.length).toBe(244);
    expect(rows.filter((r) => r.errors.length).map((r) => [r.line, r.errors])).toEqual([]);
    const plan = planImport(rows, empty, counter(), refs, "importado: eletronica.csv");
    expect(plan.locations.some((l) => l.name === "Núcleo PST")).toBe(true);
    expect(plan.stocks.length).toBeGreaterThan(200);
    expect(plan.assets.length).toBe(0);
  });

  test("sala-fadeup.csv: 139 linhas válidas, donos resolvidos, ferramentas e reservas", () => {
    const rows = parseImport(load("sala-fadeup.csv"), refs);
    expect(rows.length).toBe(139);
    expect(rows.filter((r) => r.errors.length).map((r) => [r.line, r.errors])).toEqual([]);
    const plan = planImport(rows, empty, counter(), refs);
    expect(plan.assets.length).toBeGreaterThan(30);
    expect(plan.assets.filter((a) => a.status === "broken").length).toBeGreaterThan(0);
    expect(plan.reservations.length).toBeGreaterThan(10);
    expect(plan.items.every((i) => i.ownerProjectId == null)).toBe(true);
    expect(new Set(plan.items.map((i) => i.ownerDepartmentId))).toEqual(new Set(["d-gnd", "d-est", "d-rp"]));
  });

  test("os ids alocados são todos distintos por tabela", () => {
    const rows = parseImport(load("sala-fadeup.csv"), refs);
    const plan = planImport(rows, empty, counter(), refs);
    for (const list of [plan.items, plan.stocks, plan.assets, plan.reservations, plan.locations, plan.categories]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
  });
});
