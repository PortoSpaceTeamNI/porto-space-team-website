"use server";

import { z } from "zod";
import { db, schema } from "@/db";
import { MEMBER_MODULES } from "@/lib/authz";
import { TAGS } from "@/lib/data";
import { MEMBER_ACCESS_KEY } from "@/lib/member-access";
import { refresh } from "@/lib/refresh";
import { guarded } from "../_lib/action";

const level = z.enum(["hidden", "view", "edit"]);
const input = z.object(Object.fromEntries(MEMBER_MODULES.map((m) => [m.key, level])) as Record<string, typeof level>);

/** Só o Superadmin define o que os membros veem e editam. */
export async function saveMemberAccess(data: Record<string, "hidden" | "view" | "edit">) {
  return guarded("users:manage", async () => {
    const value = input.parse(data);
    for (const m of MEMBER_MODULES) {
      if (m.levels && !m.levels.includes(value[m.key])) throw new z.ZodError([{ code: "custom", path: [], message: `«${m.label}» não admite a opção escolhida.` }]);
    }
    await db.insert(schema.siteSetting).values({ key: MEMBER_ACCESS_KEY, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    refresh(TAGS.settings);
  });
}
