import "server-only";
import { unstable_cache as cache } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { applyMemberAccess, type MemberAccess } from "@/lib/authz";
import { TAGS } from "@/lib/data";

export const MEMBER_ACCESS_KEY = "member_access";

export const getMemberAccess = cache(
  async (): Promise<Partial<MemberAccess>> => {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, MEMBER_ACCESS_KEY)).limit(1);
    return (row?.value ?? {}) as Partial<MemberAccess>;
  },
  ["member-access", "v1"],
  { tags: [TAGS.settings], revalidate: 300 },
);

/** Lê a configuração (em cache) e aplica-a às permissões do role `member`. */
export async function loadMemberAccess() {
  try {
    applyMemberAccess(await getMemberAccess());
  } catch {
    applyMemberAccess(null);
  }
}
