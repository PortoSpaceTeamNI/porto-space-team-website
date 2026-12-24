"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/session";
import { rotateGuestKey, setGuestEnabled } from "@/lib/inventory/guest";
import { run, type ActionResult } from "../_lib/result";

/** Link/QR de convidado do inventário (Definições → Acesso ao inventário). Só quem pode gerir o acesso ao inventário. */
export async function setInventoryGuestEnabled(input: { enabled: boolean }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("inventory:access");
    await setGuestEnabled(z.object({ enabled: z.boolean() }).parse(input).enabled);
    revalidatePath("/admin/settings");
    return {};
  });
}

export async function rotateInventoryGuestKey(): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("inventory:access");
    await rotateGuestKey();
    revalidatePath("/admin/settings");
    return {};
  });
}
