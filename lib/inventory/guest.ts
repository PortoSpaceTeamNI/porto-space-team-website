import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, count, eq, gt, like } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";

/**
 * Acesso de convidado ao inventário: um link (e QR) com uma chave secreta abre /inventory sem conta.
 * Quem entra escolhe o nome (para o registo dizer quem tirou/devolveu) e recebe uma sessão normal
 * com o role «inventory» (ler + tirar/devolver/mover/emprestar; nada de editar, contar ou do painel).
 * A chave guarda-se em site_setting (só o painel a lê) e muda-se/desliga-se nas Definições.
 */
export const GUEST_KEY = "inventory_guest_access";
export const GUEST_DOMAIN = "convidado.invalid";
const NEW_GUESTS_PER_HOUR = 40;

export type GuestAccess = { enabled: boolean; key: string; rotatedAt: string };

const newKey = () => randomBytes(18).toString("base64url");

export async function getGuestAccess(): Promise<GuestAccess | null> {
  const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, GUEST_KEY)).limit(1);
  const v = row?.value as Partial<GuestAccess> | undefined;
  return v?.key ? { enabled: !!v.enabled, key: v.key, rotatedAt: v.rotatedAt ?? "" } : null;
}

async function save(value: GuestAccess) {
  await db.insert(schema.siteSetting).values({ key: GUEST_KEY, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
}

/** Ativa/desativa (cria a chave na primeira vez). Ao desativar, fecha as sessões de convidado. */
export async function setGuestEnabled(enabled: boolean) {
  const cur = await getGuestAccess();
  await save({ enabled, key: cur?.key ?? newKey(), rotatedAt: cur?.rotatedAt ?? new Date().toISOString() });
  if (!enabled) await endGuestSessions();
}

/** Chave nova: o link e o QR antigos deixam de funcionar e as sessões de convidado fecham. */
export async function rotateGuestKey() {
  const cur = await getGuestAccess();
  await save({ enabled: cur?.enabled ?? true, key: newKey(), rotatedAt: new Date().toISOString() });
  await endGuestSessions();
}

export async function endGuestSessions() {
  const guests = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `%@${GUEST_DOMAIN}`));
  for (const g of guests) await db.delete(schema.session).where(eq(schema.session.userId, g.id));
}

export async function guestKeyValid(key: string): Promise<boolean> {
  const cur = await getGuestAccess();
  if (!cur?.enabled) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(cur.key);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Nomes que se podem escolher à entrada: todos os membros da equipa (de qualquer ano letivo), sem repetidos. */
export async function guestNameChoices(): Promise<string[]> {
  const rows = await db.select({ name: schema.teamMember.name }).from(schema.teamMember);
  const seen = new Map<string, string>();
  for (const { name } of rows) {
    const n = cleanGuestName(name);
    if (n && !seen.has(n.toLocaleLowerCase("pt"))) seen.set(n.toLocaleLowerCase("pt"), n);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "pt"));
}

export const cleanGuestName = (raw: string) => raw.replace(/\s+/g, " ").trim();

const guestEmail = (name: string) => `convidado-${createHash("sha256").update(name.toLocaleLowerCase("pt")).digest("hex").slice(0, 16)}@${GUEST_DOMAIN}`;

/** Utilizador de convidado para este nome (cria na primeira vez). Máx. 40 nomes novos por hora. */
export async function ensureGuestUser(name: string): Promise<string> {
  const email = guestEmail(name);
  const [existing] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email)).limit(1);
  if (existing) return existing.id;
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.user)
    .where(and(like(schema.user.email, `%@${GUEST_DOMAIN}`), gt(schema.user.createdAt, new Date(Date.now() - 3600_000))));
  if (n >= NEW_GUESTS_PER_HOUR) throw new Error("Demasiados acessos novos de uma vez. Tenta daqui a uns minutos.");
  const id = randomUUID();
  await db.insert(schema.user).values({ id, name, email, emailVerified: true, role: "inventory", approvalStatus: "APPROVED", approvedAt: new Date() });
  return id;
}

/** Nome do cookie e valor assinado exatamente como o better-auth os lê. */
export async function guestSessionCookie(userId: string) {
  const ctx = await auth.$context;
  const session = await ctx.internalAdapter.createSession(userId);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(ctx.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(session.token))).toString("base64");
  const { name, attributes: a } = ctx.authCookies.sessionToken;
  const sameSite = a.sameSite?.toLowerCase() as "lax" | "strict" | "none" | undefined;
  return { name, value: `${session.token}.${sig}`, attributes: { httpOnly: a.httpOnly, secure: a.secure, path: a.path ?? "/", sameSite, domain: a.domain }, maxAge: ctx.sessionConfig.expiresIn };
}
