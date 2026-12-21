import { describe, expect, test } from "bun:test";
import { canEdit, canRelease, makeActor, projectCodeOfSlug, projectIdOfDepartment, purposeLabel, resolvePurpose, validateOwner, type DepartmentRef, type ProjectRef } from "./ownership";
import { parseOwner } from "./departments";

const projects: ProjectRef[] = [
  { id: 1, code: "INVICTUS", name: "INVICTUS" },
  { id: 2, code: "ICARUS", name: "ICARUS" },
];
const depts: DepartmentRef[] = [
  { id: "d-ops", slug: "operations", name: "Operations", code: "OPS" },
  { id: "d-prop", slug: "invictus-propulsao", name: "INVICTUS - Propulsão", code: "PROP" },
  { id: "d-est", slug: "invictus-estruturas", name: "INVICTUS - Estruturas", code: "EST" },
  { id: "d-rp", slug: "invictus-recuperacao-payload", name: "INVICTUS - Recuperação & Payload", code: "R&P" },
  { id: "d-pay", slug: "icarus-payload", name: "ICARUS - Payload", code: "PLD" },
  { id: "d-ect", slug: "icarus-estruturas-e-controlo-termico", name: "ICARUS - Estruturas e Controlo Térmico", code: "ECT" },
];
const actor = (deptIds: string[], isAdmin = false) => makeActor({ userId: "u", isAdmin }, deptIds, depts, projects);

describe("projeto pelo slug do departamento", () => {
  test("prefixo", () => {
    expect(projectCodeOfSlug("invictus-estruturas")).toBe("INVICTUS");
    expect(projectCodeOfSlug("icarus-payload")).toBe("ICARUS");
    expect(projectCodeOfSlug("operations")).toBeNull();
    expect(projectIdOfDepartment(depts[1], projects)).toBe(1);
    expect(projectIdOfDepartment(depts[0], projects)).toBeNull();
  });
});

describe("quem pode editar (regras do README)", () => {
  const team = { projectId: null, departmentId: null };
  const invictus = { projectId: 1, departmentId: null };
  const prop = { projectId: null, departmentId: "d-prop" };
  test("de equipa: qualquer pessoa", () => expect(canEdit(actor([]), team)).toBe(true));
  test("de projeto: membros de qualquer departamento do projeto", () => {
    expect(canEdit(actor(["d-est"]), invictus)).toBe(true);
    expect(canEdit(actor(["d-pay"]), invictus)).toBe(false); // ICARUS
    expect(canEdit(actor(["d-ops"]), invictus)).toBe(false); // transversal
    expect(canEdit(actor([]), invictus)).toBe(false);
  });
  test("de departamento: só desse departamento", () => {
    expect(canEdit(actor(["d-prop"]), prop)).toBe(true);
    expect(canEdit(actor(["d-est"]), prop)).toBe(false);
  });
  test("admin edita tudo", () => {
    expect(canEdit(actor([], true), prop)).toBe(true);
    expect(canEdit(actor([], true), invictus)).toBe(true);
  });
  test("o dono é um projeto OU um departamento", () => {
    expect(() => validateOwner({ projectId: 1, departmentId: "d-prop" })).toThrow();
    expect(validateOwner({ projectId: 1, departmentId: null })).toEqual({ projectId: 1, departmentId: null });
  });
});

describe("libertar reservas", () => {
  const res = { userId: "autor", projectId: 1, departmentId: "d-prop" };
  test("autor, departamento ou admin", () => {
    expect(canRelease({ ...actor([]), userId: "autor" }, res)).toBe(true);
    expect(canRelease(actor(["d-prop"]), res)).toBe(true);
    expect(canRelease(actor(["d-est"]), res)).toBe(false); // mesmo projeto, outro departamento
    expect(canRelease(actor([], true), res)).toBe(true);
  });
  test("reserva de projeto: qualquer departamento do projeto", () => {
    expect(canRelease(actor(["d-est"]), { userId: "x", projectId: 1, departmentId: null })).toBe(true);
    expect(canRelease(actor(["d-pay"]), { userId: "x", projectId: 1, departmentId: null })).toBe(false);
  });
  test("reserva de equipa só o autor/admin", () => {
    expect(canRelease(actor(["d-est"]), { userId: "x", projectId: null, departmentId: null })).toBe(false);
  });
});

describe("propósito (para quê se usa)", () => {
  test("departamento preenche o projeto", () => {
    expect(resolvePurpose({ departmentId: "d-prop", note: " x " }, projects, depts)).toEqual({ projectId: 1, departmentId: "d-prop", note: "x" });
  });
  test("departamento transversal não tem projeto", () => {
    expect(resolvePurpose({ departmentId: "d-ops" }, projects, depts).projectId).toBeNull();
  });
  test("departamento de outro projeto é recusado", () => {
    expect(() => resolvePurpose({ projectId: 2, departmentId: "d-prop" }, projects, depts)).toThrow("não é desse projeto");
    expect(() => resolvePurpose({ departmentId: "nada" }, projects, depts)).toThrow();
  });
  test("etiqueta para mensagens", () => {
    expect(purposeLabel({ projectId: 1, departmentId: "d-prop" }, projects, depts)).toBe("INVICTUS - Propulsão");
    expect(purposeLabel({ projectId: 2, departmentId: null }, projects, depts)).toBe("ICARUS");
    expect(purposeLabel({ projectId: null, departmentId: null }, projects, depts)).toBe("a equipa");
  });
});

describe("dono lido do CSV", () => {
  test("equipa e projetos", () => {
    expect(parseOwner("", projects, depts)).toEqual({ projectId: null, departmentId: null });
    expect(parseOwner("TEAM", projects, depts)).toEqual({ projectId: null, departmentId: null });
    expect(parseOwner("invictus", projects, depts)).toEqual({ projectId: 1, departmentId: null });
  });
  test("departamento pelo nome em inglês, em português ou pelo código", () => {
    expect(parseOwner("INVICTUS/Structures", projects, depts).departmentId).toBe("d-est");
    expect(parseOwner("INVICTUS/Estruturas", projects, depts).departmentId).toBe("d-est");
    expect(parseOwner("INVICTUS/Recovery & Payload", projects, depts).departmentId).toBe("d-rp");
    expect(parseOwner("INVICTUS/R&P", projects, depts).departmentId).toBe("d-rp");
    expect(parseOwner("ICARUS/Structures & Thermal Control", projects, depts).departmentId).toBe("d-ect");
    expect(parseOwner("ICARUS/Payload", projects, depts).departmentId).toBe("d-pay");
  });
  test("slug de departamento transversal", () => {
    expect(parseOwner("operations", projects, depts).departmentId).toBe("d-ops");
  });
  test("recusa o que não existe", () => {
    expect(() => parseOwner("INVICTUS/Cozinha", projects, depts)).toThrow();
    expect(() => parseOwner("ICARUS/Propulsion", projects, depts)).toThrow(); // não existe no ICARUS
    expect(() => parseOwner("XYZ", projects, depts)).toThrow();
  });
});
