"use server";

import { z } from "zod";
import { setMyDepartments as setMyDepartmentsOp } from "@/lib/inventory/ops-profile";
import { loadRefs } from "@/lib/inventory/context";
import { inventoryAction } from "../_lib/guard";
import { uuid } from "../_lib/schemas";

/** Os departamentos a que a pessoa diz pertencer (define o que pode editar). */
export async function setMyDepartments(input: { departmentIds: string[] }) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const { departmentIds } = z.object({ departmentIds: z.array(uuid).max(50) }).parse(input);
    await setMyDepartmentsOp(actor, departmentIds);
    const { departments } = await loadRefs();
    log({ action: "profile.departments", details: departments.filter((d) => departmentIds.includes(d.id)).map((d) => d.name).join(", ") || "nenhum" });
  });
}
