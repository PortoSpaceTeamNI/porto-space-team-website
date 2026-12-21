import { normalize } from "./search";
import { InventoryError } from "./errors";
import { projectCodeOfSlug, type DepartmentRef, type Owner, type ProjectRef } from "./ownership";

/** Nomes em inglês (do INVENTARIUS original) → nome português normalizado do departamento. */
const ALIASES: Record<string, string> = {
  structures: "estruturas",
  "electronics & software": "eletro & software",
  "electronics and software": "eletro & software",
  propulsion: "propulsao",
  aerodynamics: "aerodinamica",
  "recovery & payload": "recuperacao & payload",
  "power systems": "sistemas de alimentacao",
  control: "controlo",
  "on board computer": "computador de bordo",
  "onboard computer": "computador de bordo",
  telemetry: "telemetria",
  "structures & thermal control": "estruturas e controlo termico",
};

function norm(s: string): string {
  return normalize(s).replace(/\s+/g, " ").trim();
}

/** "INVICTUS - Estruturas" → "estruturas" (normalizado, sem o prefixo do projeto). */
function shortName(dept: DepartmentRef): string {
  const code = projectCodeOfSlug(dept.slug);
  let n = norm(dept.name);
  if (code) n = n.replace(new RegExp(`^${code.toLowerCase()}\\s*[-–/:]\\s*`), "");
  return n;
}

/**
 * Lê o dono de uma linha de CSV: "", "equipa"/"team", "INVICTUS", "INVICTUS/Estruturas"
 * (nome em pt ou en, ou código) ou o slug de um departamento ("operations").
 */
export function parseOwner(
  input: string,
  projects: readonly ProjectRef[],
  departments: readonly DepartmentRef[],
): Owner {
  const raw = input.trim();
  const none: Owner = { projectId: null, departmentId: null };
  const key = norm(raw);
  if (key === "" || key === "team" || key === "equipa") return none;

  const [projPart, ...rest] = raw.split("/");
  const proj = projects.find((p) => p.code === projPart.trim().toUpperCase());
  if (proj && rest.length === 0) return { projectId: proj.id, departmentId: null };

  if (proj) {
    const want = norm(rest.join("/"));
    const wantPt = ALIASES[want] ?? want;
    const found = departments.find(
      (d) =>
        projectCodeOfSlug(d.slug) === proj.code &&
        (shortName(d) === wantPt || shortName(d) === want || norm(d.code ?? "") === want),
    );
    if (found) return { projectId: null, departmentId: found.id };
    throw new InventoryError(`Dono "${raw}": não existe esse departamento em ${proj.code}.`);
  }

  const bySlug = departments.find((d) => d.slug.toLowerCase() === raw.toLowerCase() || norm(d.name) === key);
  if (bySlug) return { projectId: null, departmentId: bySlug.id };
  throw new InventoryError(`Dono "${raw}": usa INVICTUS, ICARUS, PROJETO/Departamento ou o slug de um departamento.`);
}
