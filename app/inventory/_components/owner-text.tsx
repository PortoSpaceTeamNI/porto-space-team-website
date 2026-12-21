"use client";

import { useOwnerText } from "./purpose-select";

/** "Equipa" / "INVICTUS" / "INVICTUS · Estruturas" para um dono ou destino. */
export function OwnerText({ projectId, departmentId }: { projectId: number | null; departmentId: string | null }) {
  const text = useOwnerText();
  return <>{text({ projectId, departmentId })}</>;
}
