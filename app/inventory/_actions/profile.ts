"use server";

import { z } from "zod";
import { setMyDepartments as setMyDepartmentsOp } from "@/lib/inventory/ops-profile";
import { inventoryAction } from "../_lib/guard";
import { uuid } from "../_lib/schemas";

/** Os departamentos a que a pessoa diz pertencer (define o que pode editar). */
export async function setMyDepartments(input: { departmentIds: string[] }) {
  return inventoryAction("inventory:read", async ({ actor }) => {
    await setMyDepartmentsOp(actor, z.object({ departmentIds: z.array(uuid).max(50) }).parse(input).departmentIds);
  });
}
