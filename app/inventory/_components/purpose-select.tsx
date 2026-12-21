"use client";

import { purposeLabel } from "@/lib/inventory/ownership";
import { NativeSelect, type SelectGroup } from "./native-select";
import { useInventory } from "./inventory-context";

/**
 * Escolha "Equipa / projeto / departamento" num só campo (serve para "para quê" e para "dono").
 * O valor é texto: "" = equipa, "p:3" = projeto 3, "d:<uuid>" = departamento.
 */
export type PurposeValue = { projectId: number | null; departmentId: string | null };

export const encodePurpose = (v: PurposeValue): string => (v.departmentId ? `d:${v.departmentId}` : v.projectId != null ? `p:${v.projectId}` : "");

export function decodePurpose(s: string): PurposeValue {
  if (s.startsWith("d:")) return { projectId: null, departmentId: s.slice(2) };
  if (s.startsWith("p:")) return { projectId: Number(s.slice(2)) || null, departmentId: null };
  return { projectId: null, departmentId: null };
}

/** "Equipa", "INVICTUS", "INVICTUS · Estruturas"… para mostrar um dono/destino. */
export function useOwnerText() {
  const { projects, departments } = useInventory();
  return (v: PurposeValue) => {
    const t = purposeLabel(v, projects, departments);
    return t === "a equipa" ? "Equipa" : t;
  };
}

export function PurposeSelect({
  value,
  onChange,
  id,
  teamLabel = "Equipa (geral)",
  disabled,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  teamLabel?: string;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const { projects, departments } = useInventory();
  const groups: SelectGroup[] = [
    { label: "Projetos", options: projects.map((p) => ({ value: `p:${p.id}`, label: p.code })) },
    { label: "Departamentos", options: departments.map((d) => ({ value: `d:${d.id}`, label: d.name })) },
  ];
  return <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={teamLabel} groups={groups} disabled={disabled} aria-label={ariaLabel} />;
}

/** Seletor de sítios (todos, com caminho completo). `exclude` tira um sítio da lista. */
export function LocationSelect({
  value,
  onChange,
  id,
  exclude,
  placeholder = "Escolher sítio…",
  allowNone,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  exclude?: number;
  placeholder?: string;
  allowNone?: boolean;
  disabled?: boolean;
}) {
  const { locations } = useInventory();
  return (
    <NativeSelect
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      placeholder={allowNone ? placeholder : undefined}
      options={[
        ...(allowNone ? [] : [{ value: "", label: placeholder, disabled: true }]),
        ...locations.filter((l) => l.id !== exclude).map((l) => ({ value: l.id, label: l.path })),
      ]}
    />
  );
}
