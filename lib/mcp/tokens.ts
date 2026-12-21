import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** Cria um token (mostrado UMA vez). Formato: pst_mcp_<43 chars>. */
export async function createToken(userId: string, name: string) {
  const token = `pst_mcp_${randomBytes(32).toString("base64url")}`;
  await db.insert(schema.mcpToken).values({ userId, name, prefix: token.slice(0, 12), hash: hash(token) });
  return token;
}

export type McpPrincipal = { tokenId: string; userId: string; name: string; role: Role };

/** Valida o token e devolve quem é (conta aprovada, token não revogado). */
export async function verifyToken(token: string): Promise<McpPrincipal | null> {
  if (!/^pst_mcp_[A-Za-z0-9_-]{30,}$/.test(token)) return null;
  const [row] = await db
    .select({ tokenId: schema.mcpToken.id, userId: schema.user.id, name: schema.user.name, role: schema.user.role, approval: schema.user.approvalStatus })
    .from(schema.mcpToken)
    .innerJoin(schema.user, eq(schema.user.id, schema.mcpToken.userId))
    .where(and(eq(schema.mcpToken.hash, hash(token)), isNull(schema.mcpToken.revokedAt)))
    .limit(1);
  if (!row || row.approval !== "APPROVED") return null;
  await db.update(schema.mcpToken).set({ lastUsedAt: new Date() }).where(eq(schema.mcpToken.id, row.tokenId));
  return { tokenId: row.tokenId, userId: row.userId, name: row.name, role: row.role as Role };
}

export async function mcpEnabled(): Promise<boolean> {
  const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "mcp")).limit(1);
  return (row?.value as { enabled?: boolean } | undefined)?.enabled === true;
}
